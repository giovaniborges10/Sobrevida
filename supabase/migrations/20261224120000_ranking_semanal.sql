-- Ranking semanal: fases novas e vitórias no PVP de cada conta, por semana (segunda, 0 h de Brasília).
-- Como em "saves", só a função "jogo" lê e grava. No fim da semana, as 50 primeiras posições pegam um baú.
create table public.semanas (
  user_id uuid not null references auth.users (id) on delete cascade,
  semana integer not null,
  recorde_inicio integer not null,
  recorde integer not null,
  pvp integer not null default 0,
  premio boolean not null default false,
  primary key (user_id, semana)
);
alter table public.semanas enable row level security; -- sem políticas: só a chave de serviço passa

-- Semana 0 começou em 21/12/2026, 0 h de Brasília (03:00 UTC), junto com a temporada 1 do passe.
create function public.semana_atual() returns integer
language sql stable set search_path = '' as $$
  select floor((extract(epoch from now()) - 1797822000) / 604800)::integer;
$$;

-- Cada vez que o recorde de uma partida muda, a semana guarda de onde ele partiu e onde está.
create function public.marcar_semana() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.recorde is distinct from old.recorde then
    insert into public.semanas (user_id, semana, recorde_inicio, recorde)
    values (new.user_id, public.semana_atual(), old.recorde, new.recorde)
    on conflict (user_id, semana) do update set recorde = greatest(public.semanas.recorde, excluded.recorde);
  end if;
  return new;
end;
$$;
create trigger saves_semana after update of recorde on public.saves for each row execute function public.marcar_semana();

-- Uma vitória de saque no PVP na semana atual.
create function public.marcar_pvp(dono uuid) returns void
language sql volatile set search_path = '' as $$
  insert into public.semanas (user_id, semana, recorde_inicio, recorde, pvp)
  select dono, public.semana_atual(), s.recorde, s.recorde, 1 from public.saves s where s.user_id = dono
  on conflict (user_id, semana) do update set pvp = public.semanas.pvp + 1;
$$;

-- Ranking de uma semana: tipo 'pvp' (vitórias) ou 'fases' (fases novas). Só quem pontuou entra.
create function public.ranking_semanal(tipo text, eu uuid, sem integer)
returns table (posicao bigint, apelido text, valor integer, meu boolean)
language sql stable set search_path = '' as $$
  with lista as (
    select coalesce(p.apelido, 'Sobrevivente ' || upper(substr(replace(s.user_id::text, '-', ''), 1, 4))) as apelido,
      case when tipo = 'pvp' then s.pvp else s.recorde - s.recorde_inicio end as valor, s.user_id
    from public.semanas s left join public.perfis p on p.user_id = s.user_id
    where s.semana = sem
  ), ordem as (
    select l.*, row_number() over (order by l.valor desc, l.user_id) as posicao from lista l where l.valor > 0
  )
  select o.posicao, o.apelido, o.valor, o.user_id = eu from ordem o where o.posicao <= 50 or o.user_id = eu order by o.posicao;
$$;

-- A melhor posição da conta na semana passada (nos dois rankings) e se o prêmio já foi pego.
create function public.minha_semana_passada(eu uuid)
returns table (posicao bigint, pego boolean)
language sql stable set search_path = '' as $$
  select (select min(r.posicao) from (
            select x.posicao from public.ranking_semanal('fases', eu, public.semana_atual() - 1) x where x.meu
            union all
            select y.posicao from public.ranking_semanal('pvp', eu, public.semana_atual() - 1) y where y.meu) r),
         coalesce((select s.premio from public.semanas s where s.user_id = eu and s.semana = public.semana_atual() - 1), false);
$$;

-- Marca o prêmio da semana passada como pego e grava a partida com ele, juntos.
-- Devolve false se já estava pego; se a partida mudou desde a leitura, não grava nada (erro P0001).
create function public.pegar_premio_semanal(dono uuid, rev_antes integer, linha jsonb)
returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  update public.semanas set premio = true where user_id = dono and semana = public.semana_atual() - 1 and not premio;
  if not found then return false; end if;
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
  return true;
end;
$$;

revoke execute on function public.semana_atual() from public, anon, authenticated;
revoke execute on function public.marcar_semana() from public, anon, authenticated;
revoke execute on function public.marcar_pvp(uuid) from public, anon, authenticated;
revoke execute on function public.ranking_semanal(text, uuid, integer) from public, anon, authenticated;
revoke execute on function public.minha_semana_passada(uuid) from public, anon, authenticated;
revoke execute on function public.pegar_premio_semanal(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.semana_atual() to service_role;
grant execute on function public.marcar_pvp(uuid) to service_role;
grant execute on function public.ranking_semanal(text, uuid, integer) to service_role;
grant execute on function public.minha_semana_passada(uuid) to service_role;
grant execute on function public.pegar_premio_semanal(uuid, integer, jsonb) to service_role;
