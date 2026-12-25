-- Dias sem rota: sábado, domingo e feriados (config geral.feriados, false = vai trabalhar). Ver docs/rota.md, "Dias livres".
create or replace function public.rota_livre(d date) returns boolean language sql stable security definer set search_path to 'public' as $$
  select extract(dow from d) in (0,6) or coalesce((select coalesce(data->'feriados'->>to_char(d,'YYYY-MM-DD'),'false') <> 'false' from config where id='geral'),false)
$$;
revoke all on function public.rota_livre(date) from public, anon, authenticated;

-- Próxima passagem no roteiro novo: {proxima, dia, cada}. Sem região com dia fixo, devolve null.
create or replace function public.rota_proxima(bairro text, cidade text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare rt jsonb; r jsonb; a jsonb; ini date; n int; sem jsonb; b text := rota_norm(bairro); c text := rota_norm(cidade);
  hj date := (now() at time zone 'America/Sao_Paulo')::date; px date;
begin
  select data->'roteiro' into rt from config where id='geral';
  if rt is null or jsonb_typeof(rt->'regioes') <> 'array' then return null; end if;
  ini := (rt->>'inicio')::date; n := coalesce((rt->>'semanas')::int,2);
  if length(c) >= 4 and c <> 'aracaju' then
    select x into r from jsonb_array_elements(rt->'regioes') x
      where exists (select 1 from jsonb_array_elements_text(coalesce(x->'cidades','[]')) y where rota_norm(y) like c||'%') limit 1;
  end if;
  if r is null and b <> '' and c in ('','aracaju') then
    select x into r from jsonb_array_elements(rt->'regioes') x
      where exists (select 1 from jsonb_array_elements_text(coalesce(x->'bairros','[]')) y where rota_norm(y) = b) limit 1;
    -- na loja o cliente pode digitar a cidade no lugar do bairro
    if r is null and length(b) >= 5 then
      select x, rota_norm(y) into r, c from jsonb_array_elements(rt->'regioes') x, jsonb_array_elements_text(coalesce(x->'cidades','[]')) y
        where rota_norm(y) like '%'||b||'%' limit 1;
    end if;
  end if;
  if r is null or r->>'tipo' <> 'semana' then return null; end if;
  if length(c) >= 4 then
    select x into a from jsonb_array_elements(coalesce(r->'alt','[]')) x
      where exists (select 1 from jsonb_array_elements_text(x->'cidades') y where rota_norm(y) like c||'%') limit 1;
  end if;
  sem := coalesce(a->'semanas', r->'semanas');
  select min(d)::date into px from generate_series(greatest(hj+1,ini), greatest(hj+1,ini)+7*n*4, interval '1 day') d
    where not rota_livre(d::date) and extract(dow from d)::int = (r->>'dia')::int and sem @> to_jsonb((((d::date-ini)/7) % n)+1);
  return jsonb_build_object('proxima',px,'dia',(r->>'dia')::int,'cada',case when jsonb_array_length(sem)*2 = n then 15 else 30 end);
end $$;
revoke all on function public.rota_proxima(text,text) from public, anon, authenticated;

create or replace function public.loja_entrega(bairro text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare b text := regexp_replace(lower(trim(coalesce(bairro,''))),'\s+',' ','g'); ds int[]; ini date; px date; nv jsonb;
  hj date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if length(b) < 3 then return '{"dias":[]}'; end if;
  select (data->'roteiro'->>'inicio')::date into ini from config where id='geral';
  select array_agg(distinct x::int order by x::int) into ds from clientes c, jsonb_array_elements_text(case when jsonb_typeof(c.data->'dias')='array' then c.data->'dias' else '[]' end) x
    where lower(trim(c.data->>'bairro')) = b and coalesce(c.data->>'status','ativo')='ativo';
  if ini is null then return jsonb_build_object('dias',to_jsonb(coalesce(ds,'{}'))); end if;
  -- até o começo do roteiro novo vale o dia antigo
  select min(d)::date into px from generate_series(hj+1,least(hj+7,ini-1),interval '1 day') d where not rota_livre(d::date) and extract(dow from d)::int = any(ds);
  if px is not null then return jsonb_build_object('dias',to_jsonb(ds),'proxima',px); end if;
  nv := rota_proxima(bairro,'');
  if nv is null then return '{"dias":[]}'; end if;
  return jsonb_build_object('dias',jsonb_build_array(nv->'dia'),'proxima',nv->'proxima','cada',nv->'cada');
end $$;

create or replace function public.loja_proxima_entrega(cli text, bairro text) returns date
language plpgsql stable security definer set search_path to 'public' as $$
declare cd jsonb; ds int[]; ini date; px date; hj date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select data into cd from clientes where id = cli;
  if cd is null then return (loja_entrega(bairro)->>'proxima')::date; end if;
  select (data->'roteiro'->>'inicio')::date into ini from config where id='geral';
  select array_agg(x::int) into ds from jsonb_array_elements_text(case when jsonb_typeof(cd->'dias')='array' then cd->'dias' else '[]' end) x;
  select min(d)::date into px from generate_series(hj+1,least(hj+7,coalesce(ini-1,hj+7)),interval '1 day') d where not rota_livre(d::date) and extract(dow from d)::int = any(ds);
  return coalesce(px,(rota_proxima(cd->>'bairro',cd->>'cidade')->>'proxima')::date,(loja_entrega(bairro)->>'proxima')::date);
end $$;
