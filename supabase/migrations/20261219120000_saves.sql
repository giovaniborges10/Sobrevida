-- Uma partida por conta. Só a função "jogo" lê e grava: nenhum jogador acessa a tabela direto.
create table public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rev integer not null default 1,        -- muda a cada gravação; impede que dois aparelhos se sobrescrevam
  estado text not null,                  -- save no começo de uma fase; texto, para manter a ordem dos campos
  acoes jsonb not null default '[]',     -- o que o jogador fez depois desse começo de fase
  passos integer not null default 0,     -- passos já jogados depois desse começo de fase
  marco_em timestamptz not null default now() -- hora do servidor que corresponde a esse começo de fase
);
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
grant select, insert, update, delete on public.saves to service_role;
