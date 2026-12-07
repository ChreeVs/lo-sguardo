# Lo Sguardo — Pubblicare su itch.io

Il gioco da caricare è **`itch/lo-sguardo-itch.zip`**. Si ricrea quando vuoi con:

```
python build-itch.py
```

---

## 1. Crea il progetto

Su itch.io: **Dashboard → Create new project**.

| Campo | Cosa mettere |
|---|---|
| Title | Lo Sguardo |
| Project URL | `chreevs.itch.io/lo-sguardo` |
| Short description or tagline | EN: *A deckbuilder in ASCII where your enemy is an Eye that judges you.* |
| Classification | Games |
| Kind of project | **HTML** |
| Release status | In development (o Released, se lo consideri finito) |
| Pricing | No payments, oppure **Donate** (offerta libera, minimo 0) |

## 2. Carica il gioco

1. **Uploads → Upload files** e scegli `lo-sguardo-itch.zip`.
2. Spunta **"This file will be played in the browser"**.

**Embed options** (sotto, nella stessa pagina):

| Opzione | Valore |
|---|---|
| Embed in page | Manually set size |
| Viewport dimensions | **1280 × 720** |
| Mobile friendly | No (serve mouse e tastiera) |
| Automatically start on page load | No (si clicca "Run game": serve per l'audio) |
| Fullscreen button | **Sì** |
| Enable scrollbars | No |

## 3. Descrizione

Incolla nel campo **Description**. Va bene il testo semplice: itch lo formatta da solo.

### EN

> **It's watching you.**
>
> Every session, a living Eye stares at you from across the table. It thinks very highly of itself. Your job is to make it collapse.
>
> **Lo Sguardo** is a roguelite deckbuilder drawn entirely in ASCII characters, where the enemy isn't a monster: it's a gaze.
>
> **Chain colours. Close the gaze. Strike.**
> - Line up your cards: cards of the same colour build a chain, and every link multiplies the next.
> - Nothing happens until you close the gaze: then the whole row hits at once.
> - The Eye stares at one colour each blink: play into its gaze to double your damage.
> - Effect cards bend the rules: echoes, surges, double-coloured cards, tears that fit any chain.
>
> **An enemy with feelings**
> The Eye laughs at weak plays, gets nervous when you build a dangerous chain, trembles with fear when the next card could finish it, rages, cries, and gets bored if you hesitate. It talks, too, and what it says changes with how hurt it is.
>
> **A run that never ends**
> - Endless sessions with thresholds that keep rising.
> - The Optician sells stronger cards and permanent lenses between sessions.
> - Special eyes with rules of their own, new eyes to unlock, difficulty levels and achievements.
> - Online leaderboards for the deepest session and the biggest single strike.
>
> A short guide teaches you the basics; new rules arrive one at a time.
>
> *Have you ever stared at someone who stared back harder?*
>
> Controls: mouse (click or drag the cards) · Space: close the gaze · 1-5: play a card · D: discard · C: cinema mode · M: music
> Languages: English, Italiano

### IT

> **Ti sta guardando.**
>
> A ogni seduta, un Occhio vivo ti fissa dall'altra parte del tavolo. Ha un'ottima opinione di sé. Il tuo compito è farlo crollare.
>
> **Lo Sguardo** è un deckbuilder roguelite disegnato interamente in caratteri ASCII, dove il nemico non è un mostro: è uno sguardo.
>
> **Catene di colore. Chiudi lo sguardo. Colpisci.**
> - Metti le carte in fila: quelle dello stesso colore formano una catena, e ogni anello moltiplica il successivo.
> - Non succede niente finché non chiudi lo sguardo: allora tutta la fila colpisce insieme.
> - A ogni battito l'Occhio fissa un colore: gioca dentro il suo sguardo per raddoppiare i danni.
> - Le carte con effetto piegano le regole: echi, slanci, carte a due colori, lacrime che continuano ogni catena.
>
> **Un nemico con dei sentimenti**
> L'Occhio ride delle giocate deboli, si innervosisce quando prepari una catena pericolosa, trema di paura quando la prossima carta potrebbe finirlo, si arrabbia, piange e si annoia se esiti. E parla, e quello che dice cambia con quanto è ferito.
>
> **Una partita che non finisce mai**
> - Sedute infinite con soglie sempre più alte.
> - Tra una seduta e l'altra l'Ottico vende carte più forti e lenti permanenti.
> - Occhi speciali con regole tutte loro, nuovi occhi da sbloccare, livelli di difficoltà e obiettivi.
> - Classifica online per la seduta più lontana e il colpo più forte.
>
> Una breve guida insegna le basi; le regole nuove arrivano una alla volta.
>
> *Hai mai fissato qualcuno che ti fissava più forte?*
>
> Comandi: mouse (clic o trascina le carte) · Spazio: chiudi lo sguardo · 1-5: gioca una carta · D: scarta · C: modalità cinema · M: musica
> Lingue: English, Italiano

## 4. Dettagli

| Campo | Valore |
|---|---|
| Genre | Card Game |
| Tags (max 10) | deckbuilding, roguelite, ascii, card-game, singleplayer, psychological, strategy, minimalist, dark-humor, eyes |
| AI generation disclosure | itch chiede se il progetto contiene contenuti generati con l'IA. Rispondi tu in modo corretto: codice e testi (frasi dell'occhio, descrizioni) sono stati scritti con l'aiuto di un'IA. |
| Inputs | Mouse, Keyboard |
| Accessibility | Subtitles (tutto è testo) |
| Languages | English, Italian |
| Community | Comments (consigliato: i primi giocatori lasciano commenti utili) |
| Visibility | **Draft** per provarlo, poi **Public** |

## 5. Immagini

| Immagine | Dimensioni | Cosa mettere |
|---|---|---|
| Cover image | **630 × 500** (minimo 315 × 250) | Occhio in primo piano con il logo LO SGUARDO sotto |
| Screenshots | 3-5, larghezza 1280 o più | Fila con catena lunga · occhio che trema di paura · "DEVASTANTE" · l'Ottico · un occhio speciale |
| Trailer | link YouTube | il video registrato da `trailer.html` |

## 6. Aspetto della pagina (Edit theme)

| Elemento | Colore |
|---|---|
| Background | `#05060a` |
| Text | `#dde5f0` |
| Link | `#5fd4ef` |
| Button | `#5fd4ef` |
| Font | monospace (per esempio "Courier" o simile) |

## 7. Da sapere

- La **classifica online** funziona anche da itch: i punteggi finiscono nella stessa classifica di GitHub Pages.
- Record, obiettivi e impostazioni sono salvati nel browser del giocatore **per sito**: chi giocava su GitHub Pages su itch ricomincia da zero.
- Il trailer funziona anche dalla pagina itch, aggiungendo `?trailer` all'indirizzo del gioco; per registrarlo resta più comodo il sito GitHub Pages.
- Quando aggiorni il gioco: `python build-itch.py` e carica di nuovo lo zip (puoi sostituire il file vecchio).
