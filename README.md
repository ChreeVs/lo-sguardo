# Lo Sguardo

Deckbuilder roguelite in ASCII: un occhio ti giudica e tu devi farlo crollare con catene di carte dello stesso colore. Il gioco non finisce: le soglie salgono a ogni seduta. Fin dove arrivi?

**Gioca:** apri `sguardo.html` (online: la pagina GitHub Pages del repository).

## Come si gioca
- Ogni carta ha un colore e un numero. Giocale in fila: ogni carta vale *numero x catena*, dove la catena conta le carte dello stesso colore di seguito.
- Hai 4 battiti per seduta per riempire la barra e far crollare l'occhio.
- Ogni seduta aggiunge una regola nuova (sguardo, Ottico, noia, lenti, rabbia, carte speciali, occhi speciali).
- Tasti: `1-5` gioca una carta, `spazio` chiude lo sguardo, `m` suono.

## Classifica online (Supabase, gratuita)
1. In Supabase apri **SQL Editor > New query**, incolla `supabase-classifica.sql` e premi **Run**.
2. Prendi l'URL del progetto (`https://<project-ref>.supabase.co`, il ref e' nell'indirizzo della dashboard) e la chiave **publishable** (`sb_publishable_...`, in *Project Settings > API Keys*) o la vecchia **anon**.
3. Incollali in `classifica-config.js` e fai commit/push.

Senza configurazione il gioco usa una classifica locale nel browser.

## File
- `sguardo.html`, `sguardo.js`, `sguardo.css`: il gioco
- `ascii-engine.js`, `scenes.js`, `synth-audio.js`, `style.css`: motore ASCII, occhio animato e suono
- `galleria.html` + `app.js`: la galleria ASCII originale
- `terapeuta.html/js/css`: il primo prototipo, Il Terapeuta

Per giocare in locale serve un piccolo server (gli script non si caricano col doppio clic):
`python -m http.server 8765` e poi http://localhost:8765
