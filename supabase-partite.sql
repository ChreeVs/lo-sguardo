-- ===========================================================================
-- LO SGUARDO — Contatore anonimo delle partite
-- Incolla tutto in Supabase > SQL Editor > New query, poi premi "Run".
--
-- Il gioco aggiunge una riga quando:
--   inizio  -> parte una nuova partita
--   seduta  -> una seduta viene vinta (seduta = quella appena superata)
--   fine    -> la partita finisce (seduta = quella in cui hai perso)
-- "run" lega gli eventi della stessa partita. Nessun dato personale.
-- Le righe NON sono leggibili dal gioco: le vedi solo tu dalla dashboard.
-- ===========================================================================

create table if not exists public.partite (
  id      bigint generated always as identity primary key,
  run     uuid        not null,
  evento  text        not null check (evento in ('inizio', 'seduta', 'fine')),
  seduta  integer     not null default 0 check (seduta between 0 and 200),
  punti   integer     not null default 0 check (punti between 0 and 100000000),
  creato  timestamptz not null default now()
);

create index if not exists partite_creato on public.partite (creato desc);
create index if not exists partite_run on public.partite (run);

alter table public.partite enable row level security;

drop policy if exists "partite: solo inserimento" on public.partite;
create policy "partite: solo inserimento"
  on public.partite for insert
  to anon, authenticated
  with check (true);

grant insert on public.partite to anon, authenticated;

-- Riepilogo comodo da aprire in Table Editor (o con: select * from partite_riepilogo;)
create or replace view public.partite_riepilogo
  with (security_invoker = true) as
select
  date_trunc('day', creato)::date                         as giorno,
  count(*) filter (where evento = 'inizio')               as partite_iniziate,
  count(*) filter (where evento = 'fine')                 as partite_finite,
  max(seduta) filter (where evento = 'fine')              as seduta_massima,
  round(avg(seduta) filter (where evento = 'fine'), 1)    as seduta_media
from public.partite
group by 1
order by 1 desc;

revoke all on public.partite_riepilogo from anon, authenticated;
