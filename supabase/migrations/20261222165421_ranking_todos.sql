-- Ranking com todas as contas: quem ainda não escolheu apelido aparece como "Sobrevivente" + 4 letras da conta.
-- Partidas importadas (vieram avançadas do navegador) também aparecem, marcadas e depois de todas as outras.
drop function public.ranking(text, uuid);
create function public.ranking(tipo text, eu uuid)
returns table (posicao bigint, apelido text, recorde integer, poder bigint, meu boolean, importada boolean)
language sql stable set search_path = '' as $$
  with lista as (
    select coalesce(p.apelido, 'Sobrevivente ' || upper(substr(replace(s.user_id::text, '-', ''), 1, 4))) as apelido,
      s.recorde, s.poder, s.user_id, s.importada,
      row_number() over (order by s.importada, case when tipo = 'poder' then s.poder else s.recorde end desc, s.recorde_em, s.user_id) as posicao
    from public.saves s left join public.perfis p on p.user_id = s.user_id
  )
  select l.posicao, l.apelido, l.recorde, l.poder, l.user_id = eu, l.importada from lista l where l.posicao <= 50 or l.user_id = eu order by l.posicao;
$$;
revoke execute on function public.ranking(text, uuid) from public, anon, authenticated;
grant execute on function public.ranking(text, uuid) to service_role;
