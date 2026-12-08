-- Tabelas do app Aguiar Rotas. Cada linha guarda um documento JSON.
create table if not exists public.usuarios (email text primary key);
create table if not exists public.clientes (id text primary key, data jsonb not null, updated_at timestamptz default now());
create table if not exists public.config (id text primary key, data jsonb not null);
create table if not exists public.dias (id text primary key, data jsonb not null);
alter table public.usuarios enable row level security;
alter table public.clientes enable row level security;
alter table public.config enable row level security;
alter table public.dias enable row level security;
create or replace function public.autorizado() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.usuarios where lower(email) = lower(auth.jwt()->>'email')) $$;
create policy "acesso clientes" on public.clientes for all to authenticated using (public.autorizado()) with check (public.autorizado());
create policy "acesso config" on public.config for all to authenticated using (public.autorizado()) with check (public.autorizado());
create policy "acesso dias" on public.dias for all to authenticated using (public.autorizado()) with check (public.autorizado());
create policy "ver proprio usuario" on public.usuarios for select to authenticated using (lower(email) = lower(auth.jwt()->>'email'));
create table if not exists public.prospects (id text primary key, data jsonb not null);
alter table public.prospects enable row level security;
create policy "acesso prospects" on public.prospects for all to authenticated using (public.autorizado()) with check (public.autorizado());
