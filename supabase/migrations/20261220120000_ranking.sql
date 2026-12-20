-- Ranking: apelido público de cada jogador e os números da partida que o ranking ordena.
-- Como em "saves", só a função "jogo" lê e grava.
create table public.perfis (
  user_id uuid primary key references auth.users (id) on delete cascade,
  apelido text not null,
  mudou_em timestamptz not null default now()
);
create unique index perfis_apelido on public.perfis (lower(apelido));
alter table public.perfis enable row level security;
revoke all on public.perfis from anon, authenticated;
grant select, insert, update, delete on public.perfis to service_role;

alter table public.saves
  add column recorde integer not null default 1,
  add column poder bigint not null default 0,
  add column recorde_em timestamptz not null default now(), -- desempate: quem chegou primeiro
  add column importada boolean not null default false;      -- veio avançada de uma partida sem conta: o servidor não viu como foi jogada
update public.saves set recorde = coalesce((estado::jsonb ->> 'recorde')::integer, 1);
create index saves_por_recorde on public.saves (recorde desc, recorde_em) where not importada;
create index saves_por_poder on public.saves (poder desc, recorde_em) where not importada;

-- Os 50 primeiros e a linha de quem pediu, mesmo fora deles. Partidas importadas ficam fora das posições.
create function public.ranking(tipo text, eu uuid)
returns table (posicao bigint, apelido text, recorde integer, poder bigint, meu boolean)
language sql stable set search_path = '' as $$
  with lista as (
    select p.apelido, s.recorde, s.poder, s.user_id,
      row_number() over (order by case when tipo = 'poder' then s.poder else s.recorde end desc, s.recorde_em, s.user_id) as posicao
    from public.saves s join public.perfis p on p.user_id = s.user_id
    where not s.importada
  )
  select l.posicao, l.apelido, l.recorde, l.poder, l.user_id = eu from lista l where l.posicao <= 50 or l.user_id = eu order by l.posicao;
$$;
revoke execute on function public.ranking(text, uuid) from public, anon, authenticated;
grant execute on function public.ranking(text, uuid) to service_role;
