-- ===========================================================================
-- LO SGUARDO — Tabella della classifica per Supabase
-- Incolla tutto in Supabase > SQL Editor > New query, poi premi "Run".
-- ===========================================================================

create table if not exists public.classifica (
  id      bigint generated always as identity primary key,
  nome    text        not null check (char_length(nome) between 1 and 16),
  seduta  integer     not null check (seduta between 1 and 200),
  punti   integer     not null check (punti between 0 and 100000000),
  creato  timestamptz not null default now()
);

create index if not exists classifica_ordine on public.classifica (seduta desc, punti desc, creato asc);

-- Sicurezza: chiunque può leggere e aggiungere un punteggio,
-- nessuno può modificarlo o cancellarlo dal gioco.
alter table public.classifica enable row level security;

drop policy if exists "classifica: lettura pubblica" on public.classifica;
create policy "classifica: lettura pubblica"
  on public.classifica for select
  to anon, authenticated
  using (true);

drop policy if exists "classifica: inserimento pubblico" on public.classifica;
create policy "classifica: inserimento pubblico"
  on public.classifica for insert
  to anon, authenticated
  with check (char_length(nome) between 1 and 16 and seduta between 1 and 200);

grant select, insert on public.classifica to anon, authenticated;
