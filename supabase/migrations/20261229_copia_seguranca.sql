-- Cópia de segurança diária (27/12/2026, pedido do Denison). O plano grátis do Supabase não tem.
-- Fica no esquema "copia", fora da API: só o dono do banco e o CRM (crm_sql, com login autorizado) leem.
-- Guarda 30 dias e o dia 1º de cada mês por 12 meses. Não inclui senhas de login, cofre nem os PDFs das notas.
create schema if not exists copia;
revoke all on schema copia from public, anon, authenticated;
create table if not exists copia.diaria (
  dia date primary key,
  feita_em timestamptz not null default now(),
  linhas jsonb not null,   -- quantas linhas havia em cada tabela
  dados jsonb not null     -- {tabela: [linhas]}
);
alter table copia.diaria enable row level security;
revoke all on copia.diaria from public, anon, authenticated;

-- Copia todas as tabelas do public (tabela nova entra sozinha). wa_push fica fora: são os endereços de aviso de cada celular.
create or replace function copia.fazer() returns date
language plpgsql security definer set search_path = pg_catalog, public as $$
declare r record; j jsonb; tot jsonb := '{}'; lin jsonb := '{}'; d date := (now() at time zone 'America/Maceio')::date;
begin
  for r in select tablename t from pg_tables where schemaname = 'public' and tablename <> 'wa_push' order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', r.t) into j;
    tot := tot || jsonb_build_object(r.t, j);
    lin := lin || jsonb_build_object(r.t, jsonb_array_length(j));
  end loop;
  insert into copia.diaria(dia, linhas, dados) values (d, lin, tot)
    on conflict (dia) do update set feita_em = now(), linhas = excluded.linhas, dados = excluded.dados;
  delete from copia.diaria where dia < d - 30 and (extract(day from dia) <> 1 or dia < d - 366);
  return d;
end $$;

-- Devolve só as linhas que sumiram de uma tabela. Não muda nem apaga o que existe, e não dispara os gatilhos (estoque, financeiro).
-- Ordem quando faltar mais de uma: clientes, crm_distribuidores, crm_contas, crm_produtos, crm_pedidos, crm_pedido_itens, crm_financeiro.
create or replace function copia.devolver(p_tabela text, p_dia date) returns int
language plpgsql security definer set search_path = pg_catalog, public as $$
declare cols text; n int;
begin
  if not exists (select 1 from pg_tables where schemaname = 'public' and tablename = p_tabela) then raise exception 'Tabela % não existe', p_tabela; end if;
  if not exists (select 1 from copia.diaria where dia = p_dia and dados ? p_tabela) then raise exception 'Sem cópia de % em %', p_tabela, p_dia; end if;
  select string_agg(quote_ident(attname), ',' order by attnum) into cols from pg_attribute
    where attrelid = format('public.%I', p_tabela)::regclass and attnum > 0 and not attisdropped and attgenerated = '';
  execute format('alter table public.%I disable trigger user', p_tabela);
  execute format('insert into public.%1$I(%2$s) overriding system value select %2$s from jsonb_populate_recordset(null::public.%1$I, (select dados->%3$L from copia.diaria where dia = %4$L)) on conflict do nothing', p_tabela, cols, p_tabela, p_dia);
  get diagnostics n = row_count;
  execute format('alter table public.%I enable trigger user', p_tabela);
  return n;
end $$;
revoke all on function copia.fazer() from public, anon, authenticated;
revoke all on function copia.devolver(text, date) from public, anon, authenticated;

-- Todo dia às 2h40 da madrugada em Aracaju
select cron.schedule('copia-diaria', '40 5 * * *', 'select copia.fazer()');
select copia.fazer();
