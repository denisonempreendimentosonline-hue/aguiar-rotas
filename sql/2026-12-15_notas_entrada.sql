-- Notas de entrada (compras de mercadoria) no CRM
create table if not exists crm_compras (
  id uuid primary key default gen_random_uuid(),
  distribuidor_id uuid references crm_distribuidores(id) on delete set null,
  fornecedor_nome text, fornecedor_cnpj text,
  numero text, serie text, chave text, emissao date, entrada date default current_date,
  valor_produtos numeric default 0, frete numeric default 0, seguro numeric default 0, desconto numeric default 0, outras numeric default 0,
  icms numeric default 0, icms_st numeric default 0, ipi numeric default 0, pis numeric default 0, cofins numeric default 0,
  total numeric default 0, origem text default 'manual', obs text, xml text,
  criado_em timestamptz default now()
);
create unique index if not exists crm_compras_chave on crm_compras(chave) where chave is not null and chave<>'';
create table if not exists crm_compra_itens (
  id uuid primary key default gen_random_uuid(),
  compra_id uuid not null references crm_compras(id) on delete cascade,
  n int, produto_id uuid references crm_produtos(id) on delete set null,
  codigo_forn text, descricao text, ncm text, cfop text, unidade_nf text,
  qtd_nf numeric default 0, fator numeric default 1, qtd numeric default 0,
  valor_unit numeric default 0, valor_total numeric default 0, desconto numeric default 0, frete numeric default 0, outros numeric default 0,
  icms numeric default 0, icms_st numeric default 0, ipi numeric default 0, pis numeric default 0, cofins numeric default 0,
  custo_total numeric default 0, custo_unit numeric, atualiza_custo boolean default true, entrou boolean default false
);
create index if not exists crm_compra_itens_compra on crm_compra_itens(compra_id);
alter table crm_compras enable row level security;
alter table crm_compra_itens enable row level security;
do $$ begin
  if not exists (select 1 from pg_policy where polname='acesso crm_compras') then create policy "acesso crm_compras" on crm_compras for all to authenticated using (true) with check (true); end if;
  if not exists (select 1 from pg_policy where polname='acesso crm_compra_itens') then create policy "acesso crm_compra_itens" on crm_compra_itens for all to authenticated using (true) with check (true); end if;
end $$;

-- Entrada no estoque e custo médio do produto
create or replace function crm_compra_estoque() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare e numeric; c numeric;
begin
  if tg_op in ('UPDATE','DELETE') and old.entrou then
    update crm_produtos set estoque = coalesce(estoque,0) - old.qtd where id = old.produto_id;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.entrou := new.produto_id is not null and coalesce(new.qtd,0) > 0;
  if new.entrou then
    if new.atualiza_custo and new.custo_unit is not null and (tg_op = 'INSERT' or new.custo_unit is distinct from old.custo_unit or new.produto_id is distinct from old.produto_id) then
      select estoque, custo into e, c from crm_produtos where id = new.produto_id;
      update crm_produtos set custo = round(case when coalesce(e,0) > 0 and c is not null
          then (e*c + new.qtd*new.custo_unit)/(e+new.qtd) else new.custo_unit end, 4)
        where id = new.produto_id;
    end if;
    update crm_produtos set estoque = coalesce(estoque,0) + new.qtd where id = new.produto_id;
  end if;
  return new;
end $f$;
drop trigger if exists crm_compra_estoque on crm_compra_itens;
create trigger crm_compra_estoque before insert or update or delete on crm_compra_itens for each row execute function crm_compra_estoque();
