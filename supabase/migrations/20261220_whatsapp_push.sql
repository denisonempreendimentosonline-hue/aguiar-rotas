-- Avisos no celular (notificação push) quando chega mensagem no WhatsApp da Aguiar. Autorizado pelo Denison em 20/12.
-- Cada aparelho que liga "Receber avisos neste celular" no CRM grava a sua inscrição aqui.
-- A Edge Function whatsapp manda o aviso (Web Push com chave VAPID) para todas as inscrições.

create table if not exists public.wa_push (
  id uuid primary key default gen_random_uuid(),
  email text,                      -- quem ligou (login do CRM)
  endpoint text not null unique,   -- endereço do serviço de push do navegador
  p256dh text not null,
  auth text not null,
  modo text not null default 'todas' check (modo in ('todas','atendente')), -- todas as mensagens ou só as que precisam de gente
  aparelho text,
  criado_em timestamptz not null default now(),
  ultimo_ok timestamptz
);
alter table public.wa_push enable row level security;
drop policy if exists wa_push_aut on public.wa_push;
create policy wa_push_aut on public.wa_push for all to authenticated using (autorizado()) with check (autorizado());
grant select, insert, update, delete on public.wa_push to authenticated;

-- Chave privada VAPID: gerada pela própria Edge Function na primeira vez e guardada no cofre.
-- Nome no Vault: whatsapp_vapid_priv (whatsapp_segredos() já devolve tudo que começa com whatsapp_).
-- A chave pública não é segredo: fica em config whatsapp.vapid_pub.
create or replace function public.whatsapp_salvar_vapid(priv text) returns boolean
language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid;
begin
  select id into v_id from vault.secrets where name = 'whatsapp_vapid_priv';
  if v_id is null then perform vault.create_secret(priv, 'whatsapp_vapid_priv', 'Chave VAPID dos avisos no celular');
  else perform vault.update_secret(v_id, priv); end if;
  return true;
end $$;
revoke all on function public.whatsapp_salvar_vapid(text) from public, anon, authenticated;
grant execute on function public.whatsapp_salvar_vapid(text) to service_role;
