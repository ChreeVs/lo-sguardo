/* ==========================================================================
   LO SGUARDO — Regole: LO SGUARDO TI LEGGE
   Regole pure su G, senza interfaccia (le usa sguardo.js e la simulazione in node).

   - Tu hai la Lucidita'. L'occhio ha Tristezza, Rabbia e Paura.
   - Peschi 5 carte e ne giochi fino a 3. Ogni carta muove una barra.
   - L'occhio fissa una carta della tua mano: quella non si puo' giocare.
   - Finite le carte l'occhio ti attacca: piu' e' arrabbiato, piu' Lucidita' perdi.
   - Barre piene: Tristezza = piange e vinci; Rabbia = esplode e ti colpisce forte;
     Paura = si nasconde e salta l'attacco.
   - Le carte si influenzano in tre modi (in qualsiasi ordine, mai numeri):
     AURA: finche' la tieni in mano cambia altre carte;
     LEGAME: due carte precise giocate nello stesso turno fanno qualcosa di speciale;
     SEGNO: resta sull'occhio fino a fine seduta (uno solo alla volta).
   ========================================================================== */
(function (root) {
  'use strict';

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  let rnd = Math.random;
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* ========================================================================
     DATI
     ======================================================================== */
  const HAND = 5;
  const OCCHIATE = 3; // carte giocabili per turno
  const LUC_MAX = 10; // la tua Lucidita'
  const RAGE_MAX = 6;
  const FEAR_MAX = 6;
  const EXPLODE_DMG = 3;
  const MAX_LEVEL = 1;
  // Manopole del bilanciamento (provate con strumenti/bilanciamento.js)
  const TUNE = {
    atkDiv: 3, // attacco = 1 + Rabbia / atkDiv
    impatient: 7, // dal turno 7 di una seduta l'occhio perde la pazienza: +1 al colpo per ogni turno in piu'
    hideOnce: true, // si nasconde al massimo una volta per seduta
    base: 1, // colpo minimo a fine turno
    winHeal: 2, // Lucidita' che recuperi quando l'occhio piange
    tBase: 8, // Tristezza da riempire alla prima seduta
    tStep: 3 // quanta Tristezza in piu' a ogni seduta
  };

  // Tacche di Tristezza per farlo piangere: crescono a ogni seduta
  function targetFor(n) { return TUNE.tBase + TUNE.tStep * (n - 1) + Math.floor(Math.max(0, n - 6) ** 1.5); }

  const EMO = {
    t: { name: 'Tristezza', sym: '~', k: 't' },
    r: { name: 'Rabbia', sym: '!', k: 'r' },
    p: { name: 'Paura', sym: '?', k: 'v' }
  };

  // Famiglie di carte (colore e simbolo sulla carta)
  const FAM = {
    ricordi: { name: 'Ricordi', one: 'Ricordo', sym: 'o', k: 'c', desc: 'Fanno piangere, senza rischi.' },
    ferite: { name: 'Ferite', one: 'Ferita', sym: 'x', k: 'r', desc: 'Fanno piangere tanto, ma fanno arrabbiare.' },
    conforti: { name: 'Conforti', one: 'Conforto', sym: '^', k: 'a', desc: 'Calmano la Rabbia e ti fanno respirare.' },
    ombre: { name: 'Ombre', one: 'Ombra', sym: '*', k: 'v', desc: 'Spaventano: con la Paura piena l\'occhio non ti attacca.' }
  };
  const FAM_KEYS = ['ricordi', 'ferite', 'conforti', 'ombre'];

  // Legami: due carte precise giocate nello stesso turno, in qualsiasi ordine
  // (per l'interfaccia si chiamano ancora COMBOS)
  const COMBOS = {
    ritrovarsi: { name: 'Ritrovarsi', cards: ['foto', 'album'], t: 1, back: 'foto', desc: 'Fa piangere e la foto torna in cima al mazzo: la ripeschi il turno dopo.' },
    cameretta: { name: 'Cameretta', cards: ['infanzia', 'ninna'], t: 2, pZero: true, desc: 'La Tristezza sale molto e la Paura sparisce.' },
    scuse: { name: 'Scuse', cards: ['insulto', 'carezza'], t: 1, rZero: true, desc: 'La Rabbia sparisce del tutto e la Tristezza sale.' },
    malignita: { name: 'Malignita\'', cards: ['frecciata', 'sussurro'], t: 1, p: 1, r: -1, desc: 'Non capisce da dove arriva: piange e ha paura, ma non si arrabbia.' },
    smascherato: { name: 'Smascherato', cards: ['bugia', 'verita'], fill: 'p', desc: 'La Paura si riempie di colpo: l\'occhio si nasconde.' }
  };
  const COMBO_KEYS = Object.keys(COMBOS);
  // Segni: restano sull'occhio fino a fine seduta, uno solo alla volta
  const MARKS = {
    crepa: { name: 'Crepa', desc: 'Ogni Ferita fa piangere di piu\'.' },
    calma: { name: 'Calma', desc: 'La Rabbia sale piu\' piano.' },
    fiducia: { name: 'Fiducia', desc: 'Quando l\'occhio blocca una carta, recuperi un po\' di Lucidita\'.' }
  };

  // Attacco dell'occhio a fine turno: dipende dalla Rabbia
  const ATTACKS = {
    nascosto: { name: 'Si nasconde', desc: 'Ha troppa paura: questo turno non ti attacca.' },
    osserva: { name: 'Ti osserva', desc: 'Uno sguardo freddo.' },
    fissa: { name: 'Ti fissa', desc: 'Uno sguardo che pesa.' },
    fulmina: { name: 'Ti fulmina', desc: 'E\' furioso: fa male.' }
  };

  // Le carte: ogni carta fa una cosa sola. Effetti in tacche (t/r/p/luc), mai numeri sulla carta.
  // pix: fotogrammi del disegno animato, 10 righe da 15 punti ('#' pieno): diventano 5 righe di blocchi
  const CARDS = {
    // RICORDI
    foto: { bond: 'ritrovarsi', hint: 'Legame: Album di famiglia', fam: 'ricordi', name: 'Vecchia foto', t: 1, price: 2, starter: true,
      desc: 'Fa piangere un po\'.',
      pix: [['###############', '#.............#', '#.....###.....#', '#....#####....#', '#....#.#.#....#', '#....#####....#', '#.....#.#.....#', '#...#######...#', '#..#########..#', '###############'], ['###############', '#.............#', '#.....###.....#', '#.....####....#', '#....#.#.#....#', '#....##.##....#', '#.....#.......#', '#....####.#...#', '#..##.####.#..#', '###############'], ['###############', '#.............#', '#.....##......#', '#.....###.....#', '#......#.#....#', '#....#..##....#', '#.....#.......#', '#....###..#...#', '#..#..###..#..#', '###############']] },
    infanzia: { bond: 'cameretta', hint: 'Legame: Ninna nanna', fam: 'ricordi', name: 'Ricordo d\'infanzia', t: 2, p: 1, price: 4, starter: true,
      desc: 'Fa piangere e mette un po\' di paura.',
      pix: [['..........###..', '.........#####.', '..........###..', '...........#...', '..........#....', '.....##..#.....', '.....##.#......', '....######.....', '.....####......', '.....#..#......'], ['.......###.....', '......#####....', '.......###.....', '........#......', '........#......', '.....##.#......', '.....##.#......', '....######.....', '.....####......', '.....#..#......']] },
    album: { bond: 'ritrovarsi', hint: 'Legame: Vecchia foto', fam: 'ricordi', name: 'Album di famiglia', t: 3, r: 1, price: 5,
      desc: 'Fa piangere tanto, ma lo irrita un po\'.',
      pix: [['...............', '.#####...#####.', '.#....#.#....#.', '.#.##.#.#.##.#.', '.#.##.#.#.##.#.', '.#....#.#....#.', '.#.##.#.#.##.#.', '.######.######.', '.......#.......', '...............'], ['...........#...', '.#####....##...', '.#....#..#.#...', '.#.##.#.#..#...', '.#.##.#.#..#...', '.#....#.#..#...', '.#.##.#.#.#....', '.######.###....', '.......#.......', '...............']] },
    diario: { aura: { fam: 'ricordi', t: 1 }, hint: 'Aura: Ricordi piu\' forti', fam: 'ricordi', name: 'Diario segreto', t: 1, price: 5,
      desc: 'Fa piangere un po\'. Finche\' resta in mano, i Ricordi fanno piangere di piu\'.',
      pix: [['...........##..', '..########.##..', '..#......#.##..', '..#.####.#.##..', '..#......#.##..', '..#.###.##.##..', '..#.....##..#..', '..#.....##.....', '..########.....', '...............'], ['..........##...', '.########.##...', '.#......#.##...', '.#.####.#.##...', '.#......#.##...', '.#.###.##.##...', '.#.....##..#...', '..#.....##.....', '..########.....', '...............']] },
    // FERITE
    frecciata: { bond: 'malignita', hint: 'Legame: Sussurro', fam: 'ferite', name: 'Frecciata', t: 1, r: 1, price: 2, starter: true,
      desc: 'Fa piangere un po\' e lo fa arrabbiare.',
      pix: [['...............', '...............', '..#............', '...##..........', '########.......', '...##..........', '..#............', '...............', '...............', '...............'], ['...............', '...............', '......#........', '.......##......', '############...', '.......##......', '......#........', '...............', '...............', '...............'], ['...............', '...............', '.#.......#.....', '..#.......##...', '.##############', '..#.......##...', '.#.......#.....', '...............', '...............', '...............']] },
    insulto: { bond: 'scuse', hint: 'Legame: Carezza', fam: 'ferite', name: 'Insulto', t: 3, r: 2, price: 3,
      desc: 'Fa piangere tanto, ma lo fa arrabbiare molto.',
      pix: [['...#######.....', '..#.......#....', '.#..#...#..#...', '.#...#.#...#...', '.#.........#...', '.#..#####..#...', '.#..#...#..#...', '..#.#####.#....', '...#######.....', '...............'], ['...#######..#..', '..#.......#.#..', '.#..#...#..#...', '.#...#.#...#.#.', '.#..#####..#.#.', '.#..#...#..#...', '.#..#...#..#.#.', '..#.#####.#....', '...#######.....', '...............']] },
    verita: { mark: 'crepa', bond: 'smascherato', hint: 'Segno: Crepa', fam: 'ferite', name: 'Verita\' scomoda', t: 3, r: 2, price: 5,
      desc: 'Fa piangere tanto, ma lo fa arrabbiare molto. Lascia il segno Crepa: ogni Ferita fa piangere di piu\'.',
      pix: [['...#########...', '...#.......#...', '...#.......#...', '...#.......#...', '...#.......#...', '...#.......#...', '...#########...', '......###......', '.....#####.....', '...............'], ['...#########...', '...#..#....#...', '...#...#..##...', '...#..#.##.#...', '...#.#..#..#...', '...##..#...#...', '...#########...', '......###......', '.....#####.....', '...............']] },
    // CONFORTI
    pacca: { aura: { attack: -1 }, hint: 'Aura: colpi piu\' deboli', fam: 'conforti', name: 'Pacca sulla spalla', r: -1, price: 2, starter: true,
      desc: 'Lo calma un po\'. Finche\' resta in mano, l\'attacco dell\'occhio fa meno male.',
      pix: [['......###......', '.#########.....', '.#########.....', '..#######......', '..###########..', '.#############.', '.#############.', '.##.........##.', '...............', '...............'], ['......###......', '.....#####.....', '.....#####.....', '.####.###......', '.############..', '.#############.', '.#############.', '.##.........##.', '...............', '...............']] },
    carezza: { bond: 'scuse', hint: 'Legame: Insulto', fam: 'conforti', name: 'Carezza', r: -2, luc: 1, price: 3,
      desc: 'Lo calma molto, e calma anche te.',
      pix: [['..######.......', '....######.....', '....#######....', '...#########...', '...#.......#...', '...#########...', '...#.#####.#...', '....#.....#....', '.....#####.....', '...............'], ['.......######..', '.....########..', '....#######....', '...#########...', '...#.......#...', '...#########...', '...#.#####.#...', '....#.....#....', '.....#####.....', '...............']] },
    ninna: { bond: 'cameretta', hint: 'Legame: Ricordo d\'infanzia', fam: 'conforti', name: 'Ninna nanna', t: 1, r: -1, price: 4,
      desc: 'Lo calma e lo fa piangere un po\'.',
      pix: [['..#.......#....', '..##......##...', '..#.......#....', '.##......##....', '...............', '....#######....', '...#.......#...', '...#.##.##.#...', '....#######....', '...............'], ['....#.......#..', '....##......##.', '....#.......#..', '...##......##..', '...............', '....#######....', '...#.......#...', '...#.##.##.#...', '....#######....', '...............']] },
    respiro: { mark: 'calma', hint: 'Segno: Calma', fam: 'conforti', name: 'Respiro profondo', luc: 1, price: 4,
      desc: 'Recuperi un po\' di Lucidita\'. Lascia il segno Calma: la Rabbia sale piu\' piano.',
      pix: [['...............', '...............', '......###......', '.....#...#.....', '.....#...#.....', '......###......', '...............', '...............', '...............', '...............'], ['...............', '.....#####.....', '....#.....#....', '....#.....#....', '....#.....#....', '....#.....#....', '.....#####.....', '...............', '...............', '...............'], ['....#######....', '...#.......#...', '..#.........#..', '..#.........#..', '..#.........#..', '..#.........#..', '...#.......#...', '....#######....', '...............', '...............'], ['...............', '.....#####.....', '....#.....#....', '....#.....#....', '....#.....#....', '....#.....#....', '.....#####.....', '...............', '...............', '...............']] },
    // OMBRE
    ombra: { aura: { shield: true }, hint: 'Aura: protegge le vicine', fam: 'ombre', name: 'Ombra sul muro', p: 1, price: 2, starter: true,
      desc: 'Lo spaventa un po\'. Finche\' resta in mano, l\'occhio non puo\' bloccare le carte accanto a lei.',
      pix: [['#.....#........', '#....###.......', '#.....#........', '#....###.......', '#...#.#.#......', '#.....#........', '#....#.#.......', '#...#...#......', '###############', '...............'], ['#.#............', '####...........', '#.#............', '####...........', '#.#.#..........', '#.#............', '#.##...........', '##..#..........', '###############', '...............']] },
    sussurro: { bond: 'malignita', hint: 'Legame: Frecciata', fam: 'ombre', name: 'Sussurro', t: 1, p: 2, price: 3,
      desc: 'Lo spaventa molto e lo fa piangere un po\'.',
      pix: [['...............', '........#......', '..###....#.....', '.#####...#.....', '.#...#...#.....', '.#####...#.....', '..###....#.....', '........#......', '...............', '...............'], ['...........#...', '........#...#..', '..###....#..#..', '.#####...#...#.', '.#...#...#...#.', '.#####...#...#.', '..###....#..#..', '........#...#..', '...........#...', '...............']] },
    bugia: { bond: 'smascherato', hint: 'Legame: Verita\' scomoda', fam: 'ombre', name: 'Bugia', t: 1, price: 5, special: 'bugia', rule: '! -> ?',
      desc: 'Fa piangere un po\' e tutta la sua Rabbia diventa Paura.',
      pix: [['....#####......', '...#######.....', '..#.#...#.#....', '..#.......#....', '..#......###...', '..#.......#....', '..#.#####.#....', '...#######.....', '...............', '...............'], ['....#####......', '...#######.....', '..#.#...#.#....', '..#.......#....', '..#......######', '..#.......#....', '..#.#####.#....', '...#######.....', '...............', '...............']] },
    distrazione: { hint: 'Sposta lo sguardo', fam: 'ombre', name: 'Distrazione', t: 1, p: 1, price: 4, special: 'gaze', rule: '(o) ->',
      desc: 'Lo fa piangere e spaventare un po\' e sposta il suo sguardo su un\'altra carta.',
      pix: null },
    // CARTE NUOVE: ognuna e' costruita intorno al suo influsso
    lettera: { fam: 'ricordi', name: 'Lettera mai spedita', t: 1, keep: true, price: 4, hint: 'Resta in mano e cresce',
      desc: 'Resta in mano a fine turno e ogni turno diventa piu\' forte. Quando la giochi fa piangere molto.',
      pix: null },
    urlo: { fam: 'ferite', name: 'Urlo', t: 3, r: 2, aura: { fam: 'ferite', t: 1 }, price: 4, hint: 'Aura: Ferite piu\' forti',
      desc: 'Fa piangere e arrabbiare. Finche\' resta in mano, ogni Ferita fa piangere di piu\'.',
      pix: null },
    promessa: { fam: 'conforti', name: 'Promessa', r: -1, mark: 'fiducia', price: 5, hint: 'Segno: Fiducia',
      desc: 'Lo calma un po\'. Lascia il segno Fiducia: quando l\'occhio blocca una carta, recuperi un po\' di Lucidita\'.',
      pix: null },
    silenzio: { fam: 'conforti', name: 'Silenzio', special: 'silenzio', luc: 1, price: 4, hint: 'Cancella il segno',
      desc: 'Cancella il segno sull\'occhio, calma molto la Rabbia e ti fa respirare.',
      pix: null },
    specchio: { fam: 'ombre', name: 'Specchio', special: 'specchio', bonus: 1, price: 5, hint: 'Copia la carta bloccata',
      desc: 'Copia la carta che l\'occhio sta bloccando, e lo fa piangere un po\' di piu\'.',
      pix: null },
    eco: { fam: 'ombre', name: 'Eco', special: 'eco', price: 5, hint: 'Ripete una carta giocata',
      desc: 'Ripete la carta giocata in questo turno che lo fa piangere di piu\'.',
      pix: [['...............', '..#.#..........', '...#...........', '..###..........', '...............', '...............', '...............', '...............', '...............', '...............'], ['...............', '...............', '...............', '...............', '........#.#....', '.........#.....', '........###....', '...............', '...............', '...............'], ['............#.#', '.............#.', '............###', '...............', '...............', '...............', '...............', '...............', '...............', '...............'], ['...............', '...............', '...............', '...............', '...............', '...............', '......#.#......', '.......#.......', '......###......', '...............']] }
  };

  const STARTER = ['foto', 'foto', 'foto', 'frecciata', 'sussurro', 'pacca', 'pacca', 'ombra', 'ombra', 'infanzia'];

  // Cose che la versione precedente aveva e questa no (vuote, cosi' l'interfaccia non si rompe)
  const LENSES = {};
  const LENS_LOCK = {};
  const EYES = { occhio: { name: 'L\'Occhio', iris: null, desc: 'Ti legge dentro.' } };
  const EYE_ORDER = Object.keys(EYES);
  const FEATURES = { shop: 2 };

  /* ========================================================================
     REGOLE
     ======================================================================== */
  let uid = 1;
  const mk = (id) => ({ uid: uid++, id });
  const def = (card) => CARDS[card.id];

  const R = {
    fxHandler: null,
    fx(kind, ...args) { if (R.fxHandler) R.fxHandler(kind, ...args); },
    setUid(n) { uid = n; },

    has(G, f) { return FEATURES[f] != null && G.seduta >= FEATURES[f]; },
    targetOf(G, n) { return targetFor(n); },
    progress(G) { return G.target ? clamp(G.emo.t / G.target, 0, 1) : 0; },
    rageMax() { return RAGE_MAX; },
    fearMax() { return FEAR_MAX; },
    lucMax() { return LUC_MAX; },
    cardPool() { return Object.keys(CARDS); },

    newRun() {
      const G = {
        seduta: 0, target: 0, deck: STARTER.map(mk), drawPile: [], hand: [], discard: [], played: [],
        emo: { t: 0, r: 0, p: 0 }, luc: LUC_MAX, lacrime: 0, mode: 'play', shop: null, removedThisShop: false,
        stats: { cards: 0, combos: 0, explosions: 0, hides: 0, turns: 0, damage: 0 },
        level: 1, eye: 'occhio', lenses: []
      };
      R.startSeduta(G, 1);
      return G;
    },

    startSeduta(G, n) {
      G.seduta = n;
      G.target = R.targetOf(G, n);
      G.emo = { t: 0, r: 0, p: 0 };
      G.turno = 0;
      G.drawPile = shuffle(G.deck.slice());
      G.hand = [];
      G.discard = [];
      G.played = [];
      G.mark = null;
      G.hidOnce = false;
      G.mode = 'play';
      R.startTurn(G);
    },

    startTurn(G) {
      G.turno++;
      G.hidden = false;
      G.played = [];
      G.combosDone = [];
      G.lastCombos = [];
      R.drawTo(G, HAND);
      G.occhiate = OCCHIATE;
      R.rollGaze(G);
      // segno Fiducia: quando l'occhio blocca una carta, recuperi Lucidita'
      G.trust = 0;
      if (G.mark === 'fiducia' && G.gaze && G.luc < LUC_MAX) { G.luc = Math.min(LUC_MAX, G.luc + 1); G.trust = 1; }
    },

    // L'occhio fissa una carta a caso della mano
    // (l'Ombra sul muro in mano protegge le carte accanto a lei)
    rollGaze(G, notUid) {
      const pool = G.hand.filter((c) => c.uid !== notUid);
      const safe = pool.filter((c) => !R.shielded(G, c));
      const from = safe.length ? safe : pool;
      G.gaze = from.length ? pick(from).uid : null;
    },
    shielded(G, card) {
      const i = G.hand.indexOf(card);
      if (i < 0) return false;
      return [G.hand[i - 1], G.hand[i + 1]].some((n) => n && def(n).aura && def(n).aura.shield);
    },

    drawTo(G, n) {
      while (G.hand.length < n) {
        if (!G.drawPile.length) {
          if (!G.discard.length) break;
          G.drawPile = shuffle(G.discard);
          G.discard = [];
        }
        G.hand.push(G.drawPile.pop());
      }
    },

    canPlay(G, idx) {
      const c = G.hand[idx];
      return !!c && G.mode === 'play' && G.occhiate > 0 && c.uid !== G.gaze;
    },

    // Il legame che farebbe scattare questa carta, se giocata adesso (l'altra carta e' gia' stata giocata)
    combosOf(G, card) {
      const k = def(card).bond;
      if (!k || G.combosDone.includes(k)) return [];
      const other = COMBOS[k].cards.find((id) => id !== card.id) || card.id;
      return G.played.some((c) => c.id === other && c !== card) ? [k] : [];
    },
    // Le carte in mano che fanno da partner a questa (per i fili tra le carte)
    partnersOf(G, card) {
      const k = def(card).bond;
      if (!k || G.combosDone.includes(k)) return [];
      const other = COMBOS[k].cards.find((id) => id !== card.id) || card.id;
      return G.hand.filter((c) => c !== card && c.id === other);
    },
    // Quanto le aure delle altre carte in mano cambiano questa carta
    auraOn(G, card) {
      const fam = def(card).fam;
      const out = { t: 0, r: 0, from: [] };
      for (const h of G.hand) {
        if (h === card) continue;
        const a = def(h).aura;
        if (a && a.fam === fam) { out.t += a.t || 0; out.r += a.r || 0; out.from.push(h); }
      }
      return out;
    },
    // La carta che Specchio ed Eco copierebbero
    copyOf(G, card) {
      const d = def(card);
      if (d.special === 'specchio') return G.hand.find((c) => c.uid === G.gaze && c !== card) || null;
      if (d.special === 'eco') {
        let best = null;
        for (const c of G.played) if (def(c).special !== 'eco' && (!best || (def(c).t || 0) > (def(best).t || 0))) best = c;
        return best;
      }
      return null;
    },

    // Cosa succederebbe giocando questa carta (non cambia niente)
    resolve(G, card) {
      const d = def(card);
      const e = { t: G.emo.t, r: G.emo.r, p: G.emo.p, luc: G.luc };
      const copy = R.copyOf(G, card);
      const base = copy ? def(copy) : d;
      let dt = base.t || 0;
      let dr = base.r || 0;
      const dp = base.p || 0;
      const dl = base.luc || 0;
      if (d.keep) dt += Math.min(3, card.grow || 0);
      if (copy && d.bonus) dt += d.bonus;
      const au = R.auraOn(G, card);
      dt += au.t;
      dr += au.r;
      if (G.mark === 'crepa' && d.fam === 'ferite') dt += 1;
      if (G.mark === 'calma' && dr > 0) dr -= 1;
      e.t += dt;
      e.r += dr;
      e.p += dp;
      e.luc += dl;
      if (base.special === 'bugia') { e.p += e.r; e.r = 0; }
      if (d.special === 'silenzio') e.r = Math.max(0, e.r - 3);
      const combos = R.combosOf(G, card);
      for (const k of combos) {
        const cb = COMBOS[k];
        e.t += cb.t || 0;
        e.r += cb.r || 0;
        e.p += cb.p || 0;
        if (cb.rZero) e.r = 0;
        if (cb.pZero) e.p = 0;
        if (cb.fill === 'p') e.p = Math.max(e.p, FEAR_MAX);
      }
      e.r = Math.max(0, e.r);
      e.p = Math.max(0, e.p);
      e.luc = clamp(e.luc, 0, LUC_MAX);
      e.combos = combos;
      e.copy = copy;
      e.aura = au.from;
      e.mark = d.special === 'silenzio' ? null : (d.mark || (copy && def(copy).mark) || G.mark);
      e.win = e.t >= G.target;
      e.explode = !e.win && e.r >= RAGE_MAX;
      e.hide = !e.win && e.p >= FEAR_MAX && !(TUNE.hideOnce && G.hidOnce) && !G.hidden;
      return e;
    },

    playCard(G, idx) {
      if (!R.canPlay(G, idx)) return null;
      const card = G.hand[idx];
      const d = def(card);
      const e = R.resolve(G, card);
      G.hand.splice(idx, 1);
      G.played.push(card);
      G.occhiate--;
      G.stats.cards++;
      card.grow = 0;
      const before = { t: G.emo.t, r: G.emo.r, p: G.emo.p, luc: G.luc };
      G.emo.t = Math.min(e.t, G.target);
      G.emo.r = Math.min(e.r, RAGE_MAX);
      G.emo.p = Math.min(e.p, FEAR_MAX);
      G.luc = e.luc;
      const oldMark = G.mark;
      G.mark = e.mark;
      G.combosDone.push(...e.combos);
      G.lastCombos = e.combos;
      G.stats.combos += e.combos.length;
      // Ritrovarsi: la foto torna in cima al mazzo
      for (const k of e.combos) {
        const back = COMBOS[k].back;
        if (!back) continue;
        const c = G.played.find((x) => x.id === back);
        if (c) { G.played = G.played.filter((x) => x !== c); G.drawPile.push(c); }
      }
      const cd = e.copy ? def(e.copy) : d;
      if (d.draw || (e.copy && cd.draw)) R.drawTo(G, G.hand.length + (d.draw || cd.draw));
      if (d.special === 'gaze' || (e.copy && cd.special === 'gaze')) R.rollGaze(G, G.gaze);
      R.fx('play', card, { before, after: e, combos: e.combos, mark: G.mark !== oldMark ? G.mark || 'none' : null });
      if (e.win) { R.win(G); return e; }
      if (e.explode) R.explode(G);
      if (e.hide) R.hide(G);
      if (G.mode === 'play' && G.luc <= 0) R.lose(G);
      return e;
    },

    // Rabbia piena: esplode, ti colpisce forte e si sfoga
    explode(G) {
      G.luc = Math.max(0, G.luc - EXPLODE_DMG);
      G.emo.r = 0;
      G.stats.explosions++;
      G.stats.damage += EXPLODE_DMG;
      R.fx('explode', EXPLODE_DMG);
    },
    // Paura piena: si nasconde, questo turno non attacca
    hide(G) {
      G.hidden = true;
      G.hidOnce = true;
      G.emo.p = 0;
      G.stats.hides++;
      R.fx('hide');
    },

    // L'attacco che arrivera' a fine turno
    attackOf(G) {
      if (G.hidden) return { id: 'nascosto', dmg: 0 };
      // la Pacca sulla spalla in mano attutisce il colpo
      // (ma non sotto un colpo: lo sguardo pesa sempre un po')
      const soft = (G.hand || []).some((c) => def(c).aura && def(c).aura.attack) ? 1 : 0;
      // dopo qualche turno perde la pazienza: ogni turno in piu' fa piu' male
      const late = Math.max(0, (G.turno || 1) - TUNE.impatient + 1);
      const raw = TUNE.base + Math.floor(G.emo.r / TUNE.atkDiv) + late;
      const dmg = Math.max(Math.min(1, raw), raw - soft);
      return { id: dmg <= 1 ? 'osserva' : dmg === 2 ? 'fissa' : 'fulmina', dmg, late };
    },

    endTurn(G) {
      if (G.mode !== 'play') return;
      const a = R.attackOf(G);
      G.luc = Math.max(0, G.luc - a.dmg);
      G.stats.damage += a.dmg;
      G.stats.turns++;
      R.fx('attack', a);
      // la Lettera mai spedita resta in mano e cresce
      const kept = G.hand.filter((c) => def(c).keep);
      for (const c of kept) c.grow = (c.grow || 0) + 1;
      G.discard.push(...G.played, ...G.hand.filter((c) => !def(c).keep));
      G.hand = kept;
      G.played = [];
      if (G.luc <= 0) { R.lose(G); return; }
      R.startTurn(G);
      R.fx('newTurn');
    },

    lose(G) {
      G.mode = 'lost';
      R.fx('lost');
    },

    win(G) {
      G.mode = 'won';
      G.discard.push(...G.played, ...G.hand);
      G.played = [];
      G.hand = [];
      G.reward = 4 + Math.floor(G.seduta / 2) + (G.turno <= 2 ? 2 : 0);
      G.lacrime += G.reward;
      G.healed = Math.min(TUNE.winHeal, LUC_MAX - G.luc);
      G.luc += G.healed;
      R.fx('crollo');
    },

    afterWin(G) {
      if (G.seduta + 1 >= FEATURES.shop) { G.mode = 'shop'; R.openShop(G); } else R.startSeduta(G, G.seduta + 1);
    },

    /* ---- L'Ottico ---- */
    makeShop(G) {
      const pool = Object.keys(CARDS).filter((id) => !(CARDS[id].starter && CARDS[id].price <= 2));
      const items = shuffle(pool.slice()).slice(0, 4).map((id) => ({ type: 'card', card: mk(id), price: CARDS[id].price }));
      items.push({ type: 'rest', price: 5 });
      G.shop = items;
    },
    openShop(G) {
      R.makeShop(G);
      G.removedThisShop = false;
      G.rerollCost = 2;
      G.shopLog = [];
    },
    rerollShop(G) {
      if (G.mode !== 'shop' || G.lacrime < G.rerollCost) return false;
      G.lacrime -= G.rerollCost;
      G.rerollCost++;
      R.logShop(G, 'nuova_offerta');
      R.makeShop(G);
      return true;
    },
    buy(G, idx) {
      const it = G.shop && G.shop[idx];
      if (!it || it.sold || G.lacrime < it.price) return false;
      if (it.type === 'rest' && G.luc >= LUC_MAX) return false;
      G.lacrime -= it.price;
      it.sold = true;
      if (it.type === 'card') G.deck.push(it.card);
      else G.luc = Math.min(LUC_MAX, G.luc + 3);
      R.logShop(G, it.type === 'rest' ? 'riposo' : 'carta:' + it.card.id);
      return true;
    },
    removeCost() { return 3; },
    removeCard(G, cardUid) {
      const c = G.deck.find((k) => k.uid === cardUid);
      if (!c || G.removedThisShop || G.deck.length <= 6) return false;
      const cost = R.removeCost(c);
      if (G.lacrime < cost) return false;
      G.lacrime -= cost;
      G.deck = G.deck.filter((k) => k !== c);
      G.removedThisShop = true;
      R.logShop(G, 'dimenticata:' + c.id);
      return true;
    },
    logShop(G, what) { (G.shopLog = G.shopLog || []).push(what); },
    leaveShop(G) {
      G.shop = null;
      R.startSeduta(G, G.seduta + 1);
    },

    // Compatibilita' con parti dell'interfaccia della versione precedente
    hidden() { return false; },
    tier() { return 'distratto'; },
    slotPrice() { return null; },
    buySlot() { return false; },
    canSkip() { return false; },
    skipSeduta() { return false; },
    applyGift() {},
    discardCards() { return false; },
    rollIntent() {}
  };

  /* ========================================================================
     GIOCATORE AUTOMATICO (per bilanciare: node -e "console.log(require('./sguardo-regole.js').simulate())")
     ======================================================================== */
  function botValue(G, card) {
    const e = R.resolve(G, card);
    if (e.win) return 1000;
    let s = (e.t - G.emo.t) * 1.2;
    s += (e.luc - G.luc) * 1.5;
    if (e.explode) s -= 5;
    else s -= Math.max(0, Math.floor(e.r / 2) - Math.floor(G.emo.r / 2)) * 1.4;
    if (G.emo.r > e.r) s += 0.3 * (G.emo.r - e.r);
    if (e.hide) s += 1 + Math.floor(G.emo.r / 2);
    else s += (e.p - G.emo.p) * 0.3;
    // prepara un legame: gioca prima una delle due carte se l'altra e' giocabile
    if (G.occhiate >= 2 && R.partnersOf(G, card).some((c) => c.uid !== G.gaze)) s += 2;
    // tiene in mano le carte con un'aura utile e la lettera che cresce
    if (def(card).keep && (card.grow || 0) < 2) s -= 2;
    if (def(card).aura && G.hand.some((c) => c !== card && def(c).fam === def(card).aura.fam)) s -= 1;
    return s;
  }
  function botTurn(G) {
    let guard = 0;
    while (G.mode === 'play' && G.occhiate > 0 && guard++ < 20) {
      let best = -1;
      let bs = -Infinity;
      for (let i = 0; i < G.hand.length; i++) {
        if (!R.canPlay(G, i)) continue;
        const s = botValue(G, G.hand[i]);
        if (s > bs) { bs = s; best = i; }
      }
      if (best < 0 || bs < -1) break;
      R.playCard(G, best);
    }
    if (G.mode === 'play') R.endTurn(G);
  }
  const BOT_WANT = ['verita', 'album', 'lettera', 'carezza', 'urlo', 'promessa', 'insulto', 'ninna', 'respiro', 'diario', 'specchio', 'eco', 'silenzio', 'infanzia', 'bugia', 'sussurro', 'distrazione'];
  function botShop(G) {
    if (G.luc <= 5) { const r = G.shop.findIndex((it) => it.type === 'rest'); if (r >= 0) R.buy(G, r); }
    const order = G.shop.map((_, i) => i).filter((i) => G.shop[i].type === 'card')
      .sort((a, b) => BOT_WANT.indexOf(G.shop[a].card.id) - BOT_WANT.indexOf(G.shop[b].card.id));
    for (const i of order) if (BOT_WANT.indexOf(G.shop[i].card.id) >= 0 && BOT_WANT.indexOf(G.shop[i].card.id) < 6) R.buy(G, i);
    const weak = G.deck.find((c) => c.id === 'ombra') || G.deck.find((c) => c.id === 'foto');
    if (weak) R.removeCard(G, weak.uid);
  }
  function simulate(runs = 300, maxSed = 40) {
    const reached = [];
    const st = { explosions: 0, hides: 0, combos: 0, turns: 0 };
    const saved = R.fxHandler;
    R.fxHandler = null;
    for (let k = 0; k < runs; k++) {
      const G = R.newRun();
      let guard = 0;
      while (G.mode !== 'lost' && G.seduta < maxSed && guard++ < 5000) {
        if (G.mode === 'play') botTurn(G);
        else if (G.mode === 'won') { R.afterWin(G); if (G.mode === 'shop') { botShop(G); R.leaveShop(G); } }
      }
      reached.push(G.seduta);
      st.explosions += G.stats.explosions;
      st.hides += G.stats.hides;
      st.combos += G.stats.combos;
      st.turns += G.stats.turns;
    }
    R.fxHandler = saved;
    reached.sort((a, b) => a - b);
    const q = (f) => reached[Math.floor(f * (reached.length - 1))];
    const per = (x) => +(x / runs).toFixed(2);
    return { min: reached[0], q25: q(0.25), median: q(0.5), q75: q(0.75), max: reached[reached.length - 1],
      explosionsPerRun: per(st.explosions), hidesPerRun: per(st.hides), combosPerRun: per(st.combos), turnsPerRun: per(st.turns) };
  }

  const API = {
    R, CARDS, FAM, FAM_KEYS, EMO, COMBOS, COMBO_KEYS, MARKS, ATTACKS, LENSES, LENS_LOCK, EYES, EYE_ORDER, FEATURES,
    HAND, OCCHIATE, LUC_MAX, RAGE_MAX, FEAR_MAX, EXPLODE_DMG, MAX_LEVEL, STARTER, TUNE,
    targetFor, mk, def, pick, shuffle, clamp, simulate, setRandom(f) { rnd = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SguardoRegole = API;
})(typeof window !== 'undefined' ? window : this);
