-- Saques entre abrigos: o que o mapa mostra de cada abrigo e a proteção de quem acabou de ser saqueado.
-- Como em "saves", só a função "jogo" lê e grava.
alter table public.saves
  add column central integer not null default 0,           -- nível da Central de Comando
  add column defesa double precision not null default 0,   -- o que um saque enfrenta
  add column escudo_ate timestamptz;                        -- protegido de saques até esta hora
update public.saves set central = coalesce((estado::jsonb -> 'abrigo' -> 'nv' ->> 'Central de Comando')::integer, 0);
create index saves_por_central on public.saves (central);

-- Até 8 abrigos de jogadores com a Central parecida, sem proteção, que não sejam de quem pediu.
create function public.alvos(eu uuid, nivel integer)
returns table (apelido text, central integer, defesa double precision, poder bigint)
language sql volatile set search_path = '' as $$
  select p.apelido, s.central, s.defesa, s.poder
  from public.saves s join public.perfis p on p.user_id = s.user_id
  where s.user_id <> eu and s.central between greatest(3, nivel - 2) and nivel + 2
    and (s.escudo_ate is null or s.escudo_ate < now())
  order by random() limit 8;
$$;
revoke execute on function public.alvos(uuid, integer) from public, anon, authenticated;
grant execute on function public.alvos(uuid, integer) to service_role;

-- Grava o saque nas duas partidas de uma vez. Se alguma mudou desde a leitura, não grava nenhuma.
create function public.aplicar_saque(atacante uuid, rev_atacante integer, linha_atacante jsonb, defensor uuid, rev_defensor integer, linha_defensor jsonb)
returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  update public.saves set
    rev = (linha_defensor ->> 'rev')::integer,
    acoes = linha_defensor -> 'acoes',
    escudo_ate = (linha_defensor ->> 'escudo_ate')::timestamptz
  where user_id = defensor and rev = rev_defensor;
  if not found then return false; end if;
  update public.saves set
    rev = (linha_atacante ->> 'rev')::integer,
    estado = linha_atacante ->> 'estado',
    acoes = linha_atacante -> 'acoes',
    passos = (linha_atacante ->> 'passos')::integer,
    marco_em = (linha_atacante ->> 'marco_em')::timestamptz,
    recorde = (linha_atacante ->> 'recorde')::integer,
    poder = (linha_atacante ->> 'poder')::bigint,
    central = (linha_atacante ->> 'central')::integer,
    defesa = (linha_atacante ->> 'defesa')::double precision
  where user_id = atacante and rev = rev_atacante;
  if not found then raise exception 'rev' using errcode = 'P0001'; end if; -- desfaz o defensor também
  return true;
end;
$$;
revoke execute on function public.aplicar_saque(uuid, integer, jsonb, uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.aplicar_saque(uuid, integer, jsonb, uuid, integer, jsonb) to service_role;
