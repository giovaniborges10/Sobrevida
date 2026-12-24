-- Denúncias no chat dos clãs e a lista de pares que negociam ou doam sempre entre si (contas secundárias).

create table if not exists public.cla_denuncias (
  mensagem_id bigint not null references public.cla_mensagens on delete cascade,
  por uuid not null references auth.users on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (mensagem_id, por)
);
alter table public.cla_denuncias enable row level security;

-- As mensagens denunciadas, as mais denunciadas primeiro.
create or replace function public.admin_denunciadas()
returns table(id bigint, cla text, user_id uuid, texto text, criado_em timestamptz, denuncias bigint)
language sql stable set search_path = ''
as $$
  select m.id, c.nome, m.user_id, m.texto, m.criado_em, count(*)
  from public.cla_denuncias d join public.cla_mensagens m on m.id = d.mensagem_id left join public.clas c on c.id = m.cla_id
  group by m.id, c.nome
  order by count(*) desc, m.id desc
  limit 60;
$$;

-- Quem passou para a mesma pessoa, nos últimos dias: compras no Mercado (o comprador paga o vendedor) e doações.
create or replace function public.admin_pares(dias integer)
returns table(de uuid, para uuid, tipo text, vezes bigint, total bigint, ultima timestamptz)
language sql stable set search_path = ''
as $$
  select * from (
    select a.comprador, a.vendedor, 'mercado', count(*), sum(a.preco)::bigint, max(a.vendido_em)
    from public.anuncios a
    where a.comprador is not null and a.vendido_em > now() - make_interval(days => dias)
    group by a.comprador, a.vendedor having count(*) >= 3
    union all
    select d.de, d.para, 'doacao', count(*), sum(d.quantidade)::bigint, max(d.criado_em)
    from public.doacoes d
    where d.criado_em > now() - make_interval(days => dias)
    group by d.de, d.para having count(*) >= 5
  ) x order by 4 desc, 6 desc limit 50;
$$;

revoke all on table public.cla_denuncias from anon, authenticated;
revoke all on function public.admin_denunciadas() from public, anon, authenticated;
revoke all on function public.admin_pares(integer) from public, anon, authenticated;
grant all on table public.cla_denuncias to service_role;
grant execute on function public.admin_denunciadas() to service_role;
grant execute on function public.admin_pares(integer) to service_role;
