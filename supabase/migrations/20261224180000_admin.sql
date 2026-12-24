-- Administração: quem é admin, o histórico do que fizeram, avisos, manutenção, evento global, presentes e suspensões.
-- Como em "saves", só a função "jogo" lê e grava (RLS ligado, sem políticas). Admin novo entra por SQL:
--   insert into public.admins (user_id) values ('<id da conta>');
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);
create table public.admin_log (
  id bigint generated always as identity primary key,
  admin uuid references auth.users (id) on delete set null,
  acao text not null,
  alvo uuid, -- sem referência: o registro fica mesmo se a conta for apagada
  dados jsonb not null default '{}',
  criado_em timestamptz not null default now()
);
create index admin_log_criado on public.admin_log (criado_em desc);
create index admin_log_alvo on public.admin_log (alvo, criado_em desc) where alvo is not null;
-- aviso: { texto, ate } · manutencao: { ligada, texto } · evento: { k, inicio, fim } (ms desde 1970)
create table public.config (
  chave text primary key check (chave in ('aviso', 'manutencao', 'evento')),
  valor jsonb not null,
  mudou_em timestamptz not null default now(),
  mudou_por uuid references auth.users (id) on delete set null
);
create table public.suspensoes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ate timestamptz not null,
  motivo text not null check (char_length(motivo) between 1 and 200),
  criado_em timestamptz not null default now()
);
-- para null: presente para todas as contas.
create table public.presentes (
  id bigint generated always as identity primary key,
  para uuid references auth.users (id) on delete cascade,
  premio jsonb not null,
  n integer not null check (n between 1 and 10),
  motivo text not null check (char_length(motivo) between 1 and 120),
  ate timestamptz not null,
  criado_em timestamptz not null default now(),
  criado_por uuid references auth.users (id) on delete set null
);
create index presentes_para on public.presentes (para, ate);
create table public.presentes_pegos (
  presente_id bigint not null references public.presentes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  pego_em timestamptz not null default now(),
  primary key (presente_id, user_id)
);
create index presentes_pegos_user on public.presentes_pegos (user_id);
alter table public.admins enable row level security;
alter table public.admin_log enable row level security;
alter table public.config enable row level security;
alter table public.suspensoes enable row level security;
alter table public.presentes enable row level security;
alter table public.presentes_pegos enable row level security;

-- O que a função precisa saber da conta a cada pedido, numa ida só: se é admin, se está suspensa e a configuração.
create function public.situacao(eu uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'admin', exists (select 1 from public.admins a where a.user_id = eu),
    'suspensao', (select jsonb_build_object('ate', s.ate, 'motivo', s.motivo) from public.suspensoes s where s.user_id = eu and s.ate > now()),
    'config', coalesce((select jsonb_object_agg(c.chave, c.valor) from public.config c), '{}'::jsonb));
$$;

-- Presentes que a conta ainda pode pegar.
create function public.presentes_abertos(eu uuid)
returns table (id bigint, premio jsonb, n integer, motivo text, ate timestamptz)
language sql stable set search_path = '' as $$
  select p.id, p.premio, p.n, p.motivo, p.ate from public.presentes p
  where (p.para = eu or p.para is null) and p.ate > now()
    and not exists (select 1 from public.presentes_pegos g where g.presente_id = p.id and g.user_id = eu)
  order by p.id limit 20;
$$;

-- Marca o presente como pego e grava a partida com ele, juntos. false se já foi pego, venceu ou não é desta conta.
create function public.pegar_presente(dono uuid, presente bigint, rev_antes integer, linha jsonb) returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  if not exists (select 1 from public.presentes p where p.id = presente and (p.para = dono or p.para is null) and p.ate > now()) then return false; end if;
  insert into public.presentes_pegos (presente_id, user_id) values (presente, dono) on conflict do nothing;
  if not found then return false; end if;
  perform public.gravar_partida(dono, rev_antes, linha);
  return true;
end;
$$;

-- Números do painel. A última gravação de uma partida é marco_em mais os passos (0,05 s cada).
create function public.admin_numeros() returns jsonb
language sql stable set search_path = '' as $$
  with ultima as (select s.marco_em + s.passos * interval '50 milliseconds' as em from public.saves s)
  select jsonb_build_object(
    'contas', (select count(*) from auth.users),
    'contas_dia', (select count(*) from auth.users where created_at > now() - interval '1 day'),
    'contas_semana', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'partidas', (select count(*) from public.saves),
    'ativos_dia', (select count(*) from ultima where em > now() - interval '1 day'),
    'ativos_semana', (select count(*) from ultima where em > now() - interval '7 days'),
    'recorde', (select max(recorde) from public.saves where not importada),
    'poder', (select max(poder) from public.saves where not importada),
    'apelidos', (select count(*) from public.perfis),
    'vips', (select count(*) from public.vips where ate > now()),
    'anuncios', (select count(*) from public.anuncios where estado = 'aberto'),
    'vendas_semana', (select count(*) from public.anuncios where vendido_em > now() - interval '7 days'),
    'sucata_semana', (select coalesce(sum(preco), 0) from public.anuncios where vendido_em > now() - interval '7 days'),
    'clas', (select count(*) from public.clas),
    'membros', (select count(*) from public.cla_membros),
    'mensagens_dia', (select count(*) from public.cla_mensagens where criado_em > now() - interval '1 day'),
    'presentes_semana', (select count(*) from public.presentes_pegos where pego_em > now() - interval '7 days'),
    'suspensos', (select count(*) from public.suspensoes where ate > now()));
