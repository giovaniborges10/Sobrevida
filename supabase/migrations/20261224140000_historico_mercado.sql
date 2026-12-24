-- Histórico do Mercado: preços das vendas entre jogadores nos últimos 7 dias.
-- Recursos: preço por unidade. Itens e pets: preço por peça, agrupado pela raridade.
create index anuncios_vendidos on public.anuncios (vendido_em desc) where vendido_em is not null;

create function public.historico_mercado()
returns table (tipo text, chave text, vendas bigint, medio double precision, minimo double precision, maximo double precision, hoje double precision)
language sql stable set search_path = '' as $$
  with vendas as (
    select case when a.recurso is not null then 'recurso' when a.item is not null then 'item' else 'pet' end as tipo,
      coalesce(a.recurso, a.item ->> 'raridade', a.pet ->> 'raridade') as chave,
      a.preco::double precision / a.quantidade as unidade, a.vendido_em
    from public.anuncios a
    where a.vendido_em > now() - interval '7 days'
  )
  select v.tipo, v.chave, count(*), avg(v.unidade), min(v.unidade), max(v.unidade),
    avg(v.unidade) filter (where v.vendido_em > now() - interval '1 day')
  from vendas v group by v.tipo, v.chave order by v.tipo, v.chave;
$$;
revoke execute on function public.historico_mercado() from public, anon, authenticated;
grant execute on function public.historico_mercado() to service_role;
