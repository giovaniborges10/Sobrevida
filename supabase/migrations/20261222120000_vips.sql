-- VIP liberado à mão: quem tem uma linha com "ate" no futuro é VIP. Só a função "jogo" lê; ninguém grava pelo navegador.
create table public.vips (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ate timestamptz not null,
  mudou_em timestamptz not null default now()
);
alter table public.vips enable row level security; -- sem políticas: só a chave de serviço passa

-- Dá (ou estende) VIP por "dias" para o dono do apelido. Rode no SQL Editor do Supabase:
--   select public.dar_vip('Apelido', 30);
-- Com dias <= 0, tira o VIP. Devolve a nova data de fim, ou null se o apelido não existe.
create function public.dar_vip(apelido text, dias integer)
returns timestamptz
language plpgsql volatile set search_path = '' as $$
declare
  dono uuid;
  fim timestamptz;
begin
  select p.user_id into dono from public.perfis p where lower(p.apelido) = lower(dar_vip.apelido);
  if dono is null then return null; end if;
  if dias <= 0 then
    delete from public.vips where user_id = dono;
    return now();
  end if;
  insert into public.vips as v (user_id, ate) values (dono, now() + make_interval(days => dias))
  on conflict (user_id) do update set ate = greatest(v.ate, now()) + make_interval(days => dias), mudou_em = now()
  returning ate into fim;
  return fim;
end;
$$;
revoke execute on function public.dar_vip(text, integer) from public, anon, authenticated;
grant execute on function public.dar_vip(text, integer) to service_role;
