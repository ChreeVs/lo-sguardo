-- ===========================================================================
-- LO SGUARDO — Telemetria dettagliata delle partite
-- Da eseguire DOPO supabase-partite.sql.
-- Incolla tutto in Supabase > SQL Editor > New query, poi premi "Run".
--
-- Aggiunge alla tabella "partite" una colonna "dati" (JSON) e due eventi nuovi:
--   inizio  -> livello, occhio sfidato, dono
--   seduta  -> seduta vinta: soglia, punti, colpi di ogni battito, lenti, mazzo...
--   fine    -> come "seduta", per la seduta persa
--   salto   -> sedute saltate e premi presi
--   ottico  -> cosa e' stato comprato, dimenticato o migliorato
-- Nessun dato personale. Le righe restano leggibili solo dalla dashboard.
-- Le versioni vecchie del gioco continuano a funzionare (inviano dati vuoti).
-- ===========================================================================

alter table public.partite add column if not exists dati jsonb;

alter table public.partite drop constraint if exists partite_evento_check;
alter table public.partite add constraint partite_evento_check
  check (evento in ('inizio', 'seduta', 'fine', 'salto', 'ottico'));

-- niente righe enormi
alter table public.partite drop constraint if exists partite_dati_size;
alter table public.partite add constraint partite_dati_size
  check (dati is null or pg_column_size(dati) < 8000);

-- ---------------------------------------------------------------------------
-- Viste di riepilogo (le apri in Table Editor o con select * from ...)
-- ---------------------------------------------------------------------------

-- Per ogni seduta: quante volte giocata, quante perse, battiti usati, soglia
create or replace view public.tele_sedute
  with (security_invoker = true) as
select
  seduta,
  count(*)                                                        as giocate,
  count(*) filter (where evento = 'fine')                         as perse,
  round(100.0 * count(*) filter (where evento = 'fine') / count(*), 1) as perse_pct,
  count(*) filter (where (dati->>'oneshot')::boolean)             as al_primo_battito,
  round(avg(jsonb_array_length(dati->'colpi')), 2)                as battiti_usati,
  round(avg((dati->>'soglia')::numeric))                          as soglia_media,
  count(*) filter (where (dati->>'adattata')::boolean)            as soglia_adattata
from public.partite
where evento in ('seduta', 'fine') and dati is not null
group by seduta
order by seduta;

-- Per ogni occhio speciale: quante volte sconfitto e quante volte ha vinto lui
create or replace view public.tele_boss
  with (security_invoker = true) as
select
  dati->>'boss'                                                   as boss,
  count(*)                                                        as incontri,
  count(*) filter (where evento = 'fine')                         as vinti_da_lui,
  round(100.0 * count(*) filter (where evento = 'fine') / count(*), 1) as vinti_da_lui_pct
from public.partite
where evento in ('seduta', 'fine') and dati->>'boss' is not null
group by 1
order by vinti_da_lui_pct desc;

-- Per ogni lente: in quante partite c'era alla fine e a che seduta si arriva in media
create or replace view public.tele_lenti
  with (security_invoker = true) as
select
  l.lente,
  count(*)                    as partite,
  round(avg(p.seduta), 2)     as seduta_media,
  max(p.seduta)               as seduta_massima
from public.partite p
cross join lateral jsonb_array_elements_text(p.dati->'lenti') as l(lente)
where p.evento = 'fine'
group by l.lente
order by seduta_media desc;

-- Per livello di difficolta' e occhio sfidato: a che seduta finiscono le partite
create or replace view public.tele_livelli
  with (security_invoker = true) as
select
  (dati->>'livello')::int     as livello,
  dati->>'occhio'             as occhio,
  count(*)                    as partite,
  round(avg(seduta), 2)       as seduta_media,
  percentile_cont(0.5) within group (order by seduta) as seduta_mediana,
  max(seduta)                 as seduta_massima
from public.partite
where evento = 'fine' and dati is not null
group by 1, 2
order by 1, 2;

-- Cosa si compra dall'Ottico
create or replace view public.tele_ottico
  with (security_invoker = true) as
select
  c.cosa,
  count(*) as volte
from public.partite p
cross join lateral jsonb_array_elements_text(p.dati->'comprati') as c(cosa)
where p.evento = 'ottico'
group by c.cosa
order by volte desc;

revoke all on public.tele_sedute, public.tele_boss, public.tele_lenti,
  public.tele_livelli, public.tele_ottico from anon, authenticated;
