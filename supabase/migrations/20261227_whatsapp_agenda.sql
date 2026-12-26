-- Atendimento, etapa 1 (27/12/2026): agendar mensagem, lembrete da conversa e anotação interna.
-- Para testar sem gravar: rodar dentro de um bloco que termina com raise exception.
--
-- O que cria:
--   wa_agendadas  : mensagens com dia e hora para sair
--   wa_notas      : anotações internas da conversa (o cliente não vê)
--   wa_conversas  : colunas lembrar_*
--   relógio       : pg_cron chama wa_agenda_tick() a cada minuto; só chama o servidor quando há algo na hora
--   cofre         : whatsapp_agenda_chave, sorteada aqui, que o servidor confere

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.wa_agendadas (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.wa_conversas(id) on delete cascade,
  quando timestamptz not null,
  tipo text not null default 'texto' check (tipo in ('texto','modelo')),
  texto text not null check (length(texto) between 1 and 4096),  -- texto livre ou a prévia do aviso/promoção
  modelo jsonb,                                                   -- {nome, idioma, categoria, variaveis[]}
  cancela_se_responder boolean not null default false,
  status text not null default 'agendada' check (status in ('agendada','enviando','enviada','falhou','cancelada')),
  erro text,
  criado_por text,
  criado_em timestamptz not null default now(),
  processada_em timestamptz,
  check (tipo = 'texto' or coalesce(modelo ? 'nome', false))
);
create index if not exists wa_agendadas_fila on public.wa_agendadas (quando) where status in ('agendada','enviando');
create index if not exists wa_agendadas_conv on public.wa_agendadas (conversa_id);

create table if not exists public.wa_notas (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references public.wa_conversas(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 2000),
  autor text,
  em timestamptz not null default now()
);
create index if not exists wa_notas_conv on public.wa_notas (conversa_id, em);

alter table public.wa_conversas add column if not exists lembrar_em timestamptz;
alter table public.wa_conversas add column if not exists lembrar_nota text;
alter table public.wa_conversas add column if not exists lembrar_quieto boolean not null default true;   -- só se o cliente não responder antes
alter table public.wa_conversas add column if not exists lembrar_avisado boolean not null default false;

alter table public.wa_agendadas enable row level security;
alter table public.wa_notas enable row level security;
drop policy if exists wa_agendadas_aut on public.wa_agendadas;
create policy wa_agendadas_aut on public.wa_agendadas for all to authenticated using (autorizado()) with check (autorizado());
drop policy if exists wa_notas_aut on public.wa_notas;
create policy wa_notas_aut on public.wa_notas for all to authenticated using (autorizado()) with check (autorizado());
revoke all on public.wa_agendadas, public.wa_notas from anon;
grant select, insert, update, delete on public.wa_agendadas, public.wa_notas to authenticated, service_role;

-- Resumo da conversa a cada mensagem nova. Novo: quando o cliente escreve, apaga o lembrete "se ele não responder"
-- e cancela as agendadas marcadas para isso; foto, áudio e arquivo aparecem com nome na lista.
create or replace function public.wa_resumo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update wa_conversas set
    ultima_msg = left(coalesce(new.texto, case new.tipo when 'image' then '📷 Foto' when 'audio' then '🎤 Áudio'
      when 'video' then '🎬 Vídeo' when 'document' then '📄 Arquivo' when 'sticker' then 'Figurinha' else '['||new.tipo||']' end), 200),
    ultima_em = new.em,
    ultima_entrada_em = case when new.direcao = 'in' then new.em else ultima_entrada_em end,
    nao_lidas = case when new.direcao = 'in' then nao_lidas + 1 else nao_lidas end,
    status = case when new.direcao = 'in' then 'aberta' else status end,
    lembrar_em = case when new.direcao = 'in' and lembrar_quieto then null else lembrar_em end
  where id = new.conversa_id;
  if new.direcao = 'in' then
    update wa_agendadas set status = 'cancelada', erro = 'O cliente respondeu antes', processada_em = now()
    where conversa_id = new.conversa_id and status = 'agendada' and cancela_se_responder and criado_em <= new.em + interval '1 second';
  end if;
  return new;
end $$;

-- Chave do relógio: sorteada no banco, nunca aparece no código. whatsapp_segredos() já a entrega ao servidor.
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'whatsapp_agenda_chave') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'whatsapp_agenda_chave', 'Chave do relógio das mensagens agendadas');
  end if;
end $$;

create or replace function public.wa_agenda_tick() returns void
language plpgsql security definer set search_path = public, vault as $$
declare k text;
begin
  if not exists (select 1 from wa_agendadas where status in ('agendada','enviando') and quando <= now())
     and not exists (select 1 from wa_conversas where lembrar_em <= now() and not lembrar_avisado) then return; end if;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'whatsapp_agenda_chave';
  perform net.http_post(
    url := 'https://rnkbibcxpojvisygxqnp.supabase.co/functions/v1/whatsapp',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-agenda', k),
    body := '{"acao":"agenda"}'::jsonb, timeout_milliseconds := 55000);
end $$;
revoke all on function public.wa_agenda_tick() from public, anon, authenticated;

select cron.schedule('whatsapp-agenda', '* * * * *', 'select public.wa_agenda_tick()');
