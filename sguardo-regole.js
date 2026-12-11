/* ==========================================================================
   LO SGUARDO — Regole: LO SGUARDO TI LEGGE
   Regole pure su G, senza interfaccia (le usa sguardo.js e la simulazione in node).

   - Tu hai la Lucidita'. L'occhio ha Tristezza, Rabbia e Paura.
   - Peschi 5 carte e ne giochi fino a 3. Ogni carta muove una barra.
   - L'occhio fissa una carta della tua mano: quella non si puo' giocare.
   - Finite le carte l'occhio ti attacca: piu' e' arrabbiato, piu' Lucidita' perdi.
   - Barre piene: Tristezza = piange e vinci; Rabbia = esplode e ti colpisce forte;
     Paura = si nasconde e salta l'attacco.
   - Combo: coppie di famiglie giocate nello stesso turno, in qualsiasi ordine.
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

  // Tacche di Tristezza per farlo piangere: crescono a ogni seduta
  function targetFor(n) { return 9 + 2 * (n - 1) + Math.floor(Math.max(0, n - 5) ** 1.5); }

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

  // Combo: due famiglie nello stesso turno (ordine libero), oppure tre della stessa
  const COMBOS = {
    ferita: { name: 'Ferita aperta', fams: ['ricordi', 'ferite'], desc: 'La Tristezza sale di molto.', t: 2 },
    nostalgia: { name: 'Nostalgia dolce', fams: ['ricordi', 'conforti'], desc: 'Fa piangere e calma la Rabbia.', t: 1, r: -1 },
    incubo: { name: 'Incubo', fams: ['ferite', 'ombre'], desc: 'La Paura si riempie: l\'occhio si nasconde e salta l\'attacco.', fill: 'p' },
    pietosa: { name: 'Bugia pietosa', fams: ['conforti', 'ombre'], desc: 'Recuperi Lucidita\'.', luc: 2 },
    crollo: { name: 'Crollo', fams: null, desc: 'Tre carte della stessa famiglia: la Tristezza sale moltissimo.', t: 4 }
  };
  const COMBO_KEYS = ['ferita', 'nostalgia', 'incubo', 'pietosa'];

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
    foto: { fam: 'ricordi', name: 'Vecchia foto', t: 1, price: 2, starter: true,
      desc: 'Fa piangere un po\'.',
      pix: [['###############', '#.............#', '#.....###.....#', '#....#####....#', '#....#.#.#....#', '#....#####....#', '#.....#.#.....#', '#...#######...#', '#..#########..#', '###############'], ['###############', '#.............#', '#.....###.....#', '#.....####....#', '#....#.#.#....#', '#....##.##....#', '#.....#.......#', '#....####.#...#', '#..##.####.#..#', '###############'], ['###############', '#.............#', '#.....##......#', '#.....###.....#', '#......#.#....#', '#....#..##....#', '#.....#.......#', '#....###..#...#', '#..#..###..#..#', '###############']] },
    infanzia: { fam: 'ricordi', name: 'Ricordo d\'infanzia', t: 2, p: 1, price: 4, starter: true,
      desc: 'Fa piangere e mette un po\' di paura.',
      pix: [['..........###..', '.........#####.', '..........###..', '...........#...', '..........#....', '.....##..#.....', '.....##.#......', '....######.....', '.....####......', '.....#..#......'], ['.......###.....', '......#####....', '.......###.....', '........#......', '........#......', '.....##.#......', '.....##.#......', '....######.....', '.....####......', '.....#..#......']] },
    album: { fam: 'ricordi', name: 'Album di famiglia', t: 3, r: 1, price: 5,
      desc: 'Fa piangere tanto, ma lo irrita un po\'.',
      pix: [['...............', '.#####...#####.', '.#....#.#....#.', '.#.##.#.#.##.#.', '.#.##.#.#.##.#.', '.#....#.#....#.', '.#.##.#.#.##.#.', '.######.######.', '.......#.......', '...............'], ['...........#...', '.#####....##...', '.#....#..#.#...', '.#.##.#.#..#...', '.#.##.#.#..#...', '.#....#.#..#...', '.#.##.#.#.#....', '.######.###....', '.......#.......', '...............']] },
    diario: { fam: 'ricordi', name: 'Diario segreto', t: 1, draw: 1, price: 4,
      desc: 'Fa piangere un po\' e peschi una carta.',
      pix: [['...........##..', '..########.##..', '..#......#.##..', '..#.####.#.##..', '..#......#.##..', '..#.###.##.##..', '..#.....##..#..', '..#.....##.....', '..########.....', '...............'], ['..........##...', '.########.##...', '.#......#.##...', '.#.####.#.##...', '.#......#.##...', '.#.###.##.##...', '.#.....##..#...', '..#.....##.....', '..########.....', '...............']] },
    // FERITE
    frecciata: { fam: 'ferite', name: 'Frecciata', t: 1, r: 1, price: 2, starter: true,
      desc: 'Fa piangere un po\' e lo fa arrabbiare.',
      pix: [['...............', '...............', '..#............', '...##..........', '########.......', '...##..........', '..#............', '...............', '...............', '...............'], ['...............', '...............', '......#........', '.......##......', '############...', '.......##......', '......#........', '...............', '...............', '...............'], ['...............', '...............', '.#.......#.....', '..#.......##...', '.##############', '..#.......##...', '.#.......#.....', '...............', '...............', '...............']] },
    insulto: { fam: 'ferite', name: 'Insulto', t: 2, r: 2, price: 3,
      desc: 'Fa piangere, ma lo fa arrabbiare molto.',
      pix: [['...#######.....', '..#.......#....', '.#..#...#..#...', '.#...#.#...#...', '.#.........#...', '.#..#####..#...', '.#..#...#..#...', '..#.#####.#....', '...#######.....', '...............'], ['...#######..#..', '..#.......#.#..', '.#..#...#..#...', '.#...#.#...#.#.', '.#..#####..#.#.', '.#..#...#..#...', '.#..#...#..#.#.', '..#.#####.#....', '...#######.....', '...............']] },
    verita: { fam: 'ferite', name: 'Verita\' scomoda', t: 3, r: 2, price: 5,
      desc: 'Fa piangere tanto, ma lo fa arrabbiare molto.',
      pix: [['...#########...', '...#.......#...', '...#.......#...', '...#.......#...', '...#.......#...', '...#.......#...', '...#########...', '......###......', '.....#####.....', '...............'], ['...#########...', '...#..#....#...', '...#...#..##...', '...#..#.##.#...', '...#.#..#..#...', '...##..#...#...', '...#########...', '......###......', '.....#####.....', '...............']] },
    // CONFORTI
    pacca: { fam: 'conforti', name: 'Pacca sulla spalla', r: -1, price: 2, starter: true,
      desc: 'Lo calma un po\'.',
      pix: [['......###......', '.#########.....', '.#########.....', '..#######......', '..###########..', '.#############.', '.#############.', '.##.........##.', '...............', '...............'], ['......###......', '.....#####.....', '.....#####.....', '.####.###......', '.############..', '.#############.', '.#############.', '.##.........##.', '...............', '...............']] },
    carezza: { fam: 'conforti', name: 'Carezza', r: -2, price: 3,
      desc: 'Lo calma molto.',
      pix: [['..######.......', '....######.....', '....#######....', '...#########...', '...#.......#...', '...#########...', '...#.#####.#...', '....#.....#....', '.....#####.....', '...............'], ['.......######..', '.....########..', '....#######....', '...#########...', '...#.......#...', '...#########...', '...#.#####.#...', '....#.....#....', '.....#####.....', '...............']] },
    ninna: { fam: 'conforti', name: 'Ninna nanna', t: 1, r: -1, price: 4,
      desc: 'Lo calma e lo fa piangere un po\'.',
      pix: [['..#.......#....', '..##......##...', '..#.......#....', '.##......##....', '...............', '....#######....', '...#.......#...', '...#.##.##.#...', '....#######....', '...............'], ['....#.......#..', '....##......##.', '....#.......#..', '...##......##..', '...............', '....#######....', '...#.......#...', '...#.##.##.#...', '....#######....', '...............']] },
    respiro: { fam: 'conforti', name: 'Respiro profondo', luc: 1, price: 4,
      desc: 'Recuperi un po\' di Lucidita\'.',
      pix: [['...............', '...............', '......###......', '.....#...#.....', '.....#...#.....', '......###......', '...............', '...............', '...............', '...............'], ['...............', '.....#####.....', '....#.....#....', '....#.....#....', '....#.....#....', '....#.....#....', '.....#####.....', '...............', '...............', '...............'], ['....#######....', '...#.......#...', '..#.........#..', '..#.........#..', '..#.........#..', '..#.........#..', '...#.......#...', '....#######....', '...............', '...............'], ['...............', '.....#####.....', '....#.....#....', '....#.....#....', '....#.....#....', '....#.....#....', '.....#####.....', '...............', '...............', '...............']] },
    // OMBRE
    ombra: { fam: 'ombre', name: 'Ombra sul muro', p: 1, price: 2, starter: true,
      desc: 'Lo spaventa un po\'.',
      pix: [['#.....#........', '#....###.......', '#.....#........', '#....###.......', '#...#.#.#......', '#.....#........', '#....#.#.......', '#...#...#......', '###############', '...............'], ['#.#............', '####...........', '#.#............', '####...........', '#.#.#..........', '#.#............', '#.##...........', '##..#..........', '###############', '...............']] },
    sussurro: { fam: 'ombre', name: 'Sussurro', p: 2, price: 3,
      desc: 'Lo spaventa molto.',
      pix: [['...............', '........#......', '..###....#.....', '.#####...#.....', '.#...#...#.....', '.#####...#.....', '..###....#.....', '........#......', '...............', '...............'], ['...........#...', '........#...#..', '..###....#..#..', '.#####...#...#.', '.#...#...#...#.', '.#####...#...#.', '..###....#..#..', '........#...#..', '...........#...', '...............']] },
    bugia: { fam: 'ombre', name: 'Bugia', price: 5, special: 'bugia', rule: '! -> ?',
      desc: 'Tutta la sua Rabbia diventa Paura.',
      pix: [['....#####......', '...#######.....', '..#.#...#.#....', '..#.......#....', '..#......###...', '..#.......#....', '..#.#####.#....', '...#######.....', '...............', '...............'], ['....#####......', '...#######.....', '..#.#...#.#....', '..#.......#....', '..#......######', '..#.......#....', '..#.#####.#....', '...#######.....', '...............', '...............']] },
    distrazione: { fam: 'ombre', name: 'Distrazione', p: 1, price: 4, special: 'gaze', rule: '(o) ->',
      desc: 'Lo spaventa un po\' e sposta il suo sguardo su un\'altra carta.',
      pix: [['...............', '..#.#..........', '...#...........', '..###..........', '...............', '...............', '...............', '...............', '...............', '...............'], ['...............', '...............', '...............', '...............', '........#.#....', '.........#.....', '........###....', '...............', '...............', '...............'], ['............#.#', '.............#.', '............###', '...............', '...............', '...............', '...............', '...............', '...............', '...............'], ['...............', '...............', '...............', '...............', '...............', '...............', '......#.#......', '.......#.......', '......###......', '...............']] }
  };

  const STARTER = ['foto', 'foto', 'foto', 'frecciata', 'frecciata', 'pacca', 'pacca', 'ombra', 'ombra', 'infanzia'];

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
    },

    // L'occhio fissa una carta a caso della mano
    rollGaze(G, notUid) {
      const pool = G.hand.filter((c) => c.uid !== notUid);
      G.gaze = pool.length ? pick(pool).uid : null;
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

    // Quali combo farebbe scattare questa carta, se giocata adesso
    combosOf(G, card) {
      const fam = def(card).fam;
      const count = {};
      for (const c of G.played) count[def(c).fam] = (count[def(c).fam] || 0) + 1;
      count[fam] = (count[fam] || 0) + 1;
      const out = [];
      for (const k of COMBO_KEYS) {
        const f = COMBOS[k].fams;
        if (G.combosDone.includes(k) || !f.includes(fam)) continue;
        if (count[f[0]] && count[f[1]]) out.push(k);
      }
      if (count[fam] >= 3 && !G.combosDone.includes('crollo')) out.push('crollo');
      return out;
    },

    // Cosa succederebbe giocando questa carta (non cambia niente)
    resolve(G, card) {
      const d = def(card);
      const e = { t: G.emo.t, r: G.emo.r, p: G.emo.p, luc: G.luc };
      e.t += d.t || 0;
      e.r += d.r || 0;
      e.p += d.p || 0;
      e.luc += d.luc || 0;
      if (d.special === 'bugia') { e.p += e.r; e.r = 0; }
      const combos = R.combosOf(G, card);
      for (const k of combos) {
        const cb = COMBOS[k];
        e.t += cb.t || 0;
        e.r += cb.r || 0;
        e.luc += cb.luc || 0;
        if (cb.fill === 'p') e.p = Math.max(e.p, FEAR_MAX);
      }
      e.r = Math.max(0, e.r);
      e.p = Math.max(0, e.p);
      e.luc = clamp(e.luc, 0, LUC_MAX);
      e.combos = combos;
      e.win = e.t >= G.target;
      e.explode = !e.win && e.r >= RAGE_MAX;
      e.hide = !e.win && e.p >= FEAR_MAX;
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
      const before = { t: G.emo.t, r: G.emo.r, p: G.emo.p, luc: G.luc };
      G.emo.t = Math.min(e.t, G.target);
      G.emo.r = Math.min(e.r, RAGE_MAX);
      G.emo.p = Math.min(e.p, FEAR_MAX);
      G.luc = e.luc;
      G.combosDone.push(...e.combos);
      G.lastCombos = e.combos;
      G.stats.combos += e.combos.length;
      if (d.draw) R.drawTo(G, G.hand.length + d.draw);
      if (d.special === 'gaze') R.rollGaze(G, G.gaze);
      R.fx('play', card, { before, after: e, combos: e.combos });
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
      G.emo.p = 0;
      G.stats.hides++;
      R.fx('hide');
    },

    // L'attacco che arrivera' a fine turno
    attackOf(G) {
      if (G.hidden) return { id: 'nascosto', dmg: 0 };
      const dmg = 1 + Math.floor(G.emo.r / 2);
      return { id: dmg <= 1 ? 'osserva' : dmg === 2 ? 'fissa' : 'fulmina', dmg };
    },

    endTurn(G) {
      if (G.mode !== 'play') return;
      const a = R.attackOf(G);
      G.luc = Math.max(0, G.luc - a.dmg);
      G.stats.damage += a.dmg;
      G.stats.turns++;
      R.fx('attack', a);
      G.discard.push(...G.played, ...G.hand);
      G.hand = [];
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
      G.healed = 0;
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
  const BOT_WANT = ['verita', 'album', 'carezza', 'insulto', 'ninna', 'respiro', 'diario', 'infanzia', 'bugia', 'sussurro', 'distrazione'];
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
    R, CARDS, FAM, FAM_KEYS, EMO, COMBOS, COMBO_KEYS, ATTACKS, LENSES, LENS_LOCK, EYES, EYE_ORDER, FEATURES,
    HAND, OCCHIATE, LUC_MAX, RAGE_MAX, FEAR_MAX, EXPLODE_DMG, MAX_LEVEL, STARTER,
    targetFor, mk, def, pick, shuffle, clamp, simulate, setRandom(f) { rnd = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SguardoRegole = API;
})(typeof window !== 'undefined' ? window : this);
