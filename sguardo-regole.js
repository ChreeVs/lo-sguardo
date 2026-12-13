/* ==========================================================================
   LO SGUARDO — Regole: DUE FILE PER UNA LACRIMA
   Regole pure su G, senza interfaccia (le usa sguardo.js e la simulazione in node).

   - Fai piangere l'occhio: in ogni seduta hai DUE FILE da quattro carte per arrivare alla soglia
     (180, 225, 265, 305). Quattro sedute per vincere; se manchi una soglia la partita finisce.
   - Il mazzo e' sempre lo stesso: 9 carte (blu 3 4 4 5 6, rossi 4 5 6 7), rimescolate a ogni seduta.
   - 6 carte in mano, 3 scoperte "in attesa" (servono solo alla seconda fila).
   - Fila 1: ordini 4 carte della mano e chiudi lo sguardo. Fila 2: le 2 rimaste + le 3 in attesa, ne usi 4.
   - Punti di una fila = SOMMA delle carte x MOLTIPLICATORE. Il moltiplicatore parte da x1 e cresce con
     gli incastri fra carte vicine: PASSO +1 (stesso colore, differenza 1), COPPIA +2 (stesso numero).
   - Dopo ogni lacrima l'Ottico offre tre jolly (uno per famiglia): ne scegli uno, resta attivo accanto
     all'occhio (massimo 3, tutti diversi). I jolly non occupano posti nella fila.
   - All'inizio l'Ottico conosce solo 6 jolly; gli altri si sbloccano con piccole imprese (QUESTS).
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
  const HAND = 6; // carte in mano
  const WAIT = 3; // carte in attesa (scoperte, solo per la seconda fila)
  const ROW_MAX = 4; // posti nella fila
  const FILE = 2; // file per seduta
  const SEDUTE = 4; // sedute per vincere
  const JOLLY_MAX = 3; // jolly attivi al massimo
  const THRESHOLDS = [180, 225, 265, 305]; // dal risolutore: seduta 1 sempre vincibile, poi il 3% piu' difficile con i jolly
  const TUNE = {
    solvable: true, // distribuisci solo mani che si possono vincere
    tries: 60 // quante volte rimescolare per trovarne una
  };
  // compatibilita' con le parti vecchie dell'interfaccia
  const OCCHIATE = ROW_MAX, EMO_SLOTS = 0, EMO_MAX = 99, LUC_MAX = 0, RAGE_MAX = 0, FEAR_MAX = 0, EXPLODE_DMG = 0, MAX_LEVEL = 1, HAND_CAP = HAND + WAIT;

  function targetFor(n) { return THRESHOLDS[clamp(n, 1, SEDUTE) - 1]; }

  const EMO = { t: { name: 'Sguardo', sym: '~', k: 't' } };

  const FAM = {
    blu: { name: 'Blu', one: 'Blu', sym: 'o', k: 'c', desc: 'Numeri da 2 a 6.', rule: '' },
    rosso: { name: 'Rossi', one: 'Rosso', sym: 'x', k: 'r', desc: 'Numeri da 4 a 8.', rule: '' },
    jolly: { name: 'Jolly', one: 'Jolly', sym: '*', k: 'a', desc: 'Restano attivi accanto all\'occhio e si attivano da soli.', rule: '' }
  };
  const FAM_KEYS = ['blu', 'rosso', 'jolly'];
  const COLORS = ['blu', 'rosso'];

  // Le tre famiglie di jolly
  const KINDS = {
    somma: { name: 'Somma', sym: '+', desc: 'Aggiungono punti alla somma delle carte.' },
    molt: { name: 'Moltiplicatore', sym: 'x', desc: 'Aggiungono bonus al moltiplicatore.' },
    incastri: { name: 'Incastri e carte', sym: '~', desc: 'Nuovi incastri, o cambiano le carte.' }
  };
  const KIND_KEYS = ['somma', 'molt', 'incastri'];

  // Le 21 emozioni, riscritte per le due file
  const JOLLY = {
    // SOMMA
    foto: { kind: 'somma', name: 'Vecchia foto', hint: '+ il primo numero', desc: 'Aggiungi di nuovo il primo numero della fila.' },
    album: { kind: 'somma', name: 'Album di famiglia', hint: '+2 per ogni blu', desc: 'Aggiungi 2 per ogni carta blu.' },
    verita: { kind: 'somma', name: 'Verita\' scomoda', hint: '+3 per ogni rosso', desc: 'Aggiungi 3 per ogni carta rossa.' },
    frecciata: { kind: 'somma', name: 'Frecciata', hint: '+16 se primo = ultimo', desc: 'Aggiungi 16 se il primo e l\'ultimo numero sono uguali.' },
    carezza: { kind: 'somma', name: 'Carezza', hint: '+9 blu fra due rossi', desc: 'Aggiungi 9 per ogni blu con un rosso subito prima e uno subito dopo.' },
    infanzia: { kind: 'somma', name: 'Ricordo d\'infanzia', hint: '+5 per ogni 2 o 3', desc: 'Aggiungi 5 per ogni 2 o 3.' },
    diario: { kind: 'somma', name: 'Diario segreto', hint: 'fila 1: + le 2 che tieni', desc: 'Solo nella prima fila: somma anche le due carte che tieni.' },
    // MOLTIPLICATORE
    eco: { kind: 'molt', name: 'Eco', hint: 'ripete l\'ultimo spazio', desc: 'Ripete il bonus dell\'ultimo spazio, fra la terza e la quarta carta.' },
    insulto: { kind: 'molt', name: 'Insulto', hint: '+2 se prima e ultima rosse', desc: '+2 se la prima e l\'ultima carta sono rosse.' },
    urlo: { kind: 'molt', name: 'Urlo', hint: '+2 con 3 rossi', desc: '+2 se ci sono almeno tre rossi.' },
    ninna: { kind: 'molt', name: 'Ninna nanna', hint: '+2 con 3 blu', desc: '+2 se ci sono almeno tre blu.' },
    silenzio: { kind: 'molt', name: 'Silenzio', hint: '+2 se 3 incastri', desc: '+2 se tutti e tre gli spazi danno un bonus.' },
    respiro: { kind: 'molt', name: 'Respiro profondo', hint: '+2 nella fila 2', desc: '+2 nella seconda fila.' },
    promessa: { kind: 'molt', name: 'Promessa', hint: '+4 se le file iniziano uguali', desc: '+4 nella seconda fila se le due file iniziano con lo stesso numero.' },
    // INCASTRI E CARTE
    pacca: { kind: 'incastri', name: 'Pacca sulla spalla', hint: '+2 se uno spazio vale 0', desc: '+2, una sola volta per fila, se almeno uno spazio vale 0.' },
    bugia: { kind: 'incastri', name: 'Bugia', hint: 'passo fra colori diversi: +2', desc: 'Due numeri consecutivi di colori diversi danno +2 nello spazio.' },
    lettera: { kind: 'incastri', name: 'Lettera mai spedita', hint: '+1 per ogni 5', desc: '+1 per ogni 5 giocato.' },
    specchio: { kind: 'incastri', name: 'Specchio', hint: '+1 per ogni Coppia', desc: '+1 per ogni Coppia.' },
    sussurro: { kind: 'incastri', name: 'Sussurro', hint: '+3 se prima e ultima si incastrano', desc: '+3 se la prima e l\'ultima carta, accostate, formerebbero un incastro.' },
    ombra: { kind: 'incastri', name: 'Ombra sul muro', hint: 'un 9 rosso al posto del 3 blu', desc: 'Il 9 rosso sostituisce il 3 blu. Quando lo giochi, somma 9 in piu\'.' },
    distrazione: { kind: 'incastri', name: 'Distrazione', hint: 'stesso colore a distanza 2: +2', desc: 'Due numeri dello stesso colore distanti di 2 danno +2 nello spazio.' }
  };
  const JOLLY_KEYS = Object.keys(JOLLY);
  // I jolly si sbloccano giocando: 6 subito (due per famiglia), gli altri con piccole imprese che restano tra le partite.
  // test(sc, G, ev): sc = i punti di una fila appena chiusa (o null), ev = 'row' | 'win' | 'lost'
  const START_JOLLY = ['foto', 'album', 'insulto', 'respiro', 'pacca', 'lettera'];
  const all = (sc, f) => sc && sc.ids.length === ROW_MAX && sc.cols.every(f);
  const QUESTS = {
    verita: { text: 'Metti 3 rossi nella stessa fila.', test: (sc) => sc && sc.cols.filter((c) => c === 'rosso').length >= 3 },
    ninna: { text: 'Fai una fila tutta blu.', test: (sc) => all(sc, (c) => c === 'blu') },
    urlo: { text: 'Fai una fila tutta rossa.', test: (sc) => all(sc, (c) => c === 'rosso') },
    specchio: { text: 'Fai 2 coppie nella stessa fila.', test: (sc) => sc && sc.spaces.filter((x) => x && x.k === 'coppia').length >= 2 },
    silenzio: { text: 'Fai un incastro in tutti gli spazi di una fila.', test: (sc) => sc && sc.ids.length === ROW_MAX && sc.spaces.every(Boolean) },
    frecciata: { text: 'Inizia e finisci una fila con lo stesso numero.', test: (sc) => sc && sc.ids.length === ROW_MAX && sc.nums[0] === sc.nums[ROW_MAX - 1] },
    carezza: { text: 'Metti un blu fra due rossi.', test: (sc) => sc && sc.cols.some((c, i) => c === 'blu' && sc.cols[i - 1] === 'rosso' && sc.cols[i + 1] === 'rosso') },
    bugia: { text: 'Metti accanto due numeri consecutivi di colori diversi.', test: (sc) => sc && sc.ids.some((id, i) => i > 0 && colOf(id) !== colOf(sc.ids[i - 1]) && Math.abs(numOf(id) - numOf(sc.ids[i - 1])) === 1) },
    eco: { text: 'Chiudi una fila con una coppia in fondo.', test: (sc) => sc && sc.ids.length === ROW_MAX && sc.spaces[ROW_MAX - 2] && sc.spaces[ROW_MAX - 2].k === 'coppia' },
    sussurro: { text: 'Fai una fila che vale almeno 100.', test: (sc) => sc && sc.total >= 100 },
    infanzia: { text: 'Fai una fila con il moltiplicatore almeno x5.', test: (sc) => sc && sc.mult >= 5 },
    diario: { text: 'Vinci la seconda seduta.', test: (sc, G, ev) => ev === 'win' && G.seduta >= 2 },
    promessa: { text: 'Vinci la terza seduta.', test: (sc, G, ev) => ev === 'win' && G.seduta >= 3 },
    distrazione: { text: 'Vinci la partita.', test: (sc, G, ev) => ev === 'win' && G.seduta >= SEDUTE },
    ombra: { text: 'Fatti vedere dall\'occhio: perdi una partita.', test: (sc, G, ev) => ev === 'lost' }
  };
  const CARDS = {};
  for (const [id, j] of Object.entries(JOLLY)) CARDS[id] = Object.assign({ fam: 'jolly', emo: true }, j);
  const NUM_NAMES = ['', '', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove'];
  const NUM_FAM = { c: 'blu', r: 'rosso' };
  for (const [k, fam] of Object.entries(NUM_FAM)) {
    for (let n = 2; n <= 9; n++) CARDS[k + n] = { num: n, fam, name: NUM_NAMES[n], hint: '', desc: `Vale ${n}.` };
  }

  const STARTER = ['c3', 'c4', 'c4', 'c5', 'c6', 'r4', 'r5', 'r6', 'r7'];
  // (blu 3 4 4 5 6, rossi 4 5 6 7)

  // Gli incastri
  const LINKS = {
    passo: { name: 'Passo', v: 1, desc: 'Stesso colore, differenza di 1.' },
    coppia: { name: 'Coppia', v: 2, desc: 'Stesso numero, anche di colori diversi.' },
    bugia: { name: 'Bugia', v: 2, desc: 'Differenza di 1 fra colori diversi.' },
    distrazione: { name: 'Distrazione', v: 2, desc: 'Stesso colore, differenza di 2.' }
  };

  // compatibilita'
  const COMBOS = {}, COMBO_KEYS = [], MARKS = {}, LENSES = {}, LENS_LOCK = {}, UNLOCKS = [], START_FAMS = [];
  const ATTACKS = { osserva: { name: 'Ti osserva', desc: '' } };
  const EYES = { occhio: { name: 'L\'Occhio', iris: null, desc: 'Ti legge dentro.' } };
  const EYE_ORDER = Object.keys(EYES);
  const FEATURES = { shop: 2 };

  /* ========================================================================
     PUNTI
     ======================================================================== */
  let uid = 1;
  const mk = (id) => ({ uid: uid++, id });
  const def = (card) => CARDS[card.id];
  const isNum = (card) => !!def(card).num;
  const isEmo = (card) => !!def(card).emo;
  const colOf = (id) => NUM_FAM[id[0]];
  const numOf = (id) => +id.slice(1);

  // l'incastro fra due carte vicine (con i jolly attivi): { k, v } oppure null
  function linkOf(a, b, J) {
    const na = numOf(a), nb = numOf(b), same = colOf(a) === colOf(b), d = Math.abs(na - nb);
    if (na === nb) return { k: 'coppia', v: 2 };
    if (same && d === 1) return { k: 'passo', v: 1 };
    if (!same && d === 1 && J.bugia) return { k: 'bugia', v: 2 };
    if (same && d === 2 && J.distrazione) return { k: 'distrazione', v: 2 };
    return null;
  }

  const jset = (G) => { const J = {}; for (const id of (G.jolly || [])) J[id] = true; return J; };

  /* I punti di una fila (anche incompleta, per l'anteprima).
     ids: gli id delle carte in ordine. ctx: { fila, kept (ids tenuti, per il Diario), first1 (primo numero della fila 1) }
     Ordine: sostituzioni e spazi (con Bugia e Distrazione), poi i bonus dei jolly, poi SOMMA x MOLTIPLICATORE. */
  function scoreIds(ids, J, ctx) {
    ctx = ctx || {};
    const n = ids.length;
    const nums = ids.map(numOf);
    const cols = ids.map(colOf);
    const spaces = [];
    for (let i = 0; i + 1 < n; i++) spaces.push(linkOf(ids[i], ids[i + 1], J));
    const base = nums.reduce((a, b) => a + b, 0);
    const adds = []; // { id, v } bonus alla somma
    const mults = []; // { id, v } bonus al moltiplicatore
    const blu = cols.filter((c) => c === 'blu').length, rossi = n - blu;
    if (n) {
      if (J.ombra) { const k = nums.filter((v, i) => v === 9 && cols[i] === 'rosso').length; if (k) adds.push({ id: 'ombra', v: 9 * k }); }
      if (J.foto) adds.push({ id: 'foto', v: nums[0] });
      if (J.album && blu) adds.push({ id: 'album', v: 2 * blu });
      if (J.verita && rossi) adds.push({ id: 'verita', v: 3 * rossi });
      if (J.frecciata && n === ROW_MAX && nums[0] === nums[n - 1]) adds.push({ id: 'frecciata', v: 16 });
      if (J.carezza) {
        let k = 0;
        for (let i = 1; i + 1 < n; i++) if (cols[i] === 'blu' && cols[i - 1] === 'rosso' && cols[i + 1] === 'rosso') k++;
        if (k) adds.push({ id: 'carezza', v: 9 * k });
      }
      if (J.infanzia) { const k = nums.filter((v) => v === 2 || v === 3).length; if (k) adds.push({ id: 'infanzia', v: 5 * k }); }
      if (J.diario && ctx.fila === 1 && ctx.kept && ctx.kept.length) adds.push({ id: 'diario', v: ctx.kept.reduce((a, id) => a + numOf(id), 0) });
      // moltiplicatore
      if (J.eco && n === ROW_MAX && spaces[n - 2]) mults.push({ id: 'eco', v: spaces[n - 2].v });
      if (J.insulto && n >= 2 && cols[0] === 'rosso' && cols[n - 1] === 'rosso') mults.push({ id: 'insulto', v: 2 });
      if (J.urlo && rossi >= 3) mults.push({ id: 'urlo', v: 2 });
      if (J.ninna && blu >= 3) mults.push({ id: 'ninna', v: 2 });
      if (J.silenzio && n === ROW_MAX && spaces.every(Boolean)) mults.push({ id: 'silenzio', v: 2 });
      if (J.respiro && ctx.fila === 2) mults.push({ id: 'respiro', v: 2 });
      if (J.promessa && ctx.fila === 2 && ctx.first1 != null && nums[0] === ctx.first1) mults.push({ id: 'promessa', v: 4 });
      if (J.pacca && spaces.some((s) => !s)) mults.push({ id: 'pacca', v: 2 });
      if (J.lettera) { const k = nums.filter((v) => v === 5).length; if (k) mults.push({ id: 'lettera', v: k }); }
      if (J.specchio) { const k = spaces.filter((s) => s && s.k === 'coppia').length; if (k) mults.push({ id: 'specchio', v: k }); }
      if (J.sussurro && n >= 3 && linkOf(ids[0], ids[n - 1], J)) mults.push({ id: 'sussurro', v: 3 });
    }
    const add = adds.reduce((a, b) => a + b.v, 0);
    const links = spaces.reduce((a, s) => a + (s ? s.v : 0), 0);
    const mult = 1 + links + mults.reduce((a, b) => a + b.v, 0);
    const sum = base + add;
    return { ids, nums, cols, spaces, base, adds, add, sum, links, mults, mult, total: n ? sum * mult : 0 };
  }

  // contesto della fila che si sta formando
  function ctxOf(G, row) {
    row = row || G.row;
    const kept = G.fila === 1 && row.length === ROW_MAX ? G.hand.filter((c) => !row.includes(c)).map((c) => c.id) : null;
    return { fila: G.fila, kept, first1: G.first1 };
  }
  function score(G, row) {
    row = row || G.row;
    const sc = scoreIds(row.map((c) => c.id), jset(G), ctxOf(G, row));
    sc.list = row.map((c, i) => ({ uid: c.uid, id: c.id, num: sc.nums[i], color: sc.cols[i], numeric: true, pts: sc.nums[i], val: sc.nums[i], mult: 1, tags: [] }));
    sc.bonds = [];
    return sc;
  }

  /* ========================================================================
     IL RISOLUTORE: il massimo che si puo' fare con una mano (due file pianificate insieme)
     ======================================================================== */
  function perms(arr, k, out = [], cur = [], used = 0) {
    if (cur.length === k) { out.push(cur.slice()); return out; }
    for (let i = 0; i < arr.length; i++) {
      if (used & (1 << i)) continue;
      cur.push(arr[i]);
      perms(arr, k, out, cur, used | (1 << i));
      cur.pop();
    }
    return out;
  }
  // best = { total, row1, row2 }. greedy: prima il massimo della fila 1, poi il seguito migliore
  function solve(hand, wait, jolly, opts = {}) {
    const J = {};
    for (const id of jolly || []) J[id] = true;
    let best = { total: -1 };
    let greedy = { r1: -1, total: -1 };
    const n = hand.length;
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const kept = [hand[a], hand[b]];
        const five = hand.filter((_, i) => i !== a && i !== b);
        // fila 1: il migliore per ogni primo numero
        const r1 = {};
        for (const p of perms(five, ROW_MAX)) {
          const s = scoreIds(p, J, { fila: 1, kept }).total;
          const f = numOf(p[0]);
          if (!r1[f] || s > r1[f].s) r1[f] = { s, p };
        }
        // fila 2: il migliore in assoluto e, con la Promessa, per primo numero
        const pool = kept.concat(wait);
        let r2any = { s: -1 };
        const r2by = {};
        for (const p of perms(pool, ROW_MAX)) {
          const f = numOf(p[0]);
          const s0 = scoreIds(p, J, { fila: 2 }).total;
          if (s0 > r2any.s) r2any = { s: s0, p };
          if (J.promessa) {
            const s1 = scoreIds(p, J, { fila: 2, first1: f }).total;
            if (!r2by[f] || s1 > r2by[f].s) r2by[f] = { s: s1, p };
          }
        }
        for (const f of Object.keys(r1)) {
          const two = r2by[f] && r2by[f].s > r2any.s ? r2by[f] : r2any;
          const tot = r1[f].s + two.s;
          if (tot > best.total) best = { total: tot, row1: r1[f].p, row2: two.p, r1: r1[f].s, r2: two.s };
          if (r1[f].s > greedy.r1 || (r1[f].s === greedy.r1 && tot > greedy.total)) greedy = { r1: r1[f].s, total: tot, row1: r1[f].p, row2: two.p };
        }
      }
    }
    if (opts.greedy) best.greedy = greedy;
    return best;
  }

  /* ========================================================================
     REGOLE
     ======================================================================== */
  const R = {
    fxHandler: null,
    fx(kind, ...args) { if (R.fxHandler) R.fxHandler(kind, ...args); },
    setUid(n) { uid = n; },
    has(G, f) { return FEATURES[f] != null && G.seduta >= FEATURES[f]; },
    targetOf(G, n) { return targetFor(n); },
    left(G) { return Math.max(0, G.target - G.emo.t); },
    progress(G) { return G.target ? clamp(G.emo.t / G.target, 0, 1) : 0; },
    rageMax() { return 0; },
    fearMax() { return 0; },
    lucMax() { return 0; },
    cardPool() { return Object.keys(CARDS); },
    score,
    scoreIds,
    linkOf,
    solve,
    jset,
    bondsIn() { return []; },

    newRun(opts = {}) {
      const G = {
        seduta: 0, target: 0, deck: [], hand: [], wait: [], row: [], played: [], discard: [], drawPile: [],
        emo: { t: 0, r: 0, p: 0 }, luc: 0, lacrime: 0, mode: 'play', shop: null, jolly: [],
        stats: { cards: 0, combos: 0, explosions: 0, hides: 0, turns: 0, damage: 0, best: 0, links: 0 },
        level: 1, eye: 'occhio', lenses: [], v: 7, log: [], fams: [], news: null,
        open: (opts.open || START_JOLLY).filter((id) => JOLLY[id]), unlocked: []
      };
      R.startSeduta(G, 1);
      return G;
    },

    // il mazzo di questa seduta (con l'Ombra il 2 blu diventa un 9 rosso)
    deckIds(G) { return STARTER.map((id) => ((G.jolly || []).includes('ombra') && id === 'c3' ? 'r9' : id)); },

    startSeduta(G, n) {
      G.seduta = n;
      G.target = targetFor(n);
      G.emo = { t: 0, r: 0, p: 0 };
      G.turno = 1;
      G.fila = 1;
      G.first1 = null;
      G.rows = [];
      G.row = [];
      G.played = G.row;
      G.mode = 'play';
      G.news = null;
      // distribuisci solo mani con almeno una soluzione
      let hand, wait, best = null;
      for (let k = 0; k < (TUNE.solvable ? TUNE.tries : 1); k++) {
        const ids = shuffle(R.deckIds(G));
        hand = ids.slice(0, HAND);
        wait = ids.slice(HAND, HAND + WAIT);
        if (!TUNE.solvable) break;
        best = solve(hand, wait, G.jolly);
        if (best.total >= G.target) break;
      }
      G.deck = R.deckIds(G).map(mk);
      const take = (id) => { const i = G.deck.findIndex((c) => c.id === id && !c.taken); G.deck[i].taken = true; return G.deck[i]; };
      G.hand = hand.map(take);
      G.wait = wait.map(take);
      for (const c of G.deck) delete c.taken;
      G.best = best ? best.total : null;
      G.discard = [];
      G.drawPile = [];
    },

    /* ---- La fila: si mette, si sposta, si riprende ---- */
    canPlace(G, idx) { return G.mode === 'play' && !!G.hand[idx] && G.row.length < ROW_MAX; },
    canPlay(G, idx) { return R.canPlace(G, idx); },
    place(G, idx, at) {
      if (!R.canPlace(G, idx)) return null;
      const card = G.hand.splice(idx, 1)[0];
      const pos = at == null ? G.row.length : clamp(at, 0, G.row.length);
      G.row.splice(pos, 0, card);
      G.played = G.row;
      G.stats.cards++;
      R.fx('place', card, pos);
      return card;
    },
    playCard(G, idx) { return R.place(G, idx); },
    unplace(G, i, handAt) {
      const card = G.row[i];
      if (G.mode !== 'play' || !card) return false;
      G.row.splice(i, 1);
      G.hand.splice(handAt == null ? G.hand.length : clamp(handAt, 0, G.hand.length), 0, card);
      G.stats.cards--;
      R.fx('unplace', card);
      return true;
    },
    unplay(G, cardUid) { const i = G.row.findIndex((c) => c.uid === cardUid); return i >= 0 && R.unplace(G, i); },
    moveRow(G, from, to) {
      if (G.mode !== 'play' || !G.row[from]) return false;
      to = clamp(to, 0, G.row.length - 1);
      if (to === from) return false;
      G.row.splice(to, 0, G.row.splice(from, 1)[0]);
      return true;
    },
    moveHand(G, from, to) {
      if (!G.hand[from]) return false;
      to = clamp(to, 0, G.hand.length - 1);
      if (to === from) return false;
      G.hand.splice(to, 0, G.hand.splice(from, 1)[0]);
      return true;
    },
    swap(G, handIdx, rowIdx) {
      const h = G.hand[handIdx];
      const r = G.row[rowIdx];
      if (G.mode !== 'play' || !h || !r) return false;
      G.row[rowIdx] = h;
      G.hand[handIdx] = r;
      return true;
    },
    canClose(G) { return G.mode === 'play' && G.row.length === ROW_MAX; },

    // per l'interfaccia: cosa succede chiudendo lo sguardo adesso
    attackOf(G, row) {
      const sc = score(G, row || G.row);
      const now = G.emo.t + sc.total;
      const win = now >= G.target;
      return { id: 'osserva', dmg: 0, boom: false, win, lose: !win && G.fila === FILE, pts: sc.total, rage: 0, rage1: 0, safe: false, luc: 0, sc };
    },
    resolve(G) { return R.attackOf(G); },

    logTurn(G, sc, ev) {
      if (!G.log) G.log = [];
      G.log.push({ s: G.seduta, n: G.fila, ids: G.row.map((c) => c.id), pts: sc.total, sum: sc.sum, mult: sc.mult, ev: ev || null });
      if (G.log.length > 40) G.log.splice(0, G.log.length - 40);
    },

    /* Chiudi lo sguardo: la fila fa punti.
       Fila 1: tieni le due carte rimaste e prendi le cinque in attesa.
       Fila 2: se hai raggiunto la soglia l'occhio piange, se no hai perso. */
    endTurn(G) {
      if (!R.canClose(G)) return;
      const sc = score(G, G.row);
      G.lastScore = sc;
      G.emo.t += sc.total;
      G.stats.best = Math.max(G.stats.best || 0, sc.total);
      G.stats.links += sc.spaces.filter(Boolean).length;
      G.stats.turns++;
      G.rows.push(G.row.map((c) => c.id));
      R.fx('fire', sc);
      const win = G.emo.t >= G.target;
      R.logTurn(G, sc, win ? 'win' : G.fila === FILE ? 'lost' : null);
      R.checkQuests(G, sc, 'row');
      if (win) R.checkQuests(G, null, 'win');
      else if (G.fila >= FILE) R.checkQuests(G, null, 'lost');
      if (win) { R.win(G, sc); return; }
      if (G.fila >= FILE) { R.lose(G); return; }
      // seconda fila
      G.first1 = numOf(G.row[0].id);
      G.discard.push(...G.row);
      G.kept = G.hand.map((c) => c.id);
      G.hand = G.hand.concat(G.wait);
      G.wait = [];
      G.row = [];
      G.played = G.row;
      G.fila = 2;
      G.turno = 2;
      R.fx('newTurn');
    },

    lose(G) {
      G.mode = 'lost';
      R.fx('lost');
    },

    win(G, sc) {
      G.mode = 'won';
      G.discard.push(...G.row, ...G.hand, ...G.wait);
      G.row = [];
      G.played = G.row;
      G.hand = [];
      G.wait = [];
      G.reward = 0;
      G.healed = 0;
      if (G.seduta >= SEDUTE) G.victory = true;
      R.fx('crollo');
    },

    // dopo la lacrima: l'Ottico (o la vittoria finale)
    afterWin(G) {
      if (G.seduta >= SEDUTE) { G.mode = 'victory'; R.fx('victory'); return; }
      if (G.jolly.length >= JOLLY_MAX) { R.startSeduta(G, G.seduta + 1); return; }
      R.openShop(G);
      if (!G.shop.length) { R.startSeduta(G, G.seduta + 1); return; }
      G.mode = 'shop';
    },

    /* ---- L'Ottico: tre jolly, uno per famiglia. Ne scegli uno ---- */
    makeShop(G) {
      const items = [];
      for (const k of KIND_KEYS) {
        const open = (G.open || JOLLY_KEYS).filter((id) => JOLLY[id].kind === k && !G.jolly.includes(id));
        if (open.length) items.push({ type: 'card', card: mk(pick(open)), price: 0 });
      }
      G.shop = items;
    },
    openShop(G) { R.makeShop(G); G.shopLog = []; },
    rerollShop() { return false; },
    // scegli un jolly: resta attivo e si torna dall'occhio
    buy(G, idx) {
      const it = G.shop && G.shop[idx];
      if (!it || it.sold || G.jolly.length >= JOLLY_MAX || G.jolly.includes(it.card.id)) return false;
      it.sold = true;
      G.jolly.push(it.card.id);
      R.logShop(G, 'jolly:' + it.card.id);
      return true;
    },
    removeCost() { return 0; },
    removeCard() { return false; },
    logShop(G, what) { (G.shopLog = G.shopLog || []).push(what); },
    leaveShop(G) {
      G.shop = null;
      R.startSeduta(G, G.seduta + 1);
    },

    // le imprese: sblocca i jolly nuovi (G.open li fa comparire dall'Ottico; G.unlocked li annuncia)
    checkQuests(G, sc, ev) {
      const got = [];
      for (const [id, q] of Object.entries(QUESTS)) {
        if (G.open.includes(id)) continue;
        if (q.test(sc, G, ev)) { G.open.push(id); G.unlocked.push(id); got.push(id); }
      }
      if (got.length) R.fx('unlock', got);
      return got;
    },
    // compatibilita' con parti dell'interfaccia della versione precedente
    jollyOpen(G) { return G ? G.open.slice() : JOLLY_KEYS.slice(); },
    unlockFor() { return null; },
    startTurn() {},
    drawTo() {},
    drawN() {},
    combosOf() { return []; },
    partnersOf() { return []; },
    canHide() { return false; },
    hidden() { return false; },
    tier() { return 'distratto'; },
    slotPrice() { return null; },
    buySlot() { return false; },
    canSkip() { return false; },
    skipSeduta() { return false; },
    applyGift() {},
    discardCards() { return false; },
    rollIntent() {},
    rollGaze() {},
    turnsToBoom() { return 99; },
    tickOf() { return 0; },
    rageAfter() { return { r1: 0, r2: 0 }; },
    boomDmg() { return 0; }
  };

  /* ========================================================================
     GIOCATORE AUTOMATICO (per bilanciare: node strumenti/bilanciamento.js)
     attento = pianifica le due file insieme; avido = il massimo della fila 1, poi il seguito migliore
     ======================================================================== */
  function botPlay(G, mode) {
    const ids = (cs) => cs.map((c) => c.id);
    if (G.fila === 1) {
      const b = solve(ids(G.hand), ids(G.wait), G.jolly, { greedy: true });
      G.plan = mode === 'greedy' ? b.greedy : b;
    }
    const want = G.fila === 1 ? G.plan.row1 : G.plan.row2;
    for (const id of want) {
      const i = G.hand.findIndex((c) => c.id === id);
      R.place(G, i);
    }
    R.endTurn(G);
  }
  function botShop(G, mode) {
    if (!G.shop || !G.shop.length) return;
    if (mode === 'none') return;
    let idx = Math.floor(rnd() * G.shop.length);
    if (mode === 'smart') {
      // il jolly che rende di piu' su qualche mano di prova
      let bestV = -1;
      const trial = [];
      for (let k = 0; k < 12; k++) { const d = shuffle(R.deckIds(G)); trial.push([d.slice(0, HAND), d.slice(HAND)]); }
      G.shop.forEach((it, i) => {
        const J = G.jolly.concat([it.card.id]);
        const v = trial.reduce((a, [h, w]) => {
          const ids = it.card.id === 'ombra' ? [h.map((x) => (x === 'c3' ? 'r9' : x)), w.map((x) => (x === 'c3' ? 'r9' : x))] : [h, w];
          return a + solve(ids[0], ids[1], J).total;
        }, 0);
        if (v > bestV) { bestV = v; idx = i; }
      });
    }
    R.buy(G, idx);
  }
  function simulate(runs = 100, opts = {}) {
    const saved = R.fxHandler;
    R.fxHandler = null;
    const reached = [0, 0, 0, 0, 0];
    let wins = 0;
    for (let k = 0; k < runs; k++) {
      const G = R.newRun();
      let guard = 0;
      while (guard++ < 50 && G.mode !== 'lost' && G.mode !== 'victory') {
        if (G.mode === 'play') botPlay(G, opts.mode);
        else if (G.mode === 'won') {
          R.afterWin(G);
          if (G.mode === 'shop') { botShop(G, opts.shop || 'smart'); R.leaveShop(G); }
        }
      }
      reached[G.seduta]++;
      if (G.mode === 'victory') wins++;
    }
    R.fxHandler = saved;
    return { runs, wins, winRate: +(wins / runs).toFixed(2), lostAt: reached };
  }

  const API = {
    R, CARDS, FAM, FAM_KEYS, COLORS, KINDS, KIND_KEYS, EMO, COMBOS, COMBO_KEYS, MARKS, ATTACKS, LENSES, LENS_LOCK, EYES, EYE_ORDER, FEATURES, LINKS,
    HAND, WAIT, FILE, SEDUTE, JOLLY_MAX, THRESHOLDS, HAND_CAP, ROW_MAX, OCCHIATE, EMO_SLOTS, EMO_MAX, LUC_MAX, RAGE_MAX, FEAR_MAX, EXPLODE_DMG, MAX_LEVEL,
    STARTER, TUNE, UNLOCKS, START_FAMS, START_JOLLY, QUESTS, targetFor, mk, def, isNum, isEmo, JOLLY, JOLLY_KEYS, NUM_FAM, pick, shuffle, clamp,
    simulate, score, scoreIds, solve, botPlay, botShop, setRandom(f) { rnd = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SguardoRegole = API;
})(typeof window !== 'undefined' ? window : this);
