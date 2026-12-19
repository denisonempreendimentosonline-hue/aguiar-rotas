-- Atendimento pelo WhatsApp Business dentro do CRM (19/12/2026)
-- APLICADO em 19/12/2026 (migração whatsapp_atendimento), com config whatsapp.pagos desligado.
-- Para testar sem gravar: rodar tudo dentro de "do $$ begin ... raise exception 'teste ok'; end $$".
--
-- O que cria:
--   wa_conversas  : uma linha por número de WhatsApp que falou com a Aguiar
--   wa_mensagens  : cada mensagem recebida ou enviada
--   gatilho       : mantém o resumo da conversa (última mensagem, não lidas, janela de 24 h)
--   cofre (Vault) : token da Meta e os outros dados de acesso, gravados pelo CRM, nunca no código
--   wa_cliente_por_telefone(): acha o cliente/novo cadastro pelo número

create table if not exists public.wa_conversas (
  id uuid primary key default gen_random_uuid(),
  telefone text not null unique,            -- só dígitos, com 55 (como a Meta manda: wa_id)
  nome text,                                -- nome do perfil no WhatsApp
  cliente_id text,                          -- clientes.id, quando achou ou foi vinculado
  prospect_id text,                         -- prospects.id, quando é um novo cadastro
  status text not null default 'aberta' check (status in ('aberta','resolvida')),
  atendente text,                           -- e-mail de quem está atendendo
  ultima_msg text,
  ultima_em timestamptz,
  ultima_entrada_em timestamptz,            -- última mensagem DO CLIENTE: abre a janela de 24 h
  nao_lidas int not null default 0,
  etiquetas text[] not null default '{}',
  criado_em timestamptz not null default now()
);
create index if not exists wa_conversas_ultima on public.wa_conversas (ultima_em desc);

create table if not exists public.wa_mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.wa_conversas(id) on delete cascade,
  wa_id text unique,                        -- id da mensagem na Meta (wamid...)
  direcao text not null check (direcao in ('in','out')),
  tipo text not null default 'text',        -- text, image, audio, document, video, sticker, location, template, interactive...
  texto text,
  midia jsonb,                              -- {id, mime, nome, legenda} para baixar pela função
  status text not null default 'recebida',  -- recebida | enviando | enviada | entregue | lida | falhou
  erro text,
  enviado_por text,                         -- e-mail de quem respondeu pelo CRM
  responde_a text,                          -- wa_id da mensagem citada
  em timestamptz not null default now(),
  raw jsonb
);
create index if not exists wa_mensagens_conv on public.wa_mensagens (conversa_id, em);

alter table public.wa_conversas enable row level security;
alter table public.wa_mensagens enable row level security;
drop policy if exists wa_conversas_aut on public.wa_conversas;
create policy wa_conversas_aut on public.wa_conversas for all to authenticated using (autorizado()) with check (autorizado());
drop policy if exists wa_mensagens_aut on public.wa_mensagens;
create policy wa_mensagens_aut on public.wa_mensagens for all to authenticated using (autorizado()) with check (autorizado());

-- Resumo da conversa a cada mensagem nova
create or replace function public.wa_resumo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update wa_conversas set
    ultima_msg = left(coalesce(new.texto, '['||new.tipo||']'), 200),
    ultima_em = new.em,
    ultima_entrada_em = case when new.direcao = 'in' then new.em else ultima_entrada_em end,
    nao_lidas = case when new.direcao = 'in' then nao_lidas + 1 else nao_lidas end,
    status = case when new.direcao = 'in' then 'aberta' else status end
  where id = new.conversa_id;
  return new;
end $$;
drop trigger if exists wa_resumo on public.wa_mensagens;
create trigger wa_resumo after insert on public.wa_mensagens for each row execute function public.wa_resumo();