$$;

-- Busca por apelido (parte dele) ou pelo começo do id da conta. Até 30.
create function public.admin_buscar(q text)
returns table (user_id uuid, apelido text, recorde integer, poder bigint, central integer, importada boolean, criado_em timestamptz, ultima timestamptz, suspenso_ate timestamptz, cla text)
language sql stable set search_path = '' as $$
  select u.id, p.apelido, s.recorde, s.poder, s.central, s.importada, u.created_at,
    s.marco_em + s.passos * interval '50 milliseconds', su.ate, c.nome
  from auth.users u
    left join public.perfis p on p.user_id = u.id
    left join public.saves s on s.user_id = u.id
    left join public.suspensoes su on su.user_id = u.id and su.ate > now()
    left join public.cla_membros m on m.user_id = u.id
    left join public.clas c on c.id = m.cla_id
  where q = '' or p.apelido ilike '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%' or replace(u.id::text, '-', '') like lower(replace(q, '-', '')) || '%'
  order by s.recorde desc nulls last limit 30;
$$;

-- Suspensos saem dos rankings e do mapa de saques (mesmas funções de antes, com o filtro).
create or replace function public.ranking(tipo text, eu uuid)
returns table (posicao bigint, apelido text, recorde integer, poder bigint, meu boolean, importada boolean)
language sql stable set search_path = '' as $$
  with lista as (
    select coalesce(p.apelido, 'Sobrevivente ' || upper(substr(replace(s.user_id::text, '-', ''), 1, 4))) as apelido,
      s.recorde, s.poder, s.user_id, s.importada,
      row_number() over (order by s.importada, case when tipo = 'poder' then s.poder else s.recorde end desc, s.recorde_em, s.user_id) as posicao
    from public.saves s left join public.perfis p on p.user_id = s.user_id
    where not exists (select 1 from public.suspensoes su where su.user_id = s.user_id and su.ate > now())
  )
  select l.posicao, l.apelido, l.recorde, l.poder, l.user_id = eu, l.importada from lista l where l.posicao <= 50 or l.user_id = eu order by l.posicao;
$$;
create or replace function public.ranking_semanal(tipo text, eu uuid, sem integer)
returns table (posicao bigint, apelido text, valor integer, meu boolean)
language sql stable set search_path = '' as $$
  with lista as (
    select coalesce(p.apelido, 'Sobrevivente ' || upper(substr(replace(s.user_id::text, '-', ''), 1, 4))) as apelido,
      case when tipo = 'pvp' then s.pvp else s.recorde - s.recorde_inicio end as valor, s.user_id
    from public.semanas s left join public.perfis p on p.user_id = s.user_id
    where s.semana = sem and not exists (select 1 from public.suspensoes su where su.user_id = s.user_id and su.ate > now())
  ), ordem as (
    select l.*, row_number() over (order by l.valor desc, l.user_id) as posicao from lista l where l.valor > 0
  )
  select o.posicao, o.apelido, o.valor, o.user_id = eu from ordem o where o.posicao <= 50 or o.user_id = eu order by o.posicao;
$$;
create or replace function public.alvos(eu uuid, nivel integer)
returns table (apelido text, central integer, defesa double precision, poder bigint)
language sql volatile set search_path = '' as $$
  select p.apelido, s.central, s.defesa, s.poder
  from public.saves s join public.perfis p on p.user_id = s.user_id
  where s.user_id <> eu and s.central between greatest(3, nivel - 2) and nivel + 2
    and (s.escudo_ate is null or s.escudo_ate < now())
    and not exists (select 1 from public.suspensoes su where su.user_id = s.user_id and su.ate > now())
  order by random() limit 8;
$$;

do $$
declare f text;
begin
  foreach f in array array['situacao(uuid)', 'presentes_abertos(uuid)', 'pegar_presente(uuid, bigint, integer, jsonb)', 'admin_numeros()', 'admin_buscar(text)',
    'ranking(text, uuid)', 'ranking_semanal(text, uuid, integer)', 'alvos(uuid, integer)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
