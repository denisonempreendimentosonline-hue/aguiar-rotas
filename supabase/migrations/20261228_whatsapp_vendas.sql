-- Atendimento, etapa 2 (28/12/2026): "Para chamar" (pedido parado, hora de repor, rota no bairro) e "não quero promoção".
-- Para testar sem gravar: rodar dentro de um bloco que termina com raise exception.

-- Quando o cliente pediu para não receber promoção (null = pode receber). Aviso de pedido, entrega e conta continua saindo.
alter table public.wa_conversas add column if not exists sem_promo_em timestamptz;

-- Quem já foi chamado (ou tirado da lista), para não chamar a mesma pessoa de novo pelo mesmo motivo.
create table if not exists public.wa_chamadas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('pedido','repor','rota')),
  alvo text not null check (length(alvo) between 1 and 80),      -- id do pedido (pedido) ou do cliente (repor, rota)
  como text not null check (como in ('pago','gratis','celular','tirado')),
  por text,
  em timestamptz not null default now()
);
create index if not exists wa_chamadas_alvo on public.wa_chamadas (tipo, alvo, em desc);
alter table public.wa_chamadas enable row level security;
drop policy if exists wa_chamadas_aut on public.wa_chamadas;
create policy wa_chamadas_aut on public.wa_chamadas for all to authenticated using (autorizado()) with check (autorizado());
revoke all on public.wa_chamadas from anon;
grant select, insert, update, delete on public.wa_chamadas to authenticated, service_role;

-- Parou de querer promoção: as promoções já agendadas para ele são canceladas na hora, venha o pedido do cliente ou do CRM.
create or replace function public.wa_sem_promo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update wa_agendadas set status='cancelada', erro='O cliente pediu para não receber promoções.', processada_em=now()
   where conversa_id=new.id and status='agendada' and tipo='modelo'
     and modelo->>'categoria' is distinct from 'UTILITY' and modelo->>'nome' <> 'aguiar_retorno';
  return new;
end $$;
revoke all on function public.wa_sem_promo() from public, anon, authenticated;
drop trigger if exists wa_sem_promo on public.wa_conversas;
create trigger wa_sem_promo after update of sem_promo_em on public.wa_conversas
  for each row when (old.sem_promo_em is null and new.sem_promo_em is not null) execute function public.wa_sem_promo();
