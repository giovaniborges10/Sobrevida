-- Troca entre jogadores no Mercado: anúncios de recursos por sucata.
-- Como em "saves", só a função "jogo" lê e grava. Cada função grava o anúncio e a partida juntos:
-- se a partida mudou desde a leitura, não grava nada (erro P0001).
create table public.anuncios (
  id bigint generated always as identity primary key,
  vendedor uuid not null references auth.users (id) on delete cascade,
  recurso text not null check (recurso in ('comida', 'agua', 'remedios', 'combustivel', 'energia', 'pecas')),
  quantidade bigint not null check (quantidade > 0),
  preco bigint not null check (preco > 0),
  liquido bigint not null check (liquido >= 0),                -- o que o vendedor recebe, já sem a taxa
  estado text not null default 'aberto' check (estado in ('aberto', 'vendido', 'recebido', 'retirado')),
  comprador uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  vendido_em timestamptz
);
alter table public.anuncios enable row level security; -- sem políticas: só a chave de serviço passa
create index anuncios_abertos on public.anuncios (recurso, criado_em desc) where estado = 'aberto';
create index anuncios_do_vendedor on public.anuncios (vendedor) where estado in ('aberto', 'vendido');

-- Grava a partida a partir da linha que a função "jogo" calculou.
create function public.gravar_partida(dono uuid, rev_antes integer, linha jsonb)
returns void
language plpgsql volatile set search_path = '' as $$
begin
  update public.saves set
    rev = (linha ->> 'rev')::integer,
    estado = linha ->> 'estado',
    acoes = linha -> 'acoes',
    passos = (linha ->> 'passos')::integer,
    marco_em = (linha ->> 'marco_em')::timestamptz,
    recorde = (linha ->> 'recorde')::integer,
    poder = (linha ->> 'poder')::bigint,
    central = (linha ->> 'central')::integer,
    defesa = (linha ->> 'defesa')::double precision
  where user_id = dono and rev = rev_antes;
  if not found then raise exception 'rev' using errcode = 'P0001'; end if;
end;
$$;
revoke execute on function public.gravar_partida(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.gravar_partida(uuid, integer, jsonb) to service_role;

-- Até 40 anúncios abertos de outros jogadores, do mais barato por unidade. rec: só desse recurso (null: todos).
create function public.anuncios_abertos(eu uuid, rec text)
returns table (id bigint, apelido text, recurso text, quantidade bigint, preco bigint, criado_em timestamptz)
language sql stable set search_path = '' as $$
  select a.id, p.apelido, a.recurso, a.quantidade, a.preco, a.criado_em
  from public.anuncios a join public.perfis p on p.user_id = a.vendedor
  where a.estado = 'aberto' and a.vendedor <> eu and (rec is null or a.recurso = rec)
  order by a.preco::double precision / a.quantidade, a.criado_em
  limit 40;
$$;
revoke execute on function public.anuncios_abertos(uuid, text) from public, anon, authenticated;
grant execute on function public.anuncios_abertos(uuid, text) to service_role;

-- Novo anúncio. Devolve false se o vendedor já tem "limite" anúncios abertos.
create function public.anunciar(dono uuid, rev_antes integer, linha jsonb, rec text, qtd bigint, valor bigint, liq bigint, limite integer)
returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  perform 1 from public.saves where user_id = dono for update; -- um anúncio de cada vez por jogador
  if (select count(*) from public.anuncios where vendedor = dono and estado = 'aberto') >= limite then return false; end if;
  perform public.gravar_partida(dono, rev_antes, linha);
  insert into public.anuncios (vendedor, recurso, quantidade, preco, liquido) values (dono, rec, qtd, valor, liq);
  return true;
end;
$$;
revoke execute on function public.anunciar(uuid, integer, jsonb, text, bigint, bigint, bigint, integer) from public, anon, authenticated;
grant execute on function public.anunciar(uuid, integer, jsonb, text, bigint, bigint, bigint, integer) to service_role;

-- Compra. Devolve false se o anúncio já não está aberto (outro comprou ou o vendedor retirou).
create function public.comprar_anuncio(quem uuid, rev_antes integer, linha jsonb, anuncio bigint)
returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  update public.anuncios set estado = 'vendido', comprador = quem, vendido_em = now()
  where id = anuncio and estado = 'aberto' and vendedor <> quem;
  if not found then return false; end if;
  perform public.gravar_partida(quem, rev_antes, linha); -- se falhar, desfaz a venda também
  return true;
end;
$$;
revoke execute on function public.comprar_anuncio(uuid, integer, jsonb, bigint) from public, anon, authenticated;
grant execute on function public.comprar_anuncio(uuid, integer, jsonb, bigint) to service_role;

-- O vendedor retira um anúncio aberto e recebe o recurso de volta. Devolve false se ele já foi vendido.
create function public.retirar_anuncio(dono uuid, rev_antes integer, linha jsonb, anuncio bigint)
returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  update public.anuncios set estado = 'retirado' where id = anuncio and estado = 'aberto' and vendedor = dono;
  if not found then return false; end if;
  perform public.gravar_partida(dono, rev_antes, linha);
  return true;
end;
$$;
revoke execute on function public.retirar_anuncio(uuid, integer, jsonb, bigint) from public, anon, authenticated;
grant execute on function public.retirar_anuncio(uuid, integer, jsonb, bigint) to service_role;

-- O vendedor recebe a sucata das vendas lidas. Devolve false se alguma delas já foi recebida.
create function public.receber_vendas(dono uuid, rev_antes integer, linha jsonb, ids bigint[])
returns boolean
language plpgsql volatile set search_path = '' as $$
declare n integer;
begin
  update public.anuncios set estado = 'recebido' where id = any (ids) and vendedor = dono and estado = 'vendido';
  get diagnostics n = row_count;
  if n <> cardinality(ids) then raise exception 'rev' using errcode = 'P0001'; end if; -- desfaz as marcas
  perform public.gravar_partida(dono, rev_antes, linha);
  return true;
end;
$$;
revoke execute on function public.receber_vendas(uuid, integer, jsonb, bigint[]) from public, anon, authenticated;
grant execute on function public.receber_vendas(uuid, integer, jsonb, bigint[]) to service_role;
