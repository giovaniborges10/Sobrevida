-- Clãs: grupos de até 20 contas com chat, doação de recursos entre membros e um chefão por semana.
-- Como em "saves", só a função "jogo" lê e grava (RLS ligado, sem políticas).
create table public.clas (
  id bigint generated always as identity primary key,
  nome text not null check (char_length(nome) between 3 and 20),
  dono uuid not null references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);
create unique index clas_nome on public.clas (lower(nome));
create table public.cla_membros (
  user_id uuid primary key references auth.users (id) on delete cascade,
  cla_id bigint not null references public.clas (id) on delete cascade,
  entrou_em timestamptz not null default now()
);
create index cla_membros_cla on public.cla_membros (cla_id);
create table public.cla_mensagens (
  id bigint generated always as identity primary key,
  cla_id bigint not null references public.clas (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  texto text not null check (char_length(texto) between 1 and 200),
  criado_em timestamptz not null default now()
);
create index cla_mensagens_cla on public.cla_mensagens (cla_id, id desc);
create table public.doacoes (
  id bigint generated always as identity primary key,
  cla_id bigint not null references public.clas (id) on delete cascade,
  de uuid references auth.users (id) on delete set null,
  para uuid not null references auth.users (id) on delete cascade,
  recurso text not null check (recurso in ('comida', 'agua', 'remedios', 'combustivel', 'energia', 'pecas')),
  quantidade bigint not null check (quantidade > 0),
  estado text not null default 'pendente' check (estado in ('pendente', 'recebida')),
  criado_em timestamptz not null default now()
);
create index doacoes_para on public.doacoes (para) where estado = 'pendente';
create index doacoes_de on public.doacoes (de, criado_em desc);
create table public.cla_chefes (
  cla_id bigint not null references public.clas (id) on delete cascade,
  semana integer not null,
  vida bigint not null check (vida > 0),
  dano bigint not null default 0,
  primary key (cla_id, semana)
);
create table public.cla_golpes (
  cla_id bigint not null references public.clas (id) on delete cascade,
  semana integer not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  dia integer not null,
  dano bigint not null,
  primary key (cla_id, semana, user_id, dia)
);
create table public.cla_premios (
  cla_id bigint not null references public.clas (id) on delete cascade,
  semana integer not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (cla_id, semana, user_id)
);
alter table public.clas enable row level security;
alter table public.cla_membros enable row level security;
alter table public.cla_mensagens enable row level security;
alter table public.doacoes enable row level security;
alter table public.cla_chefes enable row level security;
alter table public.cla_golpes enable row level security;
alter table public.cla_premios enable row level security;

-- Cria o clã com quem pede de dono e primeiro membro. Devolve o id, ou null se já está num clã ou o nome existe.
create function public.criar_cla(eu uuid, nome_cla text) returns bigint
language plpgsql volatile set search_path = '' as $$
declare novo bigint;
begin
  if exists (select 1 from public.cla_membros where user_id = eu) then return null; end if;
  if exists (select 1 from public.clas where lower(nome) = lower(nome_cla)) then return null; end if;
  insert into public.clas (nome, dono) values (nome_cla, eu) returning id into novo;
  insert into public.cla_membros (user_id, cla_id) values (eu, novo);
  return novo;
end;
$$;

-- Entra num clã com vaga (até "limite" membros). Devolve false se já está num clã, o clã não existe ou está cheio.
create function public.entrar_cla(eu uuid, cla bigint, limite integer) returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  perform 1 from public.clas where id = cla for update; -- uma entrada por vez em cada clã
  if not found then return false; end if;
  if exists (select 1 from public.cla_membros where user_id = eu) then return false; end if;
  if (select count(*) from public.cla_membros where cla_id = cla) >= limite then return false; end if;
  insert into public.cla_membros (user_id, cla_id) values (eu, cla);
  return true;
end;
$$;

-- Sai do clã. Se era o dono, o membro mais antigo assume; se era o último, o clã acaba.
create function public.sair_cla(eu uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare cla bigint; proximo uuid;
begin
  delete from public.cla_membros where user_id = eu returning cla_id into cla;
  if cla is null then return; end if;
  select user_id into proximo from public.cla_membros where cla_id = cla order by entrou_em, user_id limit 1;
  if proximo is null then delete from public.clas where id = cla;
  else update public.clas set dono = proximo where id = cla and dono = eu;
  end if;
end;
$$;

-- Clãs para entrar: os 30 com mais membros, com vaga.
create function public.clas_abertos(limite integer)
returns table (id bigint, nome text, membros bigint, poder numeric)
language sql stable set search_path = '' as $$
  select c.id, c.nome, count(m.user_id), coalesce(sum(s.poder), 0)
  from public.clas c join public.cla_membros m on m.cla_id = c.id left join public.saves s on s.user_id = m.user_id
  group by c.id, c.nome having count(m.user_id) < limite
  order by count(m.user_id) desc, c.id limit 30;
$$;

-- Os membros de um clã, com apelido, poder e recorde.
create function public.membros_do_cla(cla bigint)
returns table (user_id uuid, apelido text, poder bigint, recorde integer, entrou_em timestamptz)
language sql stable set search_path = '' as $$
  select m.user_id, coalesce(p.apelido, 'Sobrevivente ' || upper(substr(replace(m.user_id::text, '-', ''), 1, 4))), coalesce(s.poder, 0), coalesce(s.recorde, 1), m.entrou_em
  from public.cla_membros m left join public.perfis p on p.user_id = m.user_id left join public.saves s on s.user_id = m.user_id
  where m.cla_id = cla order by s.poder desc nulls last, m.entrou_em;
$$;

-- Golpe no chefão da semana: um por membro por dia, com o poder da partida. Cria o chefão no primeiro golpe da semana.
-- Devolve o dano dado (0 se já bateu hoje ou o chefão já caiu).
create function public.golpear_chefe_cla(eu uuid) returns bigint
language plpgsql volatile set search_path = '' as $$
declare cla bigint; sem integer := public.semana_atual(); hoje integer := floor((extract(epoch from now()) - 1797822000) / 86400)::integer; forca bigint; ch record;
begin
  select cla_id into cla from public.cla_membros where user_id = eu;
  if cla is null then return 0; end if;
  insert into public.cla_chefes (cla_id, semana, vida)
  select cla, sem, greatest(1000, 4 * coalesce(sum(s.poder), 0)) from public.cla_membros m left join public.saves s on s.user_id = m.user_id where m.cla_id = cla
  on conflict do nothing;
  select * into ch from public.cla_chefes where cla_id = cla and semana = sem for update;
  if ch.dano >= ch.vida then return 0; end if;
  select greatest(1, coalesce(poder, 1)) into forca from public.saves where user_id = eu;
  forca := least(coalesce(forca, 1), ch.vida - ch.dano);
  insert into public.cla_golpes (cla_id, semana, user_id, dia, dano) values (cla, sem, eu, hoje, forca) on conflict do nothing;
  if not found then return 0; end if;
  update public.cla_chefes set dano = dano + forca where cla_id = cla and semana = sem;
  return forca;
end;
$$;

-- Doação: grava a partida de quem doa e a doação juntas, se os dois são do mesmo clã.
create function public.doar_cla(dono uuid, rev_antes integer, linha jsonb, para_quem uuid, rec text, qtd bigint) returns boolean
language plpgsql volatile set search_path = '' as $$
declare cla bigint;
begin
  select a.cla_id into cla from public.cla_membros a join public.cla_membros b on b.cla_id = a.cla_id where a.user_id = dono and b.user_id = para_quem and dono <> para_quem;
  if cla is null then return false; end if;
  insert into public.doacoes (cla_id, de, para, recurso, quantidade) values (cla, dono, para_quem, rec, qtd);
  perform public.gravar_partida(dono, rev_antes, linha);
  return true;
end;
$$;

-- Recebe as doações dos ids e grava a partida juntas.
create function public.receber_doacoes(dono uuid, rev_antes integer, linha jsonb, ids bigint[]) returns boolean
language plpgsql volatile set search_path = '' as $$
begin
  update public.doacoes set estado = 'recebida' where id = any (ids) and para = dono and estado = 'pendente';
  if not found then return false; end if;
  perform public.gravar_partida(dono, rev_antes, linha);
  return true;
end;
$$;

-- Prêmio do chefão caído: para quem bateu nele nesta semana, uma vez.
create function public.pegar_premio_cla(dono uuid, rev_antes integer, linha jsonb) returns boolean
language plpgsql volatile set search_path = '' as $$
declare cla bigint; sem integer := public.semana_atual();
begin
  select cla_id into cla from public.cla_membros where user_id = dono;
  if cla is null then return false; end if;
  if not exists (select 1 from public.cla_chefes where cla_id = cla and semana = sem and dano >= vida) then return false; end if;
  if not exists (select 1 from public.cla_golpes where cla_id = cla and semana = sem and user_id = dono) then return false; end if;
  insert into public.cla_premios (cla_id, semana, user_id) values (cla, sem, dono) on conflict do nothing;
  if not found then return false; end if;
  perform public.gravar_partida(dono, rev_antes, linha);
  return true;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['criar_cla(uuid, text)', 'entrar_cla(uuid, bigint, integer)', 'sair_cla(uuid)', 'clas_abertos(integer)', 'membros_do_cla(bigint)',
    'golpear_chefe_cla(uuid)', 'doar_cla(uuid, integer, jsonb, uuid, text, bigint)', 'receber_doacoes(uuid, integer, jsonb, bigint[])', 'pegar_premio_cla(uuid, integer, jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end;
$$;
