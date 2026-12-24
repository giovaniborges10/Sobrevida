-- Segurança: o que uma partida importada (save do navegador que o servidor não viu ser jogado) não alcança,
-- o chefão do clã sem troca de clã para golpear ou ganhar duas vezes, e o banco fechado também por permissão.

-- Chefão do clã: um golpe por dia e um prêmio por semana por jogador, em qualquer clã.
-- Antes valia por clã: quem saía e entrava em outro golpeava de novo e levava outro Baú Épico.
create unique index if not exists cla_golpes_um_por_dia on public.cla_golpes (semana, user_id, dia);
create unique index if not exists cla_premios_um_por_semana on public.cla_premios (semana, user_id);

-- Mapa de saques: partida importada não aparece como alvo (o estoque dela não foi conferido).
create or replace function public.alvos(eu uuid, nivel integer)
returns table(apelido text, central integer, defesa double precision, poder bigint)
language sql set search_path = ''
as $$
  select p.apelido, s.central, s.defesa, s.poder
  from public.saves s join public.perfis p on p.user_id = s.user_id
  where s.user_id <> eu and s.central between greatest(3, nivel - 2) and nivel + 2
    and not s.importada
    and (s.escudo_ate is null or s.escudo_ate < now())
    and not exists (select 1 from public.suspensoes su where su.user_id = s.user_id and su.ate > now())
  order by random() limit 8;
$$;

-- Ranking semanal: partida importada fica fora (trocar o save por um importado subiria o recorde da semana de uma vez).
create or replace function public.ranking_semanal(tipo text, eu uuid, sem integer)
returns table(posicao bigint, apelido text, valor integer, meu boolean)
language sql stable set search_path = ''
as $$
  with lista as (
    select coalesce(p.apelido, 'Sobrevivente ' || upper(substr(replace(s.user_id::text, '-', ''), 1, 4))) as apelido,
      case when tipo = 'pvp' then s.pvp else s.recorde - s.recorde_inicio end as valor, s.user_id
    from public.semanas s left join public.perfis p on p.user_id = s.user_id
    where s.semana = sem
      and not exists (select 1 from public.suspensoes su where su.user_id = s.user_id and su.ate > now())
      and not exists (select 1 from public.saves sv where sv.user_id = s.user_id and sv.importada)
  ), ordem as (
    select l.*, row_number() over (order by l.valor desc, l.user_id) as posicao from lista l where l.valor > 0
  )
  select o.posicao, o.apelido, o.valor, o.user_id = eu from ordem o where o.posicao <= 50 or o.user_id = eu order by o.posicao;
$$;

revoke all on function public.alvos(uuid, integer) from public, anon, authenticated;
revoke all on function public.ranking_semanal(text, uuid, integer) from public, anon, authenticated;
grant execute on function public.alvos(uuid, integer) to service_role;
grant execute on function public.ranking_semanal(text, uuid, integer) to service_role;

-- O site só fala com a função "jogo" (chave de serviço). RLS sem políticas já barra tudo;
-- tirar as permissões é a segunda tranca, caso alguma tabela nova nasça sem RLS.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
