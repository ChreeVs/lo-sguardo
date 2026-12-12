/* ==========================================================================
   LO SGUARDO — Regole: LA FILA (numeri blu e rossi + jolly)
   Regole pure su G, senza interfaccia (le usa sguardo.js e la simulazione in node).

   - L'occhio ha lo SGUARDO: una barra che parte piena. Quando arriva a zero piange e vinci la seduta.
   - Tu hai la LUCIDITA'. Se finisce, hai perso.
   - Hai 8 carte in mano. Ogni turno ne metti fino a 5 nella FILA (5 posti, in ordine) e premi
     "chiudi lo sguardo": la fila fa punti e toglie Sguardo all'occhio.
   - Ogni numero vale: numero x catena. La catena conta le carte dello stesso colore una dopo l'altra
     (x1, x2, x3...); quando il colore cambia ricomincia da x1. I jolly non rompono la catena.
   - Blu: da 2 a 6, calmi. Rossi: da 4 a 9, ma ognuno alza la Rabbia di 1.
   - La RABBIA sale anche da sola di 1 a fine turno. Piena: l'occhio ti colpisce (-4 Lucidita') e si sfoga.
   - I JOLLY non hanno numero: moltiplicano, cambiano la catena, calmano la Rabbia, danno carte.
     Due jolly precisi nella stessa fila fanno un LEGAME, con un effetto in piu'.
   - Le carte che non giochi restano in mano. A inizio turno peschi fino a 8.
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
  const HAND = 8; // carte in mano a inizio turno
  const HAND_CAP = 12; // carte in mano al massimo (con i jolly che fanno pescare)
  const ROW_MAX = 5; // posti nella fila
  const OCCHIATE = ROW_MAX; // (nome vecchio)
  const EMO_SLOTS = 0;
  const EMO_MAX = 99;
  const LUC_MAX = 10; // la tua Lucidita'
  const RAGE_MAX = 6;
  const FEAR_MAX = 1; // (la Paura non c'e' piu')
  const EXPLODE_DMG = 4; // il colpo quando la Rabbia e' piena
  const MAX_LEVEL = 1;
  // Manopole del bilanciamento (provate con strumenti/bilanciamento.js)
  const TUNE = {
    rageTick: 1, // la Rabbia sale da sola di tanto a ogni fine turno
    impatient: 0, // dal turno dopo questo la Rabbia sale di 1 in piu' (0 = mai)
    ramp: 3, // ogni tot turni della seduta la Rabbia sale di 1 in piu' (0 = mai): le sedute non durano all'infinito
    boom: 4, // il colpo quando la Rabbia e' piena
    winHeal: 1, // Lucidita' che recuperi quando l'occhio piange
    t0: 150, // Sguardo dell'occhio alla prima seduta
    tGrow: 1.18, // +18% a ogni seduta
    tAdd: 0
  };

  // Lo Sguardo dell'occhio: cresce a ogni seduta
  function targetFor(n) { return Math.round((TUNE.t0 * Math.pow(TUNE.tGrow, n - 1) + TUNE.tAdd * (n - 1)) / 5) * 5; }

  // Per l'interfaccia: lo Sguardo (la vita dell'occhio) e la Rabbia
  const EMO = {
    t: { name: 'Sguardo', sym: '~', k: 't' },
    r: { name: 'Rabbia', sym: '!', k: 'r' },
    p: { name: 'Paura', sym: '?', k: 'v' }
  };

  // I colori delle carte (fam) e i jolly
  const FAM = {
    blu: { name: 'Blu', one: 'Blu', sym: 'o', k: 'c', desc: 'Calmi: non fanno arrabbiare l\'occhio.', rule: 'calmo' },
    rosso: { name: 'Rossi', one: 'Rosso', sym: 'x', k: 'r', desc: 'Valgono di piu\', ma ognuno alza la Rabbia di 1.', rule: '+1 Rabbia' },
    jolly: { name: 'Jolly', one: 'Jolly', sym: '*', k: 'a', desc: 'Non hanno numero e non rompono la catena: cambiano la fila, la Rabbia o le carte.', rule: '' }
  };
  const FAM_KEYS = ['blu', 'rosso', 'jolly'];
  const COLORS = ['blu', 'rosso'];

  // Tipi di jolly (si vedono in cima alla carta)
  const KINDS = {
    moltiplica: { name: 'Moltiplica', sym: 'x' },
    rabbia: { name: 'Rabbia', sym: '!' },
    catena: { name: 'Catena', sym: '~' },
    lucidita: { name: 'Lucidita\'', sym: '+' },
    carte: { name: 'Carte', sym: '#' }
  };

  // Legami: due jolly precisi nella stessa fila, in qualsiasi posto
  const COMBOS = {
    ritrovarsi: { name: 'Ritrovarsi', cards: ['foto', 'album'], desc: 'La Vecchia foto torna in mano a fine turno.' },
    cameretta: { name: 'Cameretta', cards: ['infanzia', 'ninna'], desc: 'I numeri blu hanno il moltiplicatore +1.' },
    scuse: { name: 'Scuse', cards: ['insulto', 'carezza'], desc: 'La fila vale comunque il doppio, ma la Rabbia non sale.' },
    malignita: { name: 'Malignita\'', cards: ['frecciata', 'sussurro'], desc: 'Il numero dopo la Frecciata vale il triplo.' },
    smascherato: { name: 'Smascherato', cards: ['bugia', 'verita'], desc: 'La Rabbia torna a zero e la fila fa 20 punti in piu\'.' }
  };
  const COMBO_KEYS = Object.keys(COMBOS);
  const MARKS = {};
  const ATTACKS = {
    osserva: { name: 'Ti osserva', desc: 'Uno sguardo freddo.' },
    colpo: { name: 'Ti colpisce', desc: 'La Rabbia e\' piena: ti colpisce forte.' }
  };

  // I jolly. at = seduta in cui arrivano dall'Ottico
  const JOLLY = {
    // MOLTIPLICA
    foto: { kind: 'moltiplica', at: 2, name: 'Vecchia foto', hint: 'il numero dopo x2', price: 4, desc: 'Il numero subito dopo di lei vale il doppio.' },
    eco: { kind: 'moltiplica', at: 2, name: 'Eco', hint: 'ripete il numero prima', price: 4, desc: 'Ripete i punti del numero subito prima di lei.' },
    album: { kind: 'moltiplica', at: 2, name: 'Album di famiglia', hint: 'ogni blu +2', price: 4, desc: 'Ogni numero blu della fila vale 2 in piu\'.' },
    verita: { kind: 'moltiplica', at: 2, name: 'Verita\' scomoda', hint: 'ogni rosso +3', price: 4, desc: 'Ogni numero rosso della fila vale 3 in piu\'.' },
    insulto: { kind: 'moltiplica', at: 2, name: 'Insulto', hint: 'fila x2 · Rabbia +2', price: 5, desc: 'Tutta la fila vale il doppio, ma la Rabbia sale di 2.' },
    urlo: { kind: 'moltiplica', at: 2, name: 'Urlo', hint: 'rossi x2 · Rabbia x2', price: 5, desc: 'I numeri rossi valgono il doppio, ma ognuno alza la Rabbia di 2.' },
    frecciata: { kind: 'moltiplica', at: 2, name: 'Frecciata', hint: 'il numero dopo +4', price: 3, desc: 'Il numero subito dopo vale 4 in piu\'. La Rabbia sale di 1.' },
    // RABBIA
    pacca: { kind: 'rabbia', at: 2, name: 'Pacca sulla spalla', hint: 'Rabbia -2', price: 3, desc: 'La Rabbia scende di 2.' },
    carezza: { kind: 'rabbia', at: 2, name: 'Carezza', hint: 'Rabbia -3 · Lucidita\' +1', price: 4, desc: 'La Rabbia scende di 3 e recuperi 1 di Lucidita\'.' },
    ninna: { kind: 'rabbia', at: 2, name: 'Ninna nanna', hint: 'i rossi non arrabbiano', price: 4, desc: 'In questa fila i numeri rossi non alzano la Rabbia.' },
    silenzio: { kind: 'rabbia', at: 2, name: 'Silenzio', hint: 'Rabbia 0 · fila a meta\'', price: 3, desc: 'La Rabbia torna a zero, ma la fila vale la meta\'.' },
    bugia: { kind: 'rabbia', at: 2, name: 'Bugia', hint: 'niente colpo', price: 4, desc: 'Questo turno l\'occhio non ti colpisce, anche con la Rabbia piena (la Rabbia pero\' resta).' },
    // LUCIDITA'
    respiro: { kind: 'lucidita', at: 2, name: 'Respiro profondo', hint: 'Lucidita\' +2', price: 4, desc: 'Recuperi 2 di Lucidita\'.' },
    promessa: { kind: 'lucidita', at: 2, name: 'Promessa', hint: 'prossimo colpo -2', price: 4, desc: 'Il prossimo colpo dell\'occhio ti toglie 2 in meno.' },
    // CATENA
    infanzia: { kind: 'catena', at: 4, name: 'Ricordo d\'infanzia', hint: 'dopo di lei: x+1', price: 5, desc: 'Tutti i numeri dopo di lei hanno il moltiplicatore +1.' },
    lettera: { kind: 'catena', at: 4, name: 'Lettera mai spedita', hint: 'vale 5, colore di prima', price: 4, desc: 'Conta come un numero 5 del colore del numero prima: allunga la catena.' },
    specchio: { kind: 'catena', at: 4, name: 'Specchio', hint: 'copia il numero prima', price: 5, desc: 'Copia il numero subito prima (valore e colore): allunga la catena.' },
    sussurro: { kind: 'catena', at: 4, name: 'Sussurro', hint: 'il numero dopo cambia colore', price: 3, desc: 'Il numero subito dopo cambia colore: il blu diventa rosso, il rosso diventa blu.' },
    // CARTE
    diario: { kind: 'carte', at: 4, name: 'Diario segreto', hint: 'peschi 2 subito', price: 4, now: true, desc: 'Appena lo metti nella fila peschi 2 carte, che puoi giocare subito. Poi non si riprende.' },
    ombra: { kind: 'carte', at: 4, name: 'Ombra sul muro', hint: 'cambi tutta la mano', price: 3, now: true, desc: 'Appena la metti nella fila scarti la mano e ne peschi una nuova. Poi non si riprende.' },
    distrazione: { kind: 'carte', at: 4, name: 'Distrazione', hint: 'prossimo turno +2 carte', price: 3, desc: 'Al prossimo turno peschi 2 carte in piu\'.' }
  };
  const CARDS = {};
  for (const [id, j] of Object.entries(JOLLY)) {
    const bond = COMBO_KEYS.find((k) => COMBOS[k].cards.includes(id));
    CARDS[id] = Object.assign({ fam: 'jolly', emo: true }, j, bond ? { bond } : {});
  }
  // I numeri: c = blu, r = rosso (c2..c9, r2..r9)
  const NUM_NAMES = ['', '', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove'];
  const NUM_FAM = { c: 'blu', r: 'rosso' };
  for (const [k, fam] of Object.entries(NUM_FAM)) {
    for (let n = 2; n <= 9; n++) {
      CARDS[k + n] = { num: n, fam, name: NUM_NAMES[n], hint: FAM[fam].rule, price: n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 5,
        desc: `Vale ${n}. ${FAM[fam].desc}` };
    }
  }

  // Mazzo iniziale: solo numeri. I jolly arrivano dall'Ottico (seduta 2 e 4)
  const STARTER = ['c2', 'c3', 'c3', 'c4', 'c4', 'c5', 'c6', 'r4', 'r5', 'r6', 'r7', 'r8'];
  // Novita' tra le sedute: un jolly in regalo e i jolly nuovi nel negozio
  const UNLOCKS = [
    { fam: 'jolly1', at: 2, gift: ['foto'] },
    { fam: 'jolly2', at: 4, gift: ['lettera'] }
  ];
  const START_FAMS = [];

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
  const isNum = (card) => !!def(card).num;
  const isEmo = (card) => !!def(card).emo;
  const other = (col) => (col === 'blu' ? 'rosso' : 'blu');

  // I legami presenti in una fila
  function bondsIn(row) {
    const ids = new Set(row.map((c) => c.id));
    return COMBO_KEYS.filter((k) => COMBOS[k].cards.every((id) => ids.has(id)));
  }

  /* I punti della fila, carta per carta, nell'ordine.
     Ogni numero: (valore + bonus) x (catena + bonus), poi i raddoppi.
     I jolly non hanno punti propri (tranne Eco) e non toccano la catena (tranne Lettera e Specchio, che fanno da numero). */
  function score(G, row) {
    const cnt = {};
    for (const c of row) cnt[c.id] = (cnt[c.id] || 0) + 1;
    const bonds = bondsIn(row);
    const has = (k) => bonds.includes(k);
    const list = [];
    let chain = 0;
    let cur = null;
    let lastNum = null; // l'ultimo numero (con colore e punti)
    let flip = 0; // Sussurro: il prossimo numero cambia colore
    let dbl = 0; // Vecchia foto: il prossimo numero x2
    let plus = 0; // Frecciata: il prossimo numero +4
    let tri = 0; // Malignita': il prossimo numero x3
    let after = 0; // Ricordo d'infanzia: moltiplicatore +1 per i numeri dopo
    let reds = 0;
    for (const c of row) {
      const d = def(c);
      const e = { uid: c.uid, id: c.id, pts: 0, mult: 0, val: 0, color: null, num: 0, numeric: false, tags: [] };
      list.push(e);
      let num = d.num || 0;
      let color = d.num ? d.fam : null;
      if (c.id === 'specchio') {
        if (lastNum) { num = lastNum.num; color = lastNum.color; e.tags.push('copia'); } else e.tags.push('vuoto');
      }
      if (c.id === 'lettera') { num = 5; color = lastNum ? lastNum.color : 'blu'; }
      if (!num) {
        // un jolly: prepara qualcosa per il numero dopo, o ripete quello prima
        if (c.id === 'sussurro') flip ^= 1;
        if (c.id === 'foto') dbl++;
        if (c.id === 'frecciata') { plus += 4; if (has('malignita')) tri++; }
        if (c.id === 'infanzia') after++;
        if (c.id === 'eco' && lastNum) { e.pts = lastNum.pts; e.tags.push('eco'); }
        continue;
      }
      if (flip) { color = other(color); flip = 0; e.tags.push('cambia'); }
      e.numeric = true;
      e.num = num;
      e.color = color;
      if (color === cur) chain++; else { chain = 1; cur = color; }
      let mult = chain + after + (has('cameretta') && color === 'blu' ? 1 : 0);
      let val = num + plus + (color === 'blu' ? 2 * (cnt.album || 0) : 3 * (cnt.verita || 0));
      if (plus) e.tags.push('+' + plus);
      plus = 0;
      let pts = val * mult;
      if (color === 'rosso' && cnt.urlo) pts *= Math.pow(2, cnt.urlo);
      if (dbl) { pts *= Math.pow(2, dbl); e.tags.push('x' + Math.pow(2, dbl)); dbl = 0; }
      if (tri) { pts *= Math.pow(3, tri); e.tags.push('x' + Math.pow(3, tri)); tri = 0; }
      e.mult = mult;
      e.val = val;
      e.pts = pts;
      if (color === 'rosso') reds++;
      lastNum = e;
    }
    let raw = list.reduce((a, e) => a + e.pts, 0);
    let total = raw;
    if (cnt.insulto) total *= Math.pow(2, cnt.insulto);
    if (has('smascherato')) total += 20;
    if (cnt.silenzio) total = Math.floor(total / Math.pow(2, cnt.silenzio));
    // la Rabbia che la fila fa salire (o scendere)
    let rage = cnt.ninna ? 0 : reds * (cnt.urlo ? 2 : 1);
    rage += 2 * (cnt.insulto || 0) + (cnt.frecciata || 0);
    if (has('scuse')) rage = Math.min(0, rage);
    rage -= 2 * (cnt.pacca || 0) + 3 * (cnt.carezza || 0);
    const zero = !!(cnt.silenzio || has('smascherato'));
    return {
      list, total: Math.floor(total), raw, bonds, rage, zero, reds,
      luc: (cnt.carezza || 0) + 2 * (cnt.respiro || 0),
      shield: 2 * (cnt.promessa || 0),
      noAttack: !!cnt.bugia,
      extraDraw: 2 * (cnt.distrazione || 0)
    };
  }

  const R = {
    fxHandler: null,
    fx(kind, ...args) { if (R.fxHandler) R.fxHandler(kind, ...args); },
    setUid(n) { uid = n; },

    has(G, f) { return FEATURES[f] != null && G.seduta >= FEATURES[f]; },
    targetOf(G, n) { return targetFor(n); },
    // quanto Sguardo gli resta (la barra parte piena e scende)
    left(G) { return Math.max(0, G.target - G.emo.t); },
    progress(G) { return G.target ? clamp(G.emo.t / G.target, 0, 1) : 0; },
    rageMax() { return RAGE_MAX; },
    fearMax() { return FEAR_MAX; },
    lucMax() { return LUC_MAX; },
    cardPool() { return Object.keys(CARDS); },
    score,
    bondsIn,
    jollyOpen(G) { return Object.keys(JOLLY).filter((id) => JOLLY[id].at <= G.seduta + (G.mode === 'shop' ? 1 : 0)); },

    newRun() {
      const G = {
        seduta: 0, target: 0, deck: STARTER.map(mk), drawPile: [], hand: [], discard: [], row: [], played: [],
        emo: { t: 0, r: 0, p: 0 }, luc: LUC_MAX, lacrime: 0, mode: 'play', shop: null, removedThisShop: false,
        stats: { cards: 0, combos: 0, explosions: 0, hides: 0, turns: 0, damage: 0, best: 0 },
        level: 1, eye: 'occhio', lenses: [], v: 5, log: [], fams: [], news: null
      };
      R.startSeduta(G, 1);
      return G;
    },

    startSeduta(G, n) {
      G.seduta = n;
      if (R.unlockFor(G, n) === null) G.news = null;
      G.target = R.targetOf(G, n);
      G.emo = { t: 0, r: 0, p: 0 };
      G.turno = 0;
      G.drawPile = shuffle(G.deck.slice());
      for (const c of G.deck) delete c.lock;
      G.hand = [];
      G.discard = [];
      G.row = [];
      G.played = G.row;
      G.shield = 0;
      G.extraDraw = 0;
      G.mode = 'play';
      R.startTurn(G);
    },

    // le novita': un jolly in regalo nel mazzo, prima dell'Ottico (cosi' il negozio offre subito quelli nuovi)
    unlockFor(G, n) {
      let got = null;
      for (const u of UNLOCKS) {
        if (n >= u.at && !G.fams.includes(u.fam)) { G.fams.push(u.fam); G.deck.push(...u.gift.map(mk)); G.news = u.fam; got = u.fam; }
      }
      return got;
    },

    startTurn(G) {
      G.turno++;
      G.turnBoom = 0;
      G.hidden = false;
      G.row = [];
      G.played = G.row;
      G.combosDone = [];
      G.lastCombos = [];
      G.turnStart = { t: G.emo.t, r: G.emo.r, p: 0 };
      R.drawTo(G, HAND + (G.extraDraw || 0));
      G.extraDraw = 0;
      G.gaze = null;
      G.covered = null;
      G.occhiate = ROW_MAX;
    },

    drawTo(G, n) {
      n = Math.min(n, HAND_CAP);
      while (G.hand.length < n) {
        if (!G.drawPile.length) {
          if (!G.discard.length) break;
          G.drawPile = shuffle(G.discard);
          G.discard = [];
        }
        G.hand.push(G.drawPile.pop());
      }
    },
    drawN(G, k) { R.drawTo(G, Math.min(HAND_CAP, G.hand.length + k)); },

    /* ---- La fila: si mette, si sposta, si riprende. Tutto si risolve quando chiudi lo sguardo ---- */
    canPlace(G, idx) { return G.mode === 'play' && !!G.hand[idx] && G.row.length < ROW_MAX; },
    canPlay(G, idx) { return R.canPlace(G, idx); },
    // mette la carta idx della mano nel posto "at" della fila (in fondo se non dici dove)
    place(G, idx, at) {
      if (!R.canPlace(G, idx)) return null;
      const card = G.hand.splice(idx, 1)[0];
      const pos = at == null ? G.row.length : clamp(at, 0, G.row.length);
      G.row.splice(pos, 0, card);
      G.played = G.row;
      G.stats.cards++;
      const d = def(card);
      // i jolly che agiscono subito (e poi restano nella fila)
      if (d.now) {
        card.lock = true;
        if (card.id === 'diario') R.drawN(G, 2);
        if (card.id === 'ombra') {
          G.discard.push(...G.hand);
          G.hand = [];
          R.drawTo(G, HAND);
        }
      }
      R.fx('place', card, pos);
      return card;
    },
    playCard(G, idx) { return R.place(G, idx); },
    // riprende in mano la carta nel posto i della fila
    unplace(G, i, handAt) {
      const card = G.row[i];
      if (G.mode !== 'play' || !card || card.lock) return false;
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
    // con la fila piena, una carta della mano prende il posto di una della fila (quella torna in mano)
    swap(G, handIdx, rowIdx) {
      const h = G.hand[handIdx];
      const r = G.row[rowIdx];
      if (G.mode !== 'play' || !h || !r || r.lock) return false;
      G.row.splice(rowIdx, 1);
      G.stats.cards--;
      G.hand[handIdx] = r;
      G.hand.push(h);
      return !!R.place(G, G.hand.length - 1, rowIdx);
    },

    // il colpo (la Promessa lo attutisce)
    boomDmg(G, shield) { return Math.max(0, TUNE.boom - (G.shield || 0) - (shield || 0)); },
    tickOf(G, tu) {
      const n = tu || G.turno || 1;
      return TUNE.rageTick + (TUNE.impatient && n > TUNE.impatient ? 1 : 0) + (TUNE.ramp ? Math.floor((n - 1) / TUNE.ramp) : 0);
    },
    // la Rabbia dopo la fila e dopo la salita di fine turno
    rageAfter(G, sc) {
      const r1 = sc.zero ? 0 : clamp(G.emo.r + sc.rage, 0, RAGE_MAX);
      return { r1, r2: Math.min(RAGE_MAX, r1 + R.tickOf(G)) };
    },
    // turni che mancano al colpo, contando questo (con la fila di adesso)
    turnsToBoom(G, sc) {
      sc = sc || score(G, G.row);
      let r = R.rageAfter(G, sc).r2;
      if (r >= RAGE_MAX) return 1;
      let n = 1, tu = (G.turno || 1) + 1;
      while (r < RAGE_MAX && n < 20) { r += R.tickOf(G, tu); tu++; n++; }
      return n;
    },

    // Cosa succede chiudendo lo sguardo adesso
    attackOf(G, row) {
      const sc = score(G, row || G.row);
      const win = G.emo.t + sc.total >= G.target;
      const ra = R.rageAfter(G, sc);
      const boom = !win && ra.r2 >= RAGE_MAX && !sc.noAttack;
      const dmg = boom ? R.boomDmg(G, sc.shield) : 0;
      return { id: boom ? 'colpo' : 'osserva', dmg, boom, win, pts: sc.total, rage: ra.r2, rage1: ra.r1, safe: sc.noAttack && ra.r2 >= RAGE_MAX, luc: Math.min(LUC_MAX, G.luc + sc.luc), sc };
    },
    // per l'interfaccia: com'e' la fila adesso
    resolve(G) { return R.attackOf(G); },

    // cronologia: una riga per turno
    logTurn(G, ev, dmg, pts) {
      if (!G.log) G.log = [];
      G.log.push({ s: G.seduta, n: G.turno, ids: G.row.map((c) => c.id), pts: pts || 0, combos: bondsIn(G.row), ev: ev || null, dmg: dmg || 0 });
      if (G.log.length > 40) G.log.splice(0, G.log.length - 40);
    },

    /* Chiudi lo sguardo:
       1) la fila fa punti: lo Sguardo scende. A zero piange: vinci (e niente colpo)
       2) la Rabbia cambia con la fila, poi sale da sola di 1
       3) Rabbia piena: ti colpisce (se non c'e' la Bugia) e si sfoga */
    endTurn(G) {
      if (G.mode !== 'play') return;
      const sc = score(G, G.row);
      G.lastScore = sc;
      G.emo.t = Math.min(G.target, G.emo.t + sc.total);
      G.luc = Math.min(LUC_MAX, G.luc + sc.luc);
      G.shield = (G.shield || 0) + sc.shield;
      G.extraDraw = (G.extraDraw || 0) + sc.extraDraw;
      G.stats.combos += sc.bonds.length;
      G.stats.best = Math.max(G.stats.best || 0, sc.total);
      G.lastCombos = sc.bonds;
      R.fx('fire', sc);
      if (G.emo.t >= G.target) { R.win(G, sc); return; }
      const ra = R.rageAfter(G, sc);
      G.emo.r = ra.r2;
      let ev = null, dmg = 0;
      if (G.emo.r >= RAGE_MAX && !sc.noAttack) {
        dmg = R.boomDmg(G);
        G.shield = 0;
        G.luc = Math.max(0, G.luc - dmg);
        G.emo.r = 0;
        G.turnBoom = dmg;
        G.stats.explosions++;
        G.stats.damage += dmg;
        ev = 'boom';
        R.fx('explode', dmg);
      } else if (G.emo.r >= RAGE_MAX) {
        ev = 'safe';
        R.fx('safe');
      } else R.fx('attack', { id: 'osserva', dmg: 0, tick: R.tickOf(G) });
      R.logTurn(G, ev, dmg, sc.total);
      G.stats.turns++;
      if (G.luc <= 0) { R.lose(G); return; }
      R.clearRow(G, sc);
      R.startTurn(G);
      R.fx('newTurn');
    },
    // la fila finisce negli scarti (la foto di Ritrovarsi torna in mano)
    clearRow(G, sc) {
      const back = sc && sc.bonds.includes('ritrovarsi') ? G.row.filter((c) => c.id === 'foto') : [];
      for (const c of G.row) delete c.lock;
      G.discard.push(...G.row.filter((c) => !back.includes(c)));
      G.hand.push(...back);
      G.row = [];
      G.played = G.row;
    },

    lose(G) {
      G.mode = 'lost';
      R.fx('lost');
    },

    win(G, sc) {
      R.logTurn(G, 'win', 0, sc ? sc.total : 0);
      G.stats.turns++;
      G.mode = 'won';
      for (const c of G.row) delete c.lock;
      G.discard.push(...G.row, ...G.hand);
      G.row = [];
      G.played = G.row;
      G.hand = [];
      G.reward = 4 + Math.floor(G.seduta / 2) + (G.turno <= 2 ? 2 : 0);
      G.lacrime += G.reward;
      G.healed = Math.min(TUNE.winHeal, LUC_MAX - G.luc);
      G.luc += G.healed;
      R.fx('crollo');
    },

    afterWin(G) {
      R.unlockFor(G, G.seduta + 1);
      if (G.seduta + 1 >= FEATURES.shop) { G.mode = 'shop'; R.openShop(G); } else R.startSeduta(G, G.seduta + 1);
    },

    /* ---- L'Ottico: due numeri (sempre piu' alti), due jolly e il riposo ---- */
    makeShop(G) {
      const open = Object.keys(JOLLY).filter((id) => JOLLY[id].at <= G.seduta + 1);
      const emos = shuffle(open.slice()).slice(0, 2);
      const nums = [];
      const lo = Math.min(7, 3 + Math.floor(G.seduta / 3));
      let guard = 0;
      while (nums.length < 2 && guard++ < 50) {
        const k = nums.length ? (nums[0][0] === 'c' ? 'r' : 'c') : pick(['c', 'r']);
        const n = Math.min(9, lo + (k === 'r' ? 1 : 0) + Math.floor(rnd() * 3));
        const id = k + n;
        if (!nums.includes(id)) nums.push(id);
      }
      const items = nums.concat(emos).map((id) => ({ type: 'card', card: mk(id), price: CARDS[id].price }));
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
      if (!c || G.removedThisShop || G.deck.length <= 8) return false;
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
    combosOf() { return []; },
    partnersOf(G, card) {
      if (!isEmo(card) || !def(card).bond) return [];
      return G.hand.concat(G.row).filter((c) => c !== card && isEmo(c) && def(c).bond === def(card).bond && c.id !== card.id);
    },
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
    rollGaze() {}
  };

  /* ========================================================================
     GIOCATORE AUTOMATICO (per bilanciare: node strumenti/bilanciamento.js)
     Prova i gruppi di carte della mano e alcuni ordini per ognuno, tiene la fila migliore.
     ======================================================================== */
  const NOW_IDS = ['diario', 'ombra'];
  function evalRow(G, row) {
    const a = R.attackOf(G, row);
    if (a.win) return 1e6 + G.luc * 100 - row.length;
    const need = Math.max(1, G.target - G.emo.t);
    const lucAfter = a.luc - a.dmg;
    if (lucAfter <= 0) return -1e5;
    const prog = Math.min(a.pts, need) / need;
    return prog * 100 - a.dmg * 9 * (LUC_MAX / (lucAfter + 2)) - a.rage * 2.5 + (a.luc - G.luc) * 6 + a.sc.shield * 3;
  }
  // gli ordini da provare: numeri raggruppati per colore (dal piu' basso al piu' alto), jolly in ogni posto
  function orders(cards) {
    const nums = cards.filter((c) => def(c).num).sort((a, b) => def(a).num - def(b).num);
    const jol = cards.filter((c) => !def(c).num);
    const blu = nums.filter((c) => def(c).fam === 'blu');
    const red = nums.filter((c) => def(c).fam === 'rosso');
    let bases = [blu.concat(red)];
    if (blu.length && red.length) bases.push(red.concat(blu));
    for (const j of jol) {
      const next = [];
      for (const b of bases) for (let p = 0; p <= b.length; p++) next.push(b.slice(0, p).concat([j], b.slice(p)));
      bases = next;
    }
    return bases;
  }
  function botTurn(G, naive) {
    const saved = R.fxHandler;
    R.fxHandler = null;
    // i jolly che danno carte si giocano subito (il Diario; l'Ombra solo se la mano e' scarsa)
    if (!naive) {
      let i;
      while ((i = G.hand.findIndex((c) => c.id === 'diario')) >= 0 && G.row.length < ROW_MAX) R.place(G, i);
      const hi = G.hand.filter(isNum).reduce((m, c) => Math.max(m, def(c).num), 0);
      if ((i = G.hand.findIndex((c) => c.id === 'ombra')) >= 0 && hi <= 5 && G.row.length < ROW_MAX) R.place(G, i);
    }
    const fixed = G.row.slice();
    const free = ROW_MAX - fixed.length;
    let best = fixed;
    if (naive) {
      const nums = G.hand.filter(isNum).sort((a, b) => def(b).num - def(a).num).slice(0, free);
      best = fixed.concat(nums.sort((a, b) => def(a).num - def(b).num));
    } else {
      let bestS = -Infinity;
      const pool = G.hand.filter((c) => !NOW_IDS.includes(c.id));
      const n = pool.length;
      const minLen = Math.max(1, free - 2);
      // tutti i gruppi fino a "free" carte
      const rec = (start, chosen) => {
        if (chosen.length >= Math.min(minLen, n)) {
          for (const o of orders(chosen)) {
            const row = fixed.concat(o);
            const s = evalRow(G, row);
            if (s > bestS) { bestS = s; best = row; }
          }
        }
        if (chosen.length >= free) return;
        // file corte solo se servono (per la Rabbia): bastano quelle da 3 carte in su
        for (let k = start; k < n; k++) { chosen.push(pool[k]); rec(k + 1, chosen); chosen.pop(); }
      };
      rec(0, []);
    }
    for (const c of best) {
      if (G.row.includes(c)) continue;
      const i = G.hand.indexOf(c);
      if (i >= 0) R.place(G, i);
    }
    // l'ordine scelto
    G.row.sort((a, b) => best.indexOf(a) - best.indexOf(b));
    R.fxHandler = saved;
    if (G.mode === 'play') R.endTurn(G);
  }
  const EMO_WANT = ['insulto', 'foto', 'infanzia', 'album', 'eco', 'carezza', 'specchio', 'verita', 'promessa', 'urlo', 'lettera', 'pacca', 'ninna', 'frecciata', 'respiro', 'diario', 'bugia', 'silenzio', 'sussurro', 'distrazione', 'ombra'];
  function cardWorth(id) {
    const d = CARDS[id];
    if (d.num) return d.num * (d.fam === 'rosso' ? 0.9 : 1);
    return 9.5 - EMO_WANT.indexOf(id) * 0.25;
  }
  function botShop(G, mode) {
    if (mode === 'none') return;
    if (G.luc <= 5) { const r = G.shop.findIndex((it) => it.type === 'rest'); if (r >= 0) R.buy(G, r); }
    const order = G.shop.map((_, i) => i).filter((i) => G.shop[i].type === 'card');
    if (mode === 'random') shuffle(order); else order.sort((a, b) => cardWorth(G.shop[b].card.id) - cardWorth(G.shop[a].card.id));
    for (const i of order) R.buy(G, i);
    if (mode !== 'random') {
      const weak = G.deck.slice().sort((a, b) => cardWorth(a.id) - cardWorth(b.id))[0];
      if (weak && cardWorth(weak.id) < 3.5) R.removeCard(G, weak.uid);
    }
  }
  function simulate(runs = 300, maxSed = 40, opts = {}) {
    const reached = [];
    const st = { explosions: 0, combos: 0, turns: 0, sed1: 0 };
    const saved = R.fxHandler;
    R.fxHandler = null;
    for (let k = 0; k < runs; k++) {
      const G = R.newRun();
      if (opts.extra) { for (const id of opts.extra) G.deck.push(mk(id)); G.drawPile = shuffle(G.deck.slice()); G.hand = []; G.turno = 0; R.startTurn(G); }
      let guard = 0;
      while (G.mode !== 'lost' && G.seduta < maxSed && guard++ < 5000) {
        if (G.mode === 'play') botTurn(G, opts.naive);
        else if (G.mode === 'won') {
          if (G.seduta === 1) st.sed1 += G.turno;
          R.afterWin(G);
          if (G.mode === 'shop') { botShop(G, opts.shop || 'smart'); R.leaveShop(G); }
        }
      }
      reached.push(G.seduta);
      st.explosions += G.stats.explosions;
      st.combos += G.stats.combos;
      st.turns += G.stats.turns;
    }
    R.fxHandler = saved;
    reached.sort((a, b) => a - b);
    const q = (f) => reached[Math.floor(f * (reached.length - 1))];
    const per = (x) => +(x / runs).toFixed(2);
    return { min: reached[0], q25: q(0.25), median: q(0.5), q75: q(0.75), max: reached[reached.length - 1],
      reach10: +(reached.filter((x) => x >= 10).length / runs).toFixed(2),
      explosionsPerRun: per(st.explosions), hidesPerRun: 0, combosPerRun: per(st.combos), turnsPerRun: per(st.turns), sed1Turns: per(st.sed1) };
  }

  const API = {
    R, CARDS, FAM, FAM_KEYS, COLORS, KINDS, EMO, COMBOS, COMBO_KEYS, MARKS, ATTACKS, LENSES, LENS_LOCK, EYES, EYE_ORDER, FEATURES,
    HAND, HAND_CAP, ROW_MAX, OCCHIATE, EMO_SLOTS, EMO_MAX, LUC_MAX, RAGE_MAX, FEAR_MAX, EXPLODE_DMG, MAX_LEVEL, STARTER, TUNE, UNLOCKS, START_FAMS,
    targetFor, mk, def, isNum, isEmo, JOLLY, NUM_FAM, pick, shuffle, clamp, simulate, score, botTurn, botShop, setRandom(f) { rnd = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SguardoRegole = API;
})(typeof window !== 'undefined' ? window : this);
