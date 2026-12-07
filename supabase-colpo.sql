-- ===========================================================================
-- LO SGUARDO — Colpo migliore in classifica
-- Aggiunge alla tabella "classifica" il colpo piu' forte fatto in un battito.
-- Incolla tutto in Supabase > SQL Editor > New query, poi premi "Run".
-- (Si puo' eseguire piu' volte senza problemi.)
-- ===========================================================================

alter table public.classifica
  add column if not exists colpo integer not null default 0;

alter table public.classifica
  drop constraint if exists classifica_colpo_check;
alter table public.classifica
  add constraint classifica_colpo_check check (colpo between 0 and 100000000);

create index if not exists classifica_colpo on public.classifica (colpo desc, creato asc);

-- I permessi di lettura e inserimento esistenti valgono anche per la nuova colonna.
grant select, insert on public.classifica to anon, authenticated;
