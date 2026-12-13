# Lo Sguardo

Deckbuilder roguelite in ASCII: un occhio ti legge dentro e tu devi farlo piangere prima di perdere la testa. Il gioco non finisce: l'occhio diventa piu' duro a ogni seduta. Fin dove arrivi?

**Gioca:** apri `sguardo.html` (online: la pagina GitHub Pages del repository).

## Come si gioca
- Tu hai la **Lucidita'**. L'occhio ha tre emozioni: **Tristezza**, **Rabbia** e **Paura**. Le carte non hanno numeri: ognuna e' una mossa con un disegno animato.
- Peschi 5 carte e ne giochi fino a 3. L'occhio **fissa una carta** della tua mano: quella, in quel turno, non si puo' giocare.
- Finite le occhiate l'occhio **ti attacca**: piu' e' arrabbiato, piu' Lucidita' perdi. A zero impazzisci e la partita finisce.
- Barre piene: Tristezza = piange e vinci la seduta; Rabbia = esplode e ti colpisce forte; Paura = si nasconde e salta l'attacco.
- Combo: due famiglie diverse nello stesso turno, in qualsiasi ordine (Ricordo + Ferita = Ferita aperta, Ricordo + Conforto = Nostalgia dolce, Ferita + Ombra = Incubo, Conforto + Ombra = Bugia pietosa), oppure tre della stessa famiglia (Crollo).
- Regole e bilanciamento in `sguardo-regole.js`: `node -e "console.log(require('./sguardo-regole.js').simulate(300))"`.
- Tasti: `1-5` gioca una carta, `spazio` chiude lo sguardo, `m` suono.

## Classifica online (Supabase, gratuita)
1. In Supabase apri **SQL Editor > New query**, incolla `supabase-classifica.sql` e premi **Run**.
2. Prendi l'URL del progetto (`https://<project-ref>.supabase.co`, il ref e' nell'indirizzo della dashboard) e la chiave **publishable** (`sb_publishable_...`, in *Project Settings > API Keys*) o la vecchia **anon**.
3. Incollali in `classifica-config.js` e fai commit/push.

Senza configurazione il gioco usa una classifica locale nel browser.

## Statistiche delle partite (facoltative)
Incolla `supabase-partite.sql` nello SQL Editor e premi **Run**: il gioco registra in forma anonima ogni partita iniziata, ogni seduta vinta e ogni fine partita (tabella `partite`, riepilogo per giorno nella vista `partite_riepilogo`). Le righe non sono leggibili dal gioco, solo dalla dashboard. In locale (localhost) non viene inviato nulla.

Per la telemetria dettagliata incolla anche `supabase-telemetria.sql` e premi **Run**. Ogni seduta giocata manda soglia, punti, colpi di ogni battito, lenti, composizione del mazzo, occhio speciale, livello e occhio sfidato; in più arrivano gli eventi `salto` (sedute saltate e premi) e `ottico` (cosa si compra). I riepiloghi sono nelle viste `tele_sedute`, `tele_boss`, `tele_lenti`, `tele_livelli` e `tele_ottico`. Finché lo script non è eseguito il gioco continua a mandare i dati di base.

## Modalita' cinema, GIF e sfondi animati
Nel gioco premi **C**: occhio a tutto schermo, personalizzabile. **J** scatta un JPG, **G** registra una GIF di 4 secondi, **W** scarica un pacchetto per **Wallpaper Engine** (zip con `index.html` autonomo e `project.json`).
`wallpaper.html` e' lo sfondo animato come pagina web (va bene anche per Lively Wallpaper), es. `wallpaper.html#pose=piange&iris=violet&gaze=auto`.

## File
- `sguardo.html`, `sguardo.js`, `sguardo.css`: il gioco
- `sguardo-regole.js`: regole, carte, lenti e simulazione (funziona anche in node)
- `ascii-engine.js`, `scenes.js`, `eye-expressive.js`, `synth-audio.js`, `style.css`: motore ASCII, occhio animato ed espressivo, suono
- `sguardo-lang.js`: testi in italiano e inglese
- `export-tools.js`: GIF e ZIP senza librerie esterne
- `wallpaper.html`, `wallpaper.js`: lo sfondo animato
- `galleria.html` + `app.js`: la galleria ASCII originale
- `terapeuta.html/js/css`: il primo prototipo, Il Terapeuta

Per giocare in locale serve un piccolo server (gli script non si caricano col doppio clic):
`python -m http.server 8765` e poi http://localhost:8765
