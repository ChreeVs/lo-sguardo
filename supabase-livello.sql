-- ===========================================================================
-- LO SGUARDO — Livello di difficolta' e occhio sfidato in classifica
-- Aggiunge alla tabella "classifica" il livello (Sguardo 1-8) e l'occhio della partita.
-- Incolla tutto in Supabase > SQL Editor > New query, poi premi "Run".
-- (Si puo' eseguire piu' volte senza problemi.)
-- ===========================================================================

alter table public.classifica
  add column if not exists livello integer not null default 1;

alter table public.classifica
  add column if not exists occhio text not null default 'occhio';

alter table public.classifica
  drop constraint if exists classifica_livello_check;
alter table public.classifica
  add constraint classifica_livello_check check (livello between 1 and 8);

alter table public.classifica
  drop constraint if exists classifica_occhio_check;
alter table public.classifica
  add constraint classifica_occhio_check
  check (occhio in ('occhio', 'bambino', 'stanco', 'geloso', 'antico', 'specchio'));

-- I permessi di lettura e inserimento esistenti valgono anche per le nuove colonne.
grant select, insert on public.classifica to anon, authenticated;
