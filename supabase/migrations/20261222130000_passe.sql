-- Passe de temporada: o que cada conta já pegou em cada temporada (um bit por dia, em cada trilha).
-- Como em "saves", só a função "jogo" lê e grava.
create table public.passe (
  user_id uuid not null references auth.users (id) on delete cascade,
  temporada integer not null,
  gratis integer not null default 0,
  vip integer not null default 0,
  primary key (user_id, temporada)
);
alter table public.passe enable row level security; -- sem políticas: só a chave de serviço passa

-- Marca o dia como pego e grava a partida com o prêmio, juntos. Devolve false se o dia já estava pego;
-- se a partida mudou desde a leitura, não grava nada (erro P0001).
create function public.pegar_premio(dono uuid, temp integer, trilha text, marca integer, rev_antes integer, linha jsonb)
returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  insert into public.passe (user_id, temporada) values (dono, temp) on conflict do nothing;
  if trilha = 'vip' then
    update public.passe set vip = vip | marca where user_id = dono and temporada = temp and vip & marca = 0;
  else
    update public.passe set gratis = gratis | marca where user_id = dono and temporada = temp and gratis & marca = 0;
  end if;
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
  if not found then raise exception 'rev' using errcode = 'P0001'; end if; -- desfaz o bit também
  return true;
end;
$$;
revoke execute on function public.pegar_premio(uuid, integer, text, integer, integer, jsonb) from public, anon, authenticated;
grant execute on function public.pegar_premio(uuid, integer, text, integer, integer, jsonb) to service_role;
