-- Limite de pedidos por minuto: uma linha por conta com o minuto atual e quantos pedidos ela fez nele.
create table if not exists public.pedidos (
  user_id uuid primary key references auth.users on delete cascade,
  minuto bigint not null,
  n integer not null
);
alter table public.pedidos enable row level security;

-- Conta mais um pedido e devolve quantos a conta já fez neste minuto (o contador zera quando o minuto muda).
create or replace function public.contar_pedido(eu uuid)
returns integer
language sql set search_path = ''
as $$
  insert into public.pedidos as p (user_id, minuto, n) values (eu, floor(extract(epoch from now()) / 60)::bigint, 1)
  on conflict (user_id) do update set
    n = case when p.minuto = excluded.minuto then p.n + 1 else 1 end,
    minuto = excluded.minuto
  returning n;
$$;

revoke all on table public.pedidos from anon, authenticated;
revoke all on function public.contar_pedido(uuid) from public, anon, authenticated;
grant all on table public.pedidos to service_role;
grant execute on function public.contar_pedido(uuid) to service_role;
