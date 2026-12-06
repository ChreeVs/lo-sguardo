/* ==========================================================================
   IL TERAPEUTA — Roguelite deckbuilder delle emozioni
   Regole (funzioni pure su uno stato G) + interfaccia DOM + Occhio Vivente
   ========================================================================== */

(function () {
  'use strict';

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* ========================================================================
     DATI — Emozioni, stati ibridi, crolli
     ======================================================================== */
  const EMO = ['sonno', 'allarme', 'malinconia'];
  const EMO_LABEL = { sonno: 'Sonno', allarme: 'Allarme', malinconia: 'Malinconia' };
  const EMO_STATE = { sonno: 'ASSONNATO', allarme: 'ALLARMATO', malinconia: 'MALINCONICO' };
  const EMO_MOOD = { sonno: 'sleepy', allarme: 'alarmed', malinconia: 'melancholic' };
  const THRESH = 4;
  const MAX_EMO = 10;

  const SINGLE_DESC = {
    sonno: 'La Calma resta tra un turno e l\'altro · peschi 1 carta in meno',
    allarme: 'I tuoi attacchi +50% · i danni che subisci +25%',
    malinconia: 'Ogni carta giocata versa una lacrima: +1 Lucidità'
  };
  const LUCID_DESC = 'Nessuna emozione domina: peschi 1 carta in più';

  const HYBRIDS = {
    'allarme+sonno': { id: 'paralisi', name: 'PARALISI', desc: 'Danni inflitti e subiti dimezzati' },
    'malinconia+sonno': { id: 'apatia', name: 'APATIA', desc: 'Ogni colpo subito −4 · i tuoi attacchi −2' },
    'allarme+malinconia': { id: 'angoscia', name: 'ANGOSCIA', desc: 'Attacchi +4 danni · ogni carta giocata ti costa 2 Lucidità' }
  };

  const CROLLO = {
    sonno: { name: 'Svenimento', desc: 'il prossimo turno hai 2 energia in meno' },
    allarme: { name: 'Attacco di panico', desc: 'subisci 8 danni che ignorano la Calma' },
    malinconia: { name: 'Pianto', desc: 'scarti tutta la mano (nel turno dell\'Ombra: il prossimo turno peschi 2 carte in meno)' }
  };

  /* ========================================================================
     DATI — Morfologie (personaggi)
     ======================================================================== */
  const MORPHS = {
    human: {
      name: 'Umano', hp: 60, eye: 'human', iris: 'cyan',
      passive: 'Empatia',
      desc: 'Equilibrato. Le ricompense offrono 4 carte invece di 3.',
      deck: ['fissare', 'fissare', 'fissare', 'fissare', 'respiro', 'respiro', 'respiro', 'respiro', 'sussulto', 'nodo']
    },
    reptile: {
      name: 'Rettile', hp: 54, eye: 'reptile', iris: 'hazel',
      passive: 'Sangue freddo',
      desc: 'Non prova Malinconia (niente lacrime, niente Pianto). Ogni colpo infligge +1 danno.',
      deck: ['fissare', 'fissare', 'fissare', 'fissare', 'respiro', 'respiro', 'respiro', 'respiro', 'sussulto', 'sussulto']
    },
    bionic: {
      name: 'Bionico', hp: 50, eye: 'bionic', iris: 'emerald',
      passive: 'Regolatore',
      desc: 'Una volta per turno puoi cliccare un indicatore per azzerare quell\'emozione.',
      deck: ['fissare', 'fissare', 'fissare', 'fissare', 'respiro', 'respiro', 'respiro', 'respiro', 'sussulto', 'battito']
    }
  };

  /* ========================================================================
     DATI — Carte (ricordi)
     ======================================================================== */
  // Anteprime numeriche dinamiche nel testo delle carte
  const D = (G, base) => `<span class="k-dmg">${G && G.mode === 'combat' ? R.calcOut(G, base) : base}</span>`;
  const C = (v) => `<span class="k-cal">${v}</span>`;
  const emoOf = (G, k) => (G && G.emo ? G.emo[k] : 0);

  const CARDS = {
    // --- Base
    fissare: { name: 'Fissare', cost: 1, rar: 'starter', type: 'Attacco', art: '( o )', tags: [],
      text: (G) => `Infliggi ${D(G, 6)} danni.`,
      play: (G) => R.attack(G, 6) },
    respiro: { name: 'Respiro', cost: 1, rar: 'starter', type: 'Difesa', art: '~ ~ ~', tags: [['sonno', 1]],
      text: () => `Ottieni ${C(5)} Calma.`,
      play: (G) => { R.calma(G, 5); R.emo(G, 'sonno', 1); } },
    sussulto: { name: 'Sussulto', cost: 1, rar: 'starter', type: 'Attacco', art: '(!!)', tags: [['allarme', 2]],
      text: (G) => `Infliggi ${D(G, 10)} danni.`,
      play: (G) => { R.attack(G, 10); R.emo(G, 'allarme', 2); } },
    nodo: { name: 'Nodo in gola', cost: 1, rar: 'starter', type: 'Difesa', art: '-@-', tags: [['malinconia', 2]],
      text: () => `Ottieni ${C(4)} Calma. Pesca 1 carta.`,
      play: (G) => { R.calma(G, 4); R.emo(G, 'malinconia', 2); R.draw(G, 1); } },

    // --- Comuni
    lampo: { name: 'Lampo di memoria', cost: 0, rar: 'common', type: 'Attacco', art: '\\ | /', tags: [['allarme', 1]],
      text: (G) => `Infliggi ${D(G, 4)} danni. Pesca 1 carta.`,
      play: (G) => { R.attack(G, 4); R.emo(G, 'allarme', 1); R.draw(G, 1); } },
    sbadiglio: { name: 'Sbadiglio', cost: 1, rar: 'common', type: 'Difesa', art: '( O )', tags: [['sonno', 3]],
      text: () => `Ottieni ${C(9)} Calma.`,
      play: (G) => { R.calma(G, 9); R.emo(G, 'sonno', 3); } },
    lacrima: { name: 'Lacrima', cost: 1, rar: 'common', type: 'Attacco', art: '  ,\n (_)', tags: [['malinconia', 2]],
      text: (G) => `Infliggi ${D(G, 5 + emoOf(G, 'malinconia'))} danni (5 + Malinconia).`,
      play: (G) => { R.attack(G, 5 + G.emo.malinconia); R.emo(G, 'malinconia', 2); R.fx('tear'); } },
    battito: { name: 'Battito di ciglia', cost: 0, rar: 'common', type: 'Difesa', art: '-.-', tags: [['neutral', 'più forte −3']],
      text: () => `Ottieni ${C(3)} Calma. La tua emozione più forte −3.`,
      play: (G) => { R.calma(G, 3); const k = R.strongest(G); if (k) R.emo(G, k, -3); R.fx('blink'); } },
    sorriso: { name: 'Sorriso forzato', cost: 0, rar: 'common', type: 'Abilità', art: '\\_/', tags: [['malinconia', -3], ['allarme', 1]],
      text: () => 'Pesca 1 carta.',
      play: (G) => { R.emo(G, 'malinconia', -3); R.emo(G, 'allarme', 1); R.draw(G, 1); } },
    malDolce: { name: 'Malinconia dolce', cost: 1, rar: 'common', type: 'Difesa', art: '~ * ~', tags: [['malinconia', 2]],
      text: () => `Ottieni ${C(8)} Calma.`,
      play: (G) => { R.calma(G, 8); R.emo(G, 'malinconia', 2); } },
    sogno: { name: 'Sogno', cost: 1, rar: 'common', type: 'Attacco', art: 'z Z z', tags: [['sonno', 2]],
      text: (G) => `Infliggi ${D(G, 6)} danni. Pesca 1 carta.`,
      play: (G) => { R.attack(G, 6); R.emo(G, 'sonno', 2); R.draw(G, 1); } },
    fiato: { name: 'Fiato corto', cost: 0, rar: 'common', type: 'Attacco', art: '>>>', tags: [['allarme', 2]],
      text: (G) => `Infliggi ${D(G, 5)} danni.`,
      play: (G) => { R.attack(G, 5); R.emo(G, 'allarme', 2); } },

    // --- Non comuni
    sguardoFisso: { name: 'Sguardo fisso', cost: 2, rar: 'uncommon', type: 'Attacco', art: '(( @ ))', tags: [],
      text: (G) => `Infliggi ${D(G, 16)} danni.`,
      play: (G) => R.attack(G, 16) },
    urlo: { name: 'Urlo', cost: 2, rar: 'uncommon', type: 'Attacco', art: ' /O\\ ', tags: [['allarme', 4]],
      text: (G) => `Infliggi ${D(G, 20)} danni.`,
      play: (G) => { R.attack(G, 20); R.emo(G, 'allarme', 4); } },
    ninna: { name: 'Ninna', cost: 1, rar: 'uncommon', type: 'Difesa', art: ' (  \n  ) ', tags: [['sonno', 1]],
      text: (G) => `Ottieni Calma pari a 3× Sonno${G && G.mode === 'combat' ? ` (ora ${C(3 * G.emo.sonno)})` : ''}.`,
      play: (G) => { R.calma(G, 3 * G.emo.sonno); R.emo(G, 'sonno', 1); } },
    infanzia: { name: 'Ricordo d\'infanzia', cost: 1, rar: 'uncommon', type: 'Abilità', art: '[^_^]', tags: [['malinconia', 2]], exhaust: true,
      text: () => 'Recuperi 7 Lucidità. Si consuma.',
      play: (G) => { R.heal(G, 7); R.emo(G, 'malinconia', 2); } },
    focus: { name: 'Focus', cost: 1, rar: 'uncommon', type: 'Abilità', art: '>(.)<', tags: [['allarme', 1]],
      text: () => 'Pesca 3 carte.',
      play: (G) => { R.emo(G, 'allarme', 1); R.draw(G, 3); } },
    rabbia: { name: 'Rabbia contenuta', cost: 1, rar: 'uncommon', type: 'Attacco', art: '#!#', tags: [['allarme', '→ 0']],
      text: (G) => `Infliggi 3× Allarme${G && G.mode === 'combat' ? ` (ora ${D(G, 3 * G.emo.allarme)})` : ''} danni. Allarme a 0.`,
      play: (G) => { R.attack(G, 3 * G.emo.allarme); R.emo(G, 'allarme', -MAX_EMO); } },
    accettazione: { name: 'Accettazione', cost: 1, rar: 'uncommon', type: 'Difesa', art: '( - )', tags: [['allarme', '→ 0']],
      text: (G) => `Ottieni Calma pari a 3× Allarme${G && G.mode === 'combat' ? ` (ora ${C(3 * G.emo.allarme)})` : ''}. Allarme a 0.`,
      play: (G) => { R.calma(G, 3 * G.emo.allarme); R.emo(G, 'allarme', -MAX_EMO); } },
    dormiveglia: { name: 'Dormiveglia', cost: 0, rar: 'uncommon', type: 'Abilità', art: '-_-', tags: [['sonno', 3]],
      text: () => 'Ottieni +1 energia.',
      play: (G) => { R.energy(G, 1); R.emo(G, 'sonno', 3); } },

    // --- Rare
    catarsi: { name: 'Catarsi', cost: 2, rar: 'rare', type: 'Attacco', art: '\\(*)/', tags: [['neutral', 'tutte → 0']], exhaust: true,
      text: (G) => `Infliggi 2× la somma delle emozioni${G && G.mode === 'combat' ? ` (ora ${D(G, 2 * R.emoSum(G))})` : ''}. Azzera tutte. Si consuma.`,
      play: (G) => { R.attack(G, 2 * R.emoSum(G)); EMO.forEach((k) => R.emo(G, k, -MAX_EMO)); } },
    iperv: { name: 'Ipervigilanza', cost: 2, rar: 'rare', type: 'Attacco', art: '@ @', tags: [['allarme', 3]],
      text: (G) => `Infliggi ${D(G, 8)} danni 2 volte.`,
      play: (G) => { R.attack(G, 8, 2); R.emo(G, 'allarme', 3); } },
    passato: { name: 'Sguardo al passato', cost: 1, rar: 'rare', type: 'Attacco', art: '<-( o', tags: [],
      text: (G) => `Infliggi ${D(G, 5)} danni 1 volta + 1 per ogni emozione attiva${G && G.mode === 'combat' ? ` (ora ${1 + R.active(G).length})` : ''}.`,
      play: (G) => R.attack(G, 5, 1 + R.active(G).length) },
    elaborazione: { name: 'Elaborazione', cost: 1, rar: 'rare', type: 'Difesa', art: '{ ~ }', tags: [['malinconia', '→ 0']],
      text: (G) => `Calma pari a 3× Malinconia${G && G.mode === 'combat' ? ` (ora ${C(3 * G.emo.malinconia)})` : ''}, recuperi 3 Lucidità. Malinconia a 0.`,
      play: (G) => { R.calma(G, 3 * G.emo.malinconia); R.heal(G, 3); R.emo(G, 'malinconia', -MAX_EMO); } },
    pupilla: { name: 'Pupilla dilatata', cost: 1, rar: 'rare', type: 'Abilità', art: '( O )', tags: [['allarme', 2]],
      text: () => 'Il prossimo attacco infligge danni doppi.',
      play: (G) => { G.pupilla = true; R.emo(G, 'allarme', 2); } },
    presenza: { name: 'Presenza', cost: 1, rar: 'rare', type: 'Abilità', art: '. o .', tags: [],
      text: () => 'Se sei Lucido: pesca 2 e +1 energia. Altrimenti: tutte le emozioni −2.',
      play: (G) => {
        if (R.isLucid(G)) { R.draw(G, 2); R.energy(G, 1); } else { EMO.forEach((k) => R.emo(G, k, -2)); }
      } }
  };

  const POOL = { common: [], uncommon: [], rare: [] };
  for (const [id, c] of Object.entries(CARDS)) {
    if (POOL[c.rar]) POOL[c.rar].push(id);
  }

  /* ========================================================================
     DATI — Nemici (le Ombre)
     ======================================================================== */
  const ENEMIES = {
    brusio: { tier: 'normal', name: 'Il Brusio', sub: 'Un pensiero che non smette di ronzare', hp: 28, color: '#c9b6ff',
      art: String.raw`
   .-~~~-.
 ((( ~~~ )))
((( ( z ) )))
 ((( ~~~ )))
   '-~~~-'`,
      intents: [{ atk: 6 }, { atk: 3, emo: { allarme: 3 } }, { atk: 8 }] },
    ninna: { tier: 'normal', name: 'La Ninnananna', sub: 'Ti culla verso il buio', hp: 30, color: '#8fa6ff',
      art: String.raw`
     _..._
   .' .-'
  /  /      z
  |  |    z
  \  '.  Z
   '._ '-..`,
      intents: [{ emo: { sonno: 3 }, block: 6 }, { atk: 7 }, { atk: 4, heal: 5 }] },
    pagliaccio: { tier: 'normal', name: 'Il Pagliaccio Triste', sub: 'Ride solo quando piangi', hp: 32, color: '#6fd0e8',
      art: String.raw`
   .-""""-.
  / ;    ; \
 |  '    '  |
 |   .--.   |
  \ /    \ /
   '-....-'`,
      intents: [{ atk: 4, emo: { malinconia: 3 } }, { atk: 9 }, { block: 8, atk: 5 }] },
    specchio: { tier: 'normal', name: 'Lo Specchio', sub: 'Ti restituisce ciò che provi, amplificato', hp: 34, color: '#e8e8f0',
      art: String.raw`
  .--------.
  |\      /|
  | \    / |
  |  >  <  |
  | /    \ |
  '--------'`,
      intents: [{ atk: 5, mirror: 2 }, { atk: 10 }, { block: 10, mirror: 2 }] },
    folla: { tier: 'elite', name: 'La Folla', sub: 'Cento occhi che ti giudicano', hp: 52, color: '#ff9a8a',
      art: String.raw`
 o  o   o  o   o
   o  o   o  o
 o   o  o   o  o
   o  o   o  o
 o  o   o  o   o`,
      intents: [{ atk: 3, times: 4 }, { emo: { allarme: 4 }, block: 8 }, { atk: 15 }] },
    annegato: { tier: 'elite', name: 'Il Ricordo Annegato', sub: 'Riaffiora sempre', hp: 56, color: '#6fd0e8',
      art: String.raw`
 ~~~~~~~~~~~~~~~~
  ~~ ( x _ x ) ~~
 ~~~~~~~~~~~~~~~~
     °  o  °
  ~~~~~~~~~~~~~~`,
      intents: [{ atk: 6, emo: { malinconia: 4 } }, { atk: 16 }, { block: 12, heal: 6 }] },
    palpebra: { tier: 'boss', name: 'La Palpebra', sub: 'Vuole che tu chiuda gli occhi. Per sempre.', hp: 105, color: '#e3c27d',
      art: String.raw`
   _____________________
  /\/\/\/\/\/\/\/\/\/\/\/\
 (  ===================  )
  \_____________________/
   ' ' ' ' ' ' ' ' ' ' '`,
      intents: [{ block: 14, emo: { sonno: 4 } }, { atk: 13 }, { atk: 5, times: 3 }, { emo: { sonno: 3, allarme: 3 }, block: 6 }, { atk: 20 }] }
  };

  const NODE_TYPES = {
    seduta: { name: 'Seduta', desc: 'Affronta un\'Ombra. Ricompensa: un nuovo ricordo.', art: '  .-.\n ( ? )\n  \'-\'' },
    incubo: { name: 'Incubo', desc: 'Un\'Ombra più forte. Ricordi rari e +8 Lucidità.', art: ' /\\_/\\\n( >!< )\n \\___/' },
    riposo: { name: 'Riposo', desc: 'Recupera il 30% di Lucidità o dimentica una carta.', art: '  z Z\n (-_-)\n /___\\' },
    ricordo: { name: 'Ricordo', desc: 'Qualcosa riaffiora dal passato. Scegli cosa farne.', art: '  ___\n |~~~|\n |___|' },
    boss: { name: 'La Palpebra', desc: 'L\'ultima seduta. Tieni gli occhi aperti.', art: ' _____\n(=====)\n \\___/' }
  };

  const TOTAL_STEPS = 8;

  /* ========================================================================
     REGOLE — funzioni pure su G (l'interfaccia passa per R.fx)
     ======================================================================== */
  let uidCounter = 1;
  const mkCard = (id) => ({ uid: uidCounter++, id });

  const R = {
    fxHandler: null,
    fx(kind, ...args) {
      if (typeof R.fxHandler === 'function') R.fxHandler(kind, ...args);
    },
    log(G, msg) {
      G.log.unshift(msg);
      if (G.log.length > 9) G.log.length = 9;
    },

    // ---- Emozioni
    active(G) { return EMO.filter((k) => G.emo[k] >= THRESH); },
    has(G, k) { return G.emo[k] >= THRESH; },
    isLucid(G) { return R.active(G).length === 0; },
    emoSum(G) { return EMO.reduce((s, k) => s + G.emo[k], 0); },
    strongest(G) {
      let best = null;
      for (const k of EMO) if (G.emo[k] > 0 && (!best || G.emo[k] > G.emo[best])) best = k;
      return best;
    },
    hybrid(G) {
      const a = R.active(G);
      if (a.length < 2) return null;
      const top = a.slice().sort((x, y) => G.emo[y] - G.emo[x]).slice(0, 2).sort();
      return HYBRIDS[top.join('+')] || null;
    },
    hybridId(G) {
      const h = R.hybrid(G);
      return h ? h.id : null;
    },
    emo(G, k, v) {
      if (v > 0 && G.morph === 'reptile' && k === 'malinconia') return;
      const before = G.emo[k];
      G.emo[k] = clamp(before + v, 0, MAX_EMO);
      if (G.emo[k] !== before) R.fx('emo', k, G.emo[k] - before);
      if (G.emo[k] >= MAX_EMO && before < MAX_EMO) R.crollo(G, k);
    },
    crollo(G, k) {
      G.emo[k] = 3;
      const c = CROLLO[k];
      R.log(G, `CROLLO! ${c.name}: ${c.desc}.`);
      R.fx('crollo', k);
      if (k === 'sonno') G.faint = 2;
      else if (k === 'allarme') R.playerHit(G, 8, true);
      else if (k === 'malinconia') {
        if (G.phase === 'player') { G.discard.push(...G.hand); G.hand = []; } else G.weep = true;
      }
    },

    // ---- Danni
    calcOut(G, base) {
      let d = base;
      const h = R.hybridId(G);
      if (G.morph === 'reptile') d += 1;
      if (h === 'angoscia') d += 4;
      if (h === 'apatia') d -= 2;
      if (R.has(G, 'allarme')) d = Math.floor(d * 1.5);
      if (h === 'paralisi') d = Math.floor(d / 2);
      if (G.pupilla) d *= 2;
      return Math.max(0, d);
    },
    calcIn(G, base) {
      let d = base;
      const h = R.hybridId(G);
      if (R.has(G, 'allarme')) d = Math.ceil(d * 1.25);
      if (h === 'paralisi') d = Math.floor(d / 2);
      if (h === 'apatia') d -= 4;
      return Math.max(0, d);
    },
    attack(G, base, times = 1) {
      const e = G.enemy;
      for (let i = 0; i < times; i++) {
        if (!e || e.hp <= 0) break;
        let d = R.calcOut(G, base);
        const absorbed = Math.min(e.block, d);
        e.block -= absorbed;
        d -= absorbed;
        e.hp = Math.max(0, e.hp - d);
        R.fx('enemyHit', d, absorbed);
      }
      G.pupilla = false;
    },
    playerHit(G, d, pierce = false) {
      if (d <= 0) return;
      let rest = d;
      if (!pierce) {
        const absorbed = Math.min(G.calma, rest);
        G.calma -= absorbed;
        rest -= absorbed;
      }
      G.hp = Math.max(0, G.hp - rest);
      R.fx('playerHit', rest, d - rest);
    },
    calma(G, v) {
      if (v <= 0) return;
      G.calma += v;
      R.fx('calma', v);
    },
    heal(G, v) {
      const before = G.hp;
      G.hp = Math.min(G.hpMax, G.hp + v);
      if (G.hp > before) R.fx('heal', G.hp - before);
    },
    energy(G, v) { G.energy += v; },
    draw(G, n) {
      for (let i = 0; i < n; i++) {
        if (G.hand.length >= 10) break;
        if (G.drawPile.length === 0) {
          if (G.discard.length === 0) break;
          G.drawPile = shuffle(G.discard);
          G.discard = [];
        }
        G.hand.push(G.drawPile.pop());
      }
    },

    // ---- Run e mappa
    newRun(morph) {
      const m = MORPHS[morph];
      const G = {
        morph, hpMax: m.hp, hp: m.hp,
        deck: m.deck.map(mkCard),
        step: 1, mode: 'map', options: [],
        emo: { sonno: 0, allarme: 0, malinconia: 0 },
        enemy: null, hand: [], drawPile: [], discard: [], exhausted: [],
        energy: 0, calma: 0, turn: 0, faint: 0, weep: false, pupilla: false, regUsed: false,
        phase: 'none', nodeKind: null, lastEnemy: null,
        reward: null, log: [], result: null, stats: { turns: 0, cards: 0 }
      };
      R.makeOptions(G);
      return G;
    },
    makeOptions(G) {
      if (G.step >= TOTAL_STEPS) { G.options = ['boss']; return; }
      if (G.step === 1) { G.options = ['seduta', 'seduta']; return; }
      const weights = { seduta: 45, incubo: G.step >= 3 ? 22 : 0, riposo: G.step >= 3 ? 18 : 0, ricordo: 15 };
      const opts = [];
      // Almeno una seduta come scelta "sicura" nei primi passi
      while (opts.length < 2) {
        const total = Object.values(weights).reduce((a, b) => a + b, 0);
        let r = Math.random() * total;
        let chosen = 'seduta';
        for (const [k, w] of Object.entries(weights)) {
          if (r < w) { chosen = k; break; }
          r -= w;
        }
        if (!opts.includes(chosen) || chosen === 'seduta') opts.push(chosen);
      }
      if (opts[0] === opts[1] && opts[0] !== 'seduta') opts[1] = 'seduta';
      G.options = opts;
    },
    chooseNode(G, kind) {
      G.nodeKind = kind;
      if (kind === 'seduta' || kind === 'incubo' || kind === 'boss') {
        const tier = kind === 'seduta' ? 'normal' : kind === 'incubo' ? 'elite' : 'boss';
        const ids = Object.keys(ENEMIES).filter((id) => ENEMIES[id].tier === tier && id !== G.lastEnemy);
        const id = pick(ids.length ? ids : Object.keys(ENEMIES).filter((x) => ENEMIES[x].tier === tier));
        R.startCombat(G, id);
      } else if (kind === 'riposo') {
        G.mode = 'rest';
      } else if (kind === 'ricordo') {
        G.mode = 'event';
        G.eventCard = R.rollCards(G, 'rare', 1)[0];
      }
    },
    nextStep(G) {
      G.step++;
      G.mode = 'map';
      G.reward = null;
      R.makeOptions(G);
    },

    // ---- Combattimento
    startCombat(G, enemyId) {
      const def = ENEMIES[enemyId];
      const scale = def.tier === 'boss' ? 1 : 1 + 0.07 * (G.step - 1);
      const atkScale = def.tier === 'boss' ? 1 : 1 + 0.05 * (G.step - 1);
      G.lastEnemy = enemyId;
      G.enemy = {
        id: enemyId, name: def.name, sub: def.sub, art: def.art, color: def.color, tier: def.tier,
        hpMax: Math.round(def.hp * scale), hp: Math.round(def.hp * scale), block: 0, ii: 0,
        intents: def.intents.map((it) => Object.assign({}, it, it.atk ? { atk: Math.round(it.atk * atkScale) } : {}))
      };
      G.mode = 'combat';
      G.emo = { sonno: 0, allarme: 0, malinconia: 0 };
      G.drawPile = shuffle(G.deck.slice());
      G.hand = []; G.discard = []; G.exhausted = [];
      G.calma = 0; G.turn = 0; G.faint = 0; G.weep = false; G.pupilla = false;
      R.log(G, `Seduta: ${def.name}.`);
      R.startTurn(G);
    },
    intent(G) {
      const e = G.enemy;
      return e.intents[e.ii % e.intents.length];
    },
    startTurn(G) {
      G.turn++;
      G.stats.turns++;
      const keepCalma = R.has(G, 'sonno');
      if (G.turn > 1) EMO.forEach((k) => { if (G.emo[k] > 0) G.emo[k]--; });
      if (!keepCalma) G.calma = 0;
      G.energy = Math.max(0, 3 - (G.faint || 0));
      G.faint = 0;
      G.regUsed = false;
      let n = 5;
      if (R.isLucid(G)) n++;
      if (R.has(G, 'sonno')) n--;
      if (G.weep) { n -= 2; G.weep = false; }
      R.draw(G, n);
      G.phase = 'player';
    },
    canPlay(G, i) {
      const c = G.hand[i];
      return G.mode === 'combat' && G.phase === 'player' && c && CARDS[c.id].cost <= G.energy;
    },
    playCard(G, i) {
      if (!R.canPlay(G, i)) return false;
      const card = G.hand.splice(i, 1)[0];
      const def = CARDS[card.id];
      G.energy -= def.cost;
      G.stats.cards++;
      def.play(G);
      if (R.has(G, 'malinconia')) { R.heal(G, 1); R.fx('tear'); }
      if (R.hybridId(G) === 'angoscia') R.playerHit(G, 2, true);
      (def.exhaust ? G.exhausted : G.discard).push(card);
      R.checkEnd(G);
      return true;
    },
    regulate(G, k) {
      if (G.morph !== 'bionic' || G.regUsed || G.phase !== 'player' || G.emo[k] === 0) return false;
      G.regUsed = true;
      R.emo(G, k, -MAX_EMO);
      R.log(G, `Regolatore: ${EMO_LABEL[k]} azzerato.`);
      return true;
    },
    endPlayerTurn(G) {
      if (G.phase !== 'player') return false;
      G.discard.push(...G.hand);
      G.hand = [];
      G.phase = 'enemy';
      return true;
    },
    enemyAct(G) {
      const e = G.enemy;
      const it = R.intent(G);
      e.block = 0;
      if (it.block) e.block += it.block;
      if (it.heal) e.hp = Math.min(e.hpMax, e.hp + it.heal);
      if (it.emo) for (const [k, v] of Object.entries(it.emo)) R.emo(G, k, v);
      if (it.mirror) R.emo(G, R.strongest(G) || 'allarme', it.mirror);
      if (it.atk) {
        const times = it.times || 1;
        for (let i = 0; i < times && G.hp > 0; i++) R.playerHit(G, R.calcIn(G, it.atk));
      }
      e.ii++;
      R.checkEnd(G);
      if (G.mode === 'combat') R.startTurn(G);
    },
    checkEnd(G) {
      if (G.mode !== 'combat') return;
      if (G.hp <= 0) {
        G.mode = 'over';
        G.result = 'lose';
        G.phase = 'none';
        R.log(G, 'Hai perso la Lucidità.');
        return;
      }
      if (G.enemy.hp <= 0) {
        G.phase = 'none';
        R.log(G, `${G.enemy.name} si dissolve.`);
        if (G.enemy.tier === 'boss') {
          G.mode = 'over';
          G.result = 'win';
          return;
        }
        if (G.enemy.tier === 'elite') R.heal(G, 8);
        G.mode = 'reward';
        const n = G.morph === 'human' ? 4 : 3;
        G.reward = R.rollCards(G, G.enemy.tier === 'elite' ? 'elite' : 'normal', n);
      }
    },
    rollCards(G, kind, n) {
      const out = [];
      let guard = 0;
      while (out.length < n && guard++ < 200) {
        const r = Math.random();
        let rar;
        if (kind === 'rare') rar = 'rare';
        else if (kind === 'elite') rar = r < 0.4 ? 'rare' : 'uncommon';
        else rar = r < 0.07 ? 'rare' : r < 0.42 ? 'uncommon' : 'common';
        const id = pick(POOL[rar]);
        if (G.morph === 'reptile' && (id === 'elaborazione' || id === 'lacrima')) continue;
        if (!out.includes(id)) out.push(id);
      }
      return out;
    },
    takeCard(G, id) {
      if (id) G.deck.push(mkCard(id));
    },
    removeCard(G, uid) {
      if (G.deck.length <= 5) return false;
      const i = G.deck.findIndex((c) => c.uid === uid);
      if (i >= 0) G.deck.splice(i, 1);
      return i >= 0;
    }
  };

  /* ========================================================================
     SIMULAZIONE — prova automatica di molte run (per bilanciamento e bug)
     ======================================================================== */
  function simulate(runs = 200, policy = 'greedy') {
    const saveFx = R.fxHandler;
    R.fxHandler = null;
    const res = { runs, wins: 0, deaths: {}, avgStep: 0, errors: [], longest: 0, byMorph: {} };
    for (let r = 0; r < runs; r++) {
      const G = R.newRun(pick(Object.keys(MORPHS)));
      try {
        let safety = 0;
        while (G.mode !== 'over' && safety++ < 5000) {
          if (G.mode === 'map') R.chooseNode(G, pick(G.options));
          else if (G.mode === 'rest') { if (G.hp < G.hpMax * 0.7) R.heal(G, Math.round(G.hpMax * 0.3)); R.nextStep(G); }
          else if (G.mode === 'event') { R.takeCard(G, G.eventCard); R.nextStep(G); }
          else if (G.mode === 'reward') { R.takeCard(G, Math.random() < 0.8 ? pick(G.reward) : null); R.nextStep(G); }
          else if (G.mode === 'combat') {
            if (G.turn > 80) throw new Error('combattimento infinito contro ' + G.enemy.id);
            let played = true;
            while (played && G.mode === 'combat' && G.phase === 'player') {
              played = false;
              const order = G.hand.map((c, i) => i);
              if (policy === 'greedy') order.sort((a, b) => (CARDS[G.hand[b].id].type === 'Attacco') - (CARDS[G.hand[a].id].type === 'Attacco'));
              else shuffle(order);
              for (const i of order) {
                if (R.canPlay(G, i)) { R.playCard(G, i); played = true; break; }
              }
            }
            if (G.mode === 'combat') { R.endPlayerTurn(G); R.enemyAct(G); }
            G.stats.maxTurn = Math.max(G.stats.maxTurn || 0, G.turn);
          }
          for (const v of [G.hp, G.energy, G.calma, G.emo.sonno, G.emo.allarme, G.emo.malinconia]) {
            if (!Number.isFinite(v)) throw new Error('valore non finito');
          }
        }
        if (safety >= 5000) throw new Error('run bloccata in ' + G.mode);
      } catch (err) {
        res.errors.push(String(err.message || err));
      }
      if (G.result === 'win') res.wins++;
      else if (G.enemy) res.deaths[`${G.step}:${G.enemy.id}`] = (res.deaths[`${G.step}:${G.enemy.id}`] || 0) + 1;
      res.avgStep += G.step / runs;
      res.longest = Math.max(res.longest, G.stats.maxTurn || 0);
      const bm = res.byMorph[G.morph] || (res.byMorph[G.morph] = { runs: 0, wins: 0 });
      bm.runs++; if (G.result === 'win') bm.wins++;
    }
    R.fxHandler = saveFx;
    return res;
  }

  /* ========================================================================
     OCCHIO — sottoclasse che fonde le emozioni in palpebre e pupilla
     ======================================================================== */
  const A = window.AsciiAtelier || {};
  const hasEye = !!(A.AsciiEngine && A.Scenes && A.Scenes.EyeScene);

  let TherapyEye = null;
  if (hasEye) {
    TherapyEye = class extends A.Scenes.EyeScene {
      constructor() {
        super();
        this.emo = { sonno: 0, allarme: 0, malinconia: 0 };
        this.mix = { open: 1, droop: 0, tilt: 0, men: 0 };
      }
      update(dt, t, pointer, config) {
        super.update(dt, t, pointer, config);
        const w = (k) => clamp(this.emo[k] / 7, 0, 1);
        const s = w('sonno');
        const a = w('allarme');
        const m = w('malinconia');
        const target = {
          // In Paralisi il sonno vince sulle palpebre, l'allarme resta nel tremore
          open: 1 - 0.40 * s + 0.30 * a * (1 - 0.8 * s) - 0.12 * m,
          droop: 0.21 * s - 0.085 * a + 0.065 * m,
          tilt: 0.095 * m,
          men: m
        };
        const k = 1 - Math.exp(-4.5 * dt);
        for (const key of Object.keys(this.mix)) this.mix[key] += (target[key] - this.mix[key]) * k;
        this.lidOpenMult = this.mix.open;
        this.lidDroopTop = this.mix.droop;
        this.lidSadTilt = this.mix.tilt;
        this.meniscusBoost = this.mix.men;
      }
    };
  }

  /* ========================================================================
     INTERFACCIA
     ======================================================================== */
  const $ = (id) => document.getElementById(id);
  const el = {
    stats: $('t-stats'), state: $('t-state'), meters: $('t-meters'), right: $('t-right'),
    energy: $('t-energy'), hand: $('t-hand'), end: $('btn-end'), piles: $('t-piles'),
    log: $('t-log'), modal: $('t-modal'), box: $('t-modal-box'),
    eyeWrap: $('eye-wrap'), eyeOut: $('eye-out'), probe: $('font-probe'), floatP: $('float-player'),
    btnDeck: $('btn-deck'), btnAudio: $('btn-audio'), btnHelp: $('btn-help'), led: $('audio-led')
  };

  let G = null;
  let busy = false;
  let selectedMorph = 'human';

  const engine = hasEye ? new A.AsciiEngine() : null;
  const eye = hasEye ? new TherapyEye() : null;
  const synth = A.EyeSynth ? new A.EyeSynth() : null;
  const eyeConfig = { eyeMorph: 'human', eyeMood: 'alert', gazeMode: 'cursor', pupilSize: 0.40 };
  const pointer = { nx: 0, ny: 0, active: false, lastMove: -10 };
  let simTime = 0;

  if (eye && synth) {
    eye.onBlink = () => synth.playBlinkSound(eyeConfig.eyeMorph);
    eye.onTearDetach = () => synth.playTearDropSound();
  }

  // ---- Helpers HTML
  function tagHtml([k, v]) {
    const txt = typeof v === 'number' ? `${v > 0 ? '+' : ''}${v} ${EMO_LABEL[k]}` : (k === 'neutral' ? v : `${EMO_LABEL[k]} ${v}`);
    return `<span class="tag ${k}">${txt}</span>`;
  }

  function cardHtml(id, opts = {}) {
    const c = CARDS[id];
    const cls = ['card', c.rar === 'rare' ? 'rare' : c.rar === 'uncommon' ? 'uncommon' : ''];
    if (opts.cls) cls.push(opts.cls);
    const data = opts.data ? ` ${opts.data}` : '';
    return `<div class="${cls.join(' ')}"${data}>
      <div class="card-cost">${c.cost}</div>
      <div class="card-type">${c.type.toUpperCase()}${c.exhaust ? ' · SI CONSUMA' : ''}</div>
      <div class="card-name">${c.name}</div>
      <div class="card-art">${escapeHtml(c.art)}</div>
      <div class="card-text">${c.text(opts.G || null)}</div>
      <div class="card-tags">${c.tags.map(tagHtml).join('')}</div>
    </div>`;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function intentHtml(it) {
    const parts = [];
    if (it.atk) {
      const d = R.calcIn(G, it.atk);
      parts.push(`<span class="k-dmg">⚔ ${d}${it.times > 1 ? '×' + it.times : ''}</span>`);
    }
    if (it.block) parts.push(`<span class="k-cal">⛨ ${it.block}</span>`);
    if (it.heal) parts.push(`<span class="k-cal">✚ ${it.heal}</span>`);
    if (it.emo) for (const [k, v] of Object.entries(it.emo)) parts.push(`<span class="tag ${k}">+${v} ${EMO_LABEL[k]}</span>`);
    if (it.mirror) parts.push(`<span class="tag neutral">◐ +${it.mirror} alla tua emozione più forte</span>`);
    return `<div class="intent"><span class="lbl">INTENZIONE</span>${parts.join(' ')}</div>`;
  }

  // ---- Render principale
  function render() {
    renderStats();
    renderMind();
    renderRight();
    renderBottom();
    renderLog();
    renderModal();
  }

  function renderStats() {
    if (!G) { el.stats.innerHTML = ''; return; }
    const m = MORPHS[G.morph];
    const parts = [
      `Lucidità <b>${G.hp}/${G.hpMax}</b>`,
      `Seduta <b>${Math.min(G.step, TOTAL_STEPS)}/${TOTAL_STEPS}</b>`,
      `Mazzo <b>${G.deck.length}</b>`,
      `Forma <b>${m.name}</b> · ${m.passive}`
    ];
    if (G.mode === 'combat') parts.splice(1, 0, `Calma <b style="color:var(--c-calma)">${G.calma}</b>`);
    el.stats.innerHTML = parts.map((p) => `<span>${p}</span>`).join('');
  }

  function renderMind() {
    if (!G || G.mode !== 'combat') {
      el.state.innerHTML = G ? '<strong>IN ATTESA</strong><small>Le emozioni si azzerano a ogni seduta</small>' : '';
      el.meters.innerHTML = '';
      return;
    }
    const h = R.hybrid(G);
    const act = R.active(G);
    let html;
    if (h) {
      const names = act.map((k) => EMO_STATE[k]).join(' + ');
      html = `<strong style="color:#ffd27a">${h.name}</strong> <span style="color:var(--hud-muted)">(${names})</span><small>${h.desc} · più gli effetti dei singoli stati</small>`;
    } else if (act.length === 1) {
      const k = act[0];
      html = `<strong style="color:var(--c-${k})">${EMO_STATE[k]}</strong><small>${SINGLE_DESC[k]}</small>`;
    } else {
      html = `<strong>LUCIDO</strong><small>${LUCID_DESC}</small>`;
    }
    if (G.pupilla) html += '<small style="color:#ffd27a">Pupilla dilatata: il prossimo attacco fa danni doppi</small>';
    el.state.innerHTML = html;

    const canReg = G.morph === 'bionic' && !G.regUsed && G.phase === 'player';
    el.meters.innerHTML = EMO.map((k) => {
      const v = G.emo[k];
      let cells = '';
      for (let i = 0; i < MAX_EMO; i++) {
        const cls = [i < v ? 'on' : '', i === THRESH - 1 ? 'th' : '', i === MAX_EMO - 1 && v >= 8 ? 'danger' : ''].join(' ');
        cells += `<i class="${cls}"></i>`;
      }
      const clickable = canReg && v > 0;
      const title = `${EMO_LABEL[k]}: attiva da ${THRESH}. A ${MAX_EMO}: ${CROLLO[k].name} (${CROLLO[k].desc}).${clickable ? ' Clic: azzera (Regolatore).' : ''}`;
      return `<div class="meter ${v >= THRESH ? 'active' : ''} ${clickable ? 'clickable' : ''}" data-emo="${k}" style="--mc:var(--c-${k})" title="${title}">
        <div class="meter-head"><span>${EMO_LABEL[k].toUpperCase()}</span><span>${v}/${MAX_EMO}</span></div>
        <div class="meter-bar">${cells}</div>
      </div>`;
    }).join('');
  }

  function renderRight() {
    if (!G) { el.right.innerHTML = ''; return; }
    if (G.mode === 'combat' || (G.mode === 'over' && G.enemy) || G.mode === 'reward') {
      const e = G.enemy;
      const pct = (100 * e.hp) / e.hpMax;
      const tierLbl = e.tier === 'boss' ? 'OMBRA PRIMARIA' : e.tier === 'elite' ? 'INCUBO' : 'OMBRA';
      el.right.innerHTML = `<div class="enemy" id="enemy" style="--ec:${e.color}">
        ${e.block > 0 ? `<div class="block-badge">⛨ ${e.block}</div>` : ''}
        <div class="card-type">${tierLbl}</div>
        <div class="enemy-name">${e.name}</div>
        <div class="enemy-sub">${e.sub}</div>
        <div class="enemy-art">${escapeHtml(e.art.replace(/^\n/, ''))}</div>
        <div class="hp"><i style="width:${pct}%"></i><span>${e.hp} / ${e.hpMax}</span></div>
        ${G.mode === 'combat' ? intentHtml(R.intent(G)) : ''}
        <div class="t-float-layer" id="float-enemy"></div>
      </div>`;
      return;
    }
    if (G.mode === 'map') {
      let track = '';
      for (let i = 1; i <= TOTAL_STEPS; i++) {
        track += `<span class="${i < G.step ? 'done' : i === G.step ? 'now' : ''}">${i === TOTAL_STEPS ? '◉' : i}</span>`;
      }
      const doors = G.options.map((k, i) => {
        const n = NODE_TYPES[k];
        return `<button class="door" type="button" data-node="${i}"><pre>${escapeHtml(n.art)}</pre><h3>${n.name}</h3><p>${n.desc}</p></button>`;
      }).join('');
      el.right.innerHTML = `<h2 class="map-title">Dove guarda l'occhio?</h2>
        <div class="map-sub">Scegli la prossima porta della mente</div>
        <div class="map-track">${track}</div>
        <div class="doors">${doors}</div>`;
      return;
    }
    el.right.innerHTML = '';
  }

  function renderBottom() {
    const inCombat = G && G.mode === 'combat';
    el.end.disabled = !inCombat || G.phase !== 'player' || busy;
    el.energy.classList.toggle('hidden', !inCombat);
    el.piles.classList.toggle('hidden', !inCombat);
    el.end.classList.toggle('hidden', !inCombat);
    if (!inCombat) { el.hand.innerHTML = ''; return; }

    const maxE = 3;
    el.energy.innerHTML = `<div>${G.energy}<small>/${maxE}</small></div>`;
    el.energy.classList.toggle('empty', G.energy === 0);
    el.piles.innerHTML = `Pesca ${G.drawPile.length} · Scarti ${G.discard.length}${G.exhausted.length ? ` · Consumate ${G.exhausted.length}` : ''}`;
    el.hand.innerHTML = G.hand.map((c, i) => cardHtml(c.id, {
      G, cls: R.canPlay(G, i) && !busy ? '' : 'unplayable', data: `data-hand="${i}"`
    })).join('');
    // Ventaglio: sovrappone le carte quando la mano non entra in larghezza
    const n = G.hand.length;
    const first = el.hand.firstElementChild;
    if (n > 1 && first) {
      const cw = first.offsetWidth;
      const avail = el.hand.clientWidth - 8;
      const gap = Math.min(-12, (avail - n * cw) / (n - 1));
      el.hand.style.setProperty('--ov', `${gap / 2}px`);
    }
  }

  function renderLog() {
    el.log.innerHTML = G ? G.log.slice(0, 6).map((m) => `<div>${escapeHtml(m)}</div>`).join('') : '';
  }

  // ---- Finestre modali
  let modalKind = null;
  function openModal(kind) { modalKind = kind; renderModal(); }
  function closeModal() { modalKind = null; renderModal(); }

  function renderModal() {
    let kind = modalKind;
    if (!kind && !G) kind = 'title';
    if (!kind && G) {
      if (G.mode === 'reward') kind = 'reward';
      else if (G.mode === 'rest') kind = 'rest';
      else if (G.mode === 'event') kind = 'event';
      else if (G.mode === 'over') kind = 'over';
    }
    el.modal.classList.toggle('hidden', !kind);
    if (!kind) return;
    const box = el.box;

    if (kind === 'title') {
      box.innerHTML = `<h2>Il Terapeuta</h2>
        <p>Otto sedute nella mente di un occhio. Le tue carte sono ricordi, e ogni ricordo smuove un'emozione.</p>
        <div class="row">${Object.entries(MORPHS).map(([id, m]) => `
          <button class="morph ${id === selectedMorph ? 'sel' : ''}" type="button" data-morph="${id}">
            <h3>${m.name}</h3><div class="hpinfo">Lucidità ${m.hp} · ${m.passive}</div><p>${m.desc}</p>
          </button>`).join('')}</div>
        <div class="btn-row"><button class="t-btn" type="button" data-act="help">Regole</button><button class="t-btn primary" type="button" data-act="start">Inizia la terapia</button></div>`;
    } else if (kind === 'reward') {
      box.innerHTML = `<h2>Un ricordo riaffiora</h2><p>Aggiungine uno al mazzo, o lascialo andare.</p>
        <div class="row">${G.reward.map((id) => cardHtml(id, { cls: 'static pick', data: `data-take="${id}"` })).join('')}</div>
        <div class="btn-row"><button class="t-btn" type="button" data-act="skip">Lascia andare</button></div>`;
    } else if (kind === 'rest') {
      const heal = Math.round(G.hpMax * 0.3);
      box.innerHTML = `<h2>Riposo</h2><p>L'occhio si chiude, finalmente. Cosa fai?</p>
        <div class="btn-row"><button class="t-btn primary" type="button" data-act="rest-heal">Dormi: +${heal} Lucidità</button>
        <button class="t-btn" type="button" data-act="rest-remove" ${G.deck.length <= 5 ? 'disabled' : ''}>Dimentica una carta</button></div>`;
    } else if (kind === 'remove') {
      box.innerHTML = `<h2>Dimentica un ricordo</h2><p>La carta verrà tolta dal mazzo per sempre.</p>
        <div class="row">${G.deck.map((c) => cardHtml(c.id, { cls: 'static pick', data: `data-remove="${c.uid}"` })).join('')}</div>
        <div class="btn-row"><button class="t-btn" type="button" data-act="back-rest">Indietro</button></div>`;
    } else if (kind === 'event') {
      box.innerHTML = `<h2>Una fotografia sbiadita</h2><p>Riconosci un volto. Fa male, ma è tuo.</p>
        <div class="row">${cardHtml(G.eventCard, { cls: 'static' })}</div>
        <div class="btn-row">
          <button class="t-btn primary" type="button" data-act="ev-card">Tienila (ricordo raro)</button>
          <button class="t-btn" type="button" data-act="ev-hp">Strappala: +6 Lucidità massima</button>
        </div>`;
    } else if (kind === 'over') {
      const win = G.result === 'win';
      box.innerHTML = `<h2>${win ? 'Gli occhi restano aperti' : 'L\'occhio si chiude'}</h2>
        <p>${win ? 'La Palpebra si ritira. Hai concluso la terapia.' : `Sei arrivato alla seduta ${G.step} di ${TOTAL_STEPS}.`}
        Turni giocati: ${G.stats.turns} · Carte giocate: ${G.stats.cards}</p>
        <div class="btn-row"><button class="t-btn primary" type="button" data-act="restart">Nuova terapia</button></div>`;
    } else if (kind === 'deck') {
      const ids = G ? G.deck.map((c) => c.id).sort() : [];
      box.innerHTML = `<h2>Il tuo mazzo</h2><p>${ids.length} ricordi</p>
        <div class="row">${ids.map((id) => cardHtml(id, { cls: 'static' })).join('')}</div>
        <div class="btn-row"><button class="t-btn" type="button" data-act="close">Chiudi</button></div>`;
    } else if (kind === 'help') {
      box.innerHTML = `<h2>Regole</h2><div class="rules">
        <p>Ogni turno hai <b>3 energia</b> e peschi 5 carte. Le carte infliggono danni all'Ombra, danno <b>Calma</b> (assorbe i danni, svanisce a fine turno) e spostano le tre <b>emozioni</b> dell'occhio. A inizio turno ogni emozione cala di 1.</p>
        <h3>Stati</h3>
        <table>
          <tr><td><b>Lucido</b></td><td>nessuna emozione a ${THRESH}+</td><td>${LUCID_DESC}</td></tr>
          <tr><td style="color:var(--c-sonno)"><b>Assonnato</b></td><td>Sonno ${THRESH}+</td><td>${SINGLE_DESC.sonno}</td></tr>
          <tr><td style="color:var(--c-allarme)"><b>Allarmato</b></td><td>Allarme ${THRESH}+</td><td>${SINGLE_DESC.allarme}</td></tr>
          <tr><td style="color:var(--c-malinconia)"><b>Malinconico</b></td><td>Malinconia ${THRESH}+</td><td>${SINGLE_DESC.malinconia}</td></tr>
        </table>
        <h3>Stati ibridi (due emozioni attive insieme)</h3>
        <table>
          <tr><td><b>Paralisi</b></td><td>Sonno + Allarme</td><td>${HYBRIDS['allarme+sonno'].desc}</td></tr>
          <tr><td><b>Apatia</b></td><td>Sonno + Malinconia</td><td>${HYBRIDS['malinconia+sonno'].desc}</td></tr>
          <tr><td><b>Angoscia</b></td><td>Allarme + Malinconia</td><td>${HYBRIDS['allarme+malinconia'].desc}</td></tr>
        </table>
        <h3>Crollo (un'emozione arriva a ${MAX_EMO})</h3>
        <table>
          ${EMO.map((k) => `<tr><td style="color:var(--c-${k})"><b>${CROLLO[k].name}</b></td><td>${EMO_LABEL[k]} ${MAX_EMO}</td><td>${CROLLO[k].desc}; poi l'emozione torna a 3</td></tr>`).join('')}
        </table>
        <h3>Le Ombre</h3>
        <p>Ogni Ombra mostra la sua prossima intenzione. Molte non ti attaccano soltanto: ti spingono verso un'emozione, e Lo Specchio amplifica quella che provi già. A volte conviene lasciarsi allarmare apposta.</p>
        <p style="color:var(--hud-muted)">Tasti: <code>1–9</code> gioca carta · <code>E</code> fine turno · <code>M</code> suono</p>
      </div>
      <div class="btn-row"><button class="t-btn primary" type="button" data-act="close">Ho capito</button></div>`;
    }
  }

  // ---- Effetti visivi (collegati alle regole)
  function floatText(layer, text, color, x = 50, y = 40) {
    if (!layer) return;
    const f = document.createElement('div');
    f.className = 'float';
    f.textContent = text;
    f.style.color = color;
    f.style.left = `${x + (Math.random() * 16 - 8)}%`;
    f.style.top = `${y + (Math.random() * 10 - 5)}%`;
    layer.appendChild(f);
    setTimeout(() => f.remove(), 1150);
  }

  function restartAnim(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }

  const pendingFx = [];
  R.fxHandler = (kind, ...args) => pendingFx.push([kind, args]);

  function flushFx() {
    const enemyEl = document.getElementById('enemy');
    const floatE = document.getElementById('float-enemy');
    while (pendingFx.length) {
      const [kind, args] = pendingFx.shift();
      if (kind === 'enemyHit') {
        const [d, abs] = args;
        if (d > 0) { floatText(floatE, `−${d}`, '#ff8a7a', 50, 45); restartAnim(enemyEl, 'hit'); }
        if (abs > 0) floatText(floatE, `⛨ ${abs}`, '#9be3b4', 70, 25);
      } else if (kind === 'playerHit') {
        const [d, abs] = args;
        if (d > 0) {
          floatText(el.floatP, `−${d}`, '#ff6b6b', 50, 45);
          restartAnim(el.eyeWrap, 'shake');
          if (eye) eye.triggerBlink(false, true);
        }
        if (abs > 0) floatText(el.floatP, `⛨ ${abs}`, '#9be3b4', 30, 30);
      } else if (kind === 'calma') {
        floatText(el.floatP, `+${args[0]} Calma`, '#9be3b4', 30, 70);
      } else if (kind === 'heal') {
        floatText(el.floatP, `+${args[0]}`, '#6fd0e8', 62, 60);
      } else if (kind === 'tear') {
        if (eye) eye.triggerTear();
      } else if (kind === 'blink') {
        if (eye) eye.triggerBlink(false, false);
      } else if (kind === 'emo') {
        const m = el.meters.querySelector(`[data-emo="${args[0]}"]`);
        restartAnim(m, 'pulse');
      } else if (kind === 'crollo') {
        const k = args[0];
        floatText(el.floatP, `CROLLO: ${CROLLO[k].name.toUpperCase()}`, `var(--c-${k})`, 50, 20);
        if (eye) eye.triggerBlink(true, true);
      }
    }
  }

  function update() {
    render();
    flushFx();
  }

  // ---- Azioni
  function startRun() {
    G = R.newRun(selectedMorph);
    const m = MORPHS[selectedMorph];
    eyeConfig.eyeMorph = m.eye;
    document.documentElement.setAttribute('data-iris', m.iris);
    modalKind = null;
    update();
  }

  function playFromHand(i) {
    if (!G || busy || !R.canPlay(G, i)) return;
    R.playCard(G, i);
    update();
  }

  function endTurn() {
    if (!G || busy || !R.endPlayerTurn(G)) return;
    busy = true;
    update();
    setTimeout(() => {
      R.enemyAct(G);
      busy = false;
      update();
    }, 650);
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-hand],[data-node],[data-morph],[data-take],[data-remove],[data-act],[data-emo]');
    if (!t) return;
    if (t.dataset.hand !== undefined) return playFromHand(+t.dataset.hand);
    if (t.dataset.node !== undefined) { R.chooseNode(G, G.options[+t.dataset.node]); return update(); }
    if (t.dataset.morph) { selectedMorph = t.dataset.morph; eyeConfig.eyeMorph = MORPHS[selectedMorph].eye; document.documentElement.setAttribute('data-iris', MORPHS[selectedMorph].iris); return renderModal(); }
    if (t.dataset.take) { R.takeCard(G, t.dataset.take); R.nextStep(G); return update(); }
    if (t.dataset.remove) { R.removeCard(G, +t.dataset.remove); modalKind = null; R.nextStep(G); return update(); }
    if (t.dataset.emo) { if (G && R.regulate(G, t.dataset.emo)) update(); return; }
    const act = t.dataset.act;
    if (act === 'start') startRun();
    else if (act === 'help') openModal('help');
    else if (act === 'close') closeModal();
    else if (act === 'skip') { R.nextStep(G); update(); }
    else if (act === 'rest-heal') { R.heal(G, Math.round(G.hpMax * 0.3)); R.nextStep(G); update(); }
    else if (act === 'rest-remove') openModal('remove');
    else if (act === 'back-rest') closeModal();
    else if (act === 'ev-card') { R.takeCard(G, G.eventCard); R.nextStep(G); update(); }
    else if (act === 'ev-hp') { G.hpMax += 6; G.hp += 6; R.nextStep(G); update(); }
    else if (act === 'restart') { G = null; modalKind = null; update(); }
  });

  el.end.addEventListener('click', endTurn);
  el.btnDeck.addEventListener('click', () => { if (G) openModal('deck'); });
  el.btnHelp.addEventListener('click', () => openModal('help'));

  async function toggleAudio() {
    if (!synth) return;
    const on = await synth.toggle();
    el.led.classList.toggle('on', on);
    el.btnAudio.classList.toggle('hud-btn-accent', on);
  }
  el.btnAudio.addEventListener('click', toggleAudio);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape' && modalKind) closeModal();
    else if (k === 'm') toggleAudio();
    else if (modalKind) return;
    else if (k === 'e') endTurn();
    else if (/^[1-9]$/.test(k)) playFromHand(+k - 1);
  });

  /* ---- Occhio: impaginazione e ciclo di rendering ---- */
  const metrics = { charW: 0.6, lineH: 1.06, cellAspect: 0.566 };
  function layoutEye() {
    if (!engine) return;
    const r = el.probe.getBoundingClientRect();
    const len = el.probe.textContent.length || 40;
    if (r.width > 0 && r.height > 0) {
      metrics.charW = r.width / len / 20;
      metrics.lineH = r.height / 20;
      metrics.cellAspect = metrics.charW / metrics.lineH;
    }
    const W = Math.max(200, el.eyeWrap.clientWidth);
    const H = Math.max(140, el.eyeWrap.clientHeight);
    const aspect = clamp(W / H, 0.72, 2.6);
    const cols = W < 520 ? 84 : 120;
    const rows = clamp(Math.round((cols * metrics.cellAspect) / aspect), 24, 90);
    const fs = Math.max(3.5, Math.min(W / (cols * metrics.charW), H / (rows * metrics.lineH)) * 0.985);
    el.eyeOut.style.fontSize = fs.toFixed(2) + 'px';
    engine.resize(cols, rows, metrics.cellAspect);
  }

  window.addEventListener('pointermove', (e) => {
    const r = el.eyeWrap.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    pointer.nx = clamp((e.clientX - cx) / (window.innerWidth * 0.45), -1, 1);
    pointer.ny = clamp((e.clientY - cy) / (window.innerHeight * 0.5), -1, 1);
    pointer.active = true;
    pointer.lastMove = simTime;
  }, { passive: true });

  function syncEyeEmotions() {
    const emo = G && G.mode === 'combat' ? G.emo : { sonno: 0, allarme: 0, malinconia: 0 };
    eye.emo = emo;
    let dom = null;
    for (const k of EMO) if (emo[k] >= THRESH && (!dom || emo[k] > emo[dom])) dom = k;
    eyeConfig.eyeMood = emo.sonno >= THRESH && emo.allarme >= THRESH ? 'alarmed' : dom ? EMO_MOOD[dom] : 'alert';
    eyeConfig.pupilSize = clamp(0.38 + 0.025 * emo.allarme - 0.012 * emo.sonno + (G && G.pupilla ? 0.16 : 0), 0.2, 0.64);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    simTime += dt;
    if (eye) {
      syncEyeEmotions();
      eye.update(dt, simTime, pointer, eyeConfig);
      engine.clearOverrides();
      eye.render(engine, simTime, pointer, eyeConfig);
      const out = engine.render({ charset: 'engraving', contrast: 1.05, edges: true, dither: false, invert: false, colored: true });
      el.eyeOut.innerHTML = out.html;
      if (synth && synth.enabled) synth.updateFromEye(eye.getAudioState(eyeConfig));
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', layoutEye);
  if (window.ResizeObserver) new ResizeObserver(() => layoutEye()).observe(el.eyeWrap);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutEye);
  layoutEye();
  update();
  requestAnimationFrame(frame);

  // Accesso per test e bilanciamento dalla console: Terapeuta.simulate(500)
  window.Terapeuta = { R, CARDS, ENEMIES, MORPHS, simulate, get G() { return G; } };
})();
