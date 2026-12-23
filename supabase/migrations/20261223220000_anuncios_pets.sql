-- Troca de pets no Mercado: um anúncio leva um recurso, um item ou um pet (o pet inteiro, como estava no canil).
alter table public.anuncios
  add column pet jsonb,
  drop constraint anuncios_recurso_ou_item,
  add constraint anuncios_uma_coisa check (num_nonnulls(recurso, item, pet) = 1);

-- A lista passa a trazer o pet. rec: um recurso, 'item' ou 'pet' para só esses, ou null para todos.
drop function public.anuncios_abertos(uuid, text);
create function public.anuncios_abertos(eu uuid, rec text)
returns table (id bigint, apelido text, recurso text, item jsonb, pet jsonb, quantidade bigint, preco bigint, criado_em timestamptz)
language sql stable set search_path = '' as $$
  select a.id, p.apelido, a.recurso, a.item, a.pet, a.quantidade, a.preco, a.criado_em
  from public.anuncios a join public.perfis p on p.user_id = a.vendedor
  where a.estado = 'aberto' and a.vendedor <> eu
    and (rec is null or (rec = 'item' and a.item is not null) or (rec = 'pet' and a.pet is not null) or a.recurso = rec)
  order by a.preco::double precision / a.quantidade, a.criado_em
  limit 40;
$$;
revoke execute on function public.anuncios_abertos(uuid, text) from public, anon, authenticated;
grant execute on function public.anuncios_abertos(uuid, text) to service_role;

-- Novo anúncio de pet. Devolve false se o vendedor já tem "limite" anúncios abertos (de qualquer tipo).
create function public.anunciar_pet(dono uuid, rev_antes integer, linha jsonb, bicho jsonb, valor bigint, liq bigint, limite integer)
returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  perform 1 from public.saves where user_id = dono for update; -- um anúncio de cada vez por jogador
  if (select count(*) from public.anuncios where vendedor = dono and estado = 'aberto') >= limite then return false; end if;
  perform public.gravar_partida(dono, rev_antes, linha);
  insert into public.anuncios (vendedor, pet, quantidade, preco, liquido) values (dono, bicho, 1, valor, liq);
  return true;
end;
$$;
revoke execute on function public.anunciar_pet(uuid, integer, jsonb, jsonb, bigint, bigint, integer) from public, anon, authenticated;
grant execute on function public.anunciar_pet(uuid, integer, jsonb, jsonb, bigint, bigint, integer) to service_role;