-- Acha cliente ou novo cadastro pelo telefone.
-- Compara DDD + últimos 8 dígitos: no Brasil a Meta às vezes manda o celular sem o 9 da frente.
create or replace function public.wa_cliente_por_telefone(t text) returns jsonb
language sql stable security definer set search_path = public as $$
  with n as (select regexp_replace(coalesce(t,''), '\D', '', 'g') d),
  k as (select substr(regexp_replace(d,'^55',''),1,2) ddd, right(d,8) fim from n)
  select coalesce(
    (select jsonb_build_object('tipo','cliente','id',c.id,'nome',c.data->>'nome') from clientes c, k
      where right(regexp_replace(coalesce(c.data->>'tel',''),'\D','','g'),8) = k.fim
        and length(k.fim) = 8
        and (regexp_replace(coalesce(c.data->>'tel',''),'\D','','g') ~ ('^(55)?0?'||k.ddd) or length(regexp_replace(coalesce(c.data->>'tel',''),'\D','','g')) <= 9)
      limit 1),
    (select jsonb_build_object('tipo','prospect','id',p.id,'nome',p.data->>'nome') from prospects p, k
      where right(regexp_replace(coalesce(p.data->>'tel',p.data->>'telefone',''),'\D','','g'),8) = k.fim
        and length(k.fim) = 8
      limit 1),
    '{}'::jsonb)
$$;
revoke all on function public.wa_cliente_por_telefone(text) from public, anon;
grant execute on function public.wa_cliente_por_telefone(text) to authenticated, service_role;

-- ===== Cofre: dados de acesso da Meta =====
-- Nomes no Vault: whatsapp_token, whatsapp_phone_id, whatsapp_waba_id, whatsapp_app_secret, whatsapp_verify_token
create or replace function public.whatsapp_salvar_config(cfg jsonb) returns boolean
language plpgsql security definer set search_path = public, vault as $$
declare k text; v text; v_id uuid;
begin
  if not autorizado() then raise exception 'acesso negado' using errcode = '42501'; end if;
  foreach k in array array['token','phone_id','waba_id','app_secret','verify_token'] loop
    v := btrim(coalesce(cfg->>k, ''));
    continue when v = '';
    select id into v_id from vault.secrets where name = 'whatsapp_'||k;
    if v_id is null then perform vault.create_secret(v, 'whatsapp_'||k, 'WhatsApp Cloud API ('||k||')');
    else perform vault.update_secret(v_id, v); end if;
  end loop;
  return true;
end $$;

-- Mostra o que já foi salvo (sem revelar nada, só sim/não; o phone_id aparece porque não é segredo)
create or replace function public.whatsapp_status() returns jsonb
language plpgsql security definer set search_path = public, vault as $$
begin
  if not autorizado() then raise exception 'acesso negado' using errcode = '42501'; end if;
  return (select jsonb_build_object(
    'token', bool_or(name='whatsapp_token'),
    'phone_id', bool_or(name='whatsapp_phone_id'),
    'waba_id', bool_or(name='whatsapp_waba_id'),
    'app_secret', bool_or(name='whatsapp_app_secret'),
    'verify_token', bool_or(name='whatsapp_verify_token'),
    'em', max(updated_at))
    from vault.secrets where name like 'whatsapp\_%');
end $$;

-- Só a Edge Function (service_role) lê os valores
create or replace function public.whatsapp_segredos() returns jsonb
language sql security definer set search_path = public, vault as $$
  select coalesce(jsonb_object_agg(replace(name,'whatsapp_',''), decrypted_secret), '{}'::jsonb)
  from vault.decrypted_secrets where name like 'whatsapp\_%'
$$;

revoke all on function public.whatsapp_salvar_config(jsonb) from public, anon;
revoke all on function public.whatsapp_status() from public, anon;
revoke all on function public.whatsapp_segredos() from public, anon, authenticated;
grant execute on function public.whatsapp_salvar_config(jsonb) to authenticated;
grant execute on function public.whatsapp_status() to authenticated;
grant execute on function public.whatsapp_segredos() to service_role;
