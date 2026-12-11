/* ==========================================================================
   LO SGUARDO — Regole: LE EMOZIONI DELL'OCCHIO
   Regole pure su G, senza interfaccia (le usa sguardo.js e la simulazione in node).

   L'occhio non ha una barra della vita: ha tre emozioni.
   - Tristezza: piena, l'occhio piange e la seduta e' vinta.
   - Rabbia: oltre meta' l'occhio si chiude a riccio (piange meno); piena, esplode.
   - Paura: oltre meta' l'occhio e' fragile (piange di piu'); piena, chiude la palpebra.
   Le carte non hanno numeri: sono mosse con un nome che spingono le emozioni e
   lasciano SEGNI sull'occhio (Nostalgia, Ferito, Inquieto) che restano per tutta
   la seduta. Le combo nascono dai segni: alcune carte li lasciano, altre li
   sfruttano, li consumano o li trasformano. L'ordine delle carte non conta.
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
  const EMO = {
    t: { name: 'Tristezza', sym: '~' },
    r: { name: 'Rabbia', sym: '!' },
    p: { name: 'Paura', sym: '?' }
  };

  // Segni sull'occhio: restano per tutta la seduta
  const MARKS = {
    nos: { name: 'Nostalgia', sym: 'o', desc: 'Ricordi che affiorano. Alcune carte li trasformano in lacrime.' },
    fer: { name: 'Ferito', sym: 'x', desc: 'Ferite aperte: fanno piangere tanto, ma bruciano. A fine battito ogni due segni Ferito fanno salire la Rabbia.' },
    inq: { name: 'Inquieto', sym: '*', desc: 'Ombre che lo agitano. Con tre segni l\'occhio e\' fragile, e alcune carte li consumano in lacrime.' }
  };
  const MARK_KEYS = ['nos', 'fer', 'inq'];
  const MARK_MAX = 9;

  // Famiglie di carte (colore e simbolo sulla carta)
  const FAM = {
    ricordi: { name: 'Ricordi', sym: 'o', k: 'c', desc: 'Lasciano Nostalgia e la trasformano in lacrime, senza rischi.' },
    ferite: { name: 'Ferite', sym: 'x', k: 'r', desc: 'Tanta tristezza e segni Ferito, ma fanno arrabbiare.' },
    conforti: { name: 'Conforti', sym: '^', k: 'a', desc: 'Calmano la Rabbia e trasformano i segni.' },
    ombre: { name: 'Ombre', sym: '*', k: 'v', desc: 'Spaventano e lasciano l\'occhio Inquieto: un occhio impaurito e\' fragile.' },
    x: { name: 'Speciali', sym: '@', k: 'x', desc: 'Lavorano con tutti i segni.' }
  };
  const FAM_KEYS = ['ricordi', 'ferite', 'conforti', 'ombre'];

  const BATTITI = 4;
  const HAND = 5;
  const OCCHIATE = 3; // carte giocabili per battito
  const DISCARDS = 2; // scarti per seduta
  const RAGE_MAX = 10;
  const FEAR_MAX = 10;
  const MAX_LEVEL = 8;
  const LENS_SLOTS = 3;
  const LENS_SLOTS_MAX = 5;
  const SLOT_PRICE = { 3: 12, 4: 20 };

  // Tristezza da raggiungere: curva dolce, poi cresce senza fine
  const TARGETS = [13, 17, 21, 25, 30, 35, 41, 47];
  function targetFor(n) {
    if (n <= TARGETS.length) return TARGETS[n - 1];
    const k = n - TARGETS.length;
    return Math.round(TARGETS[TARGETS.length - 1] * Math.pow(1.09, k) + 3 * k);
  }
  // Ciclo di 4 sedute: distratto (facile), attento, fisso (arriva irritato), occhio speciale
  const TIERS = ['distratto', 'attento', 'fisso', 'boss'];
  const TIER_K = { distratto: 0.85, attento: 0.95, fisso: 1.05, boss: 1.15 };
  const TIER_RAGE = { distratto: 0, attento: 1, fisso: 3, boss: 3 };

  // Seduta da cui ogni regola entra in gioco (una novita' alla volta)
  const FEATURES = { shop: 2, intent: 3, noia: 4, lenses: 4, special: 5, skip: 5, curse: 6, boss: 8 };
  const SKIP_REWARDS = ['lacrime', 'card', 'lens', 'discard'];

  // Occhi da sfidare: ognuno ha una regola sua. Si sbloccano in ordine battendo
  // il primo occhio speciale (seduta 8) con l'occhio precedente.
  const EYES = {
    occhio: { name: 'L\'Occhio', iris: null, desc: 'Il primo. Le regole che conosci.' },
    bambino: { name: 'Occhio Bambino', iris: 'cyan', desc: 'Soglie piu\' basse del 20%, ma dopo ogni battito si consola e la Tristezza scende un po\'.' },
    stanco: { name: 'Occhio Stanco', iris: 'hazel', desc: 'Si annoia gia\' dalla prima seduta e la noia toglie il doppio. Se piange quando restano ancora 3 battiti o piu\': +3 lacrime.' },
    geloso: { name: 'Occhio Geloso', iris: 'emerald', desc: 'Non sopporta la famiglia di carte che hai giocato di piu\' nel battito prima: in questo battito le sue carte fanno piangere meno.' },
    antico: { name: 'Occhio Antico', iris: 'violet', desc: 'Ricorda tutto: una carta gia\' giocata in questa seduta, rigiocata, fa piangere meno.' },
    specchio: { name: 'Occhio Specchio', iris: 'cyan', desc: 'Riflette i tuoi segni: a fine battito il segno che ha di piu\' si dimezza.' }
  };
  const EYE_ORDER = Object.keys(EYES);

  // Occhi speciali: dalla seduta 8, poi ogni 4 sedute
  const BOSSES = {
    rettile: { name: 'Occhio di Rettile', morph: 'reptile', iris: 'hazel', desc: 'A sangue freddo: la Paura non sale mai.' },
    bionico: { name: 'Occhio Bionico', morph: 'bionic', iris: 'emerald', desc: 'Ha un limite: nessuna carta lo fa piangere piu\' di un sesto della soglia.' },
    ciclope: { name: 'Occhio Ciclope', morph: 'human', iris: 'violet', desc: 'Fissa una famiglia per tutta la seduta: le sue carte fanno piangere la meta\'.' },
    cieco: { name: 'Occhio Cieco', morph: 'human', iris: 'cyan', desc: 'Non vede chi lo consola: i Conforti non calmano la Rabbia.' },
    bendato: { name: 'Occhio Bendato', morph: 'reptile', iris: 'hazel', desc: 'Non vedi le barre ne\' cosa fanno le carte finche\' non chiudi lo sguardo.' }
  };

  // Intenzioni: a ogni battito l'occhio annuncia cosa fara'
  const INTENTS = {
    calma: { icon: '. . .', kind: 'neutral', w: 2, say: 'Respiro. Per ora ti lascio fare.', desc: 'Nessun effetto in questo battito.' },
    socchiude: { icon: '-_-', kind: 'threat', w: 2, say: 'Socchiudo le palpebre. Ti concedo poco.', desc: 'In questo battito hai solo due occhiate.' },
    odio: { icon: '>:(', kind: 'threat', w: 2, say: 'I tuoi {f}... non li sopporto.', desc: 'In questo battito le carte {f} fanno anche arrabbiare.' },
    furto: { icon: '[x]', kind: 'threat', w: 1.5, say: 'Ti porto via un ricordo. Lo tengo io.', desc: 'Ti ha tolto una carta dalla mano: {card}.' },
    muro: { icon: '|#|', kind: 'threat', w: 1.5, say: 'Oggi non mi lascio segnare.', desc: 'In questo battito le carte non lasciano segni.' },
    lacrime: { icon: 'T_T', kind: 'chance', w: 1.5, say: 'Sto per piangere. Colpiscimi adesso, se hai coraggio.', desc: 'In questo battito ogni carta fa piangere di piu\'.' },
    sfida: { icon: '!!', kind: 'chance', w: 1.5, say: 'Avanti, usa quello che sai di me.', desc: 'In questo battito le carte che consumano segni fanno piangere il doppio.' }
  };

  // Eventi casuali a inizio battito (dalla seduta 2, circa 1 battito su 9)
  const EVENTS = {
    lacrima: { icon: '~', w: 3, title: 'UNA LACRIMA CADE', say: 'Mi e\' scappata una lacrima. Tienila, se ti serve.', desc: '+3 lacrime.' },
    ricordo: { icon: 'o', w: 3, title: 'UN RICORDO RIAFFIORA', say: 'Questa canzone... la conosco.', desc: '+2 Nostalgia.' },
    eclisse: { icon: '@', w: 2, title: 'ECLISSE', say: 'Si fa buio. Non vedo piu\' niente.', desc: 'In questo battito l\'occhio e\' fragile.' },
    sbatte: { icon: '-', w: 2, title: 'BATTITO IMPROVVISO', say: 'Ho sbattuto le palpebre. Il mondo si e\' rimescolato.', desc: 'Hai una mano nuova.' },
    adrenalina: { icon: '!', w: 1, title: 'ADRENALINA', say: 'Il cuore accelera. Il tuo, o il mio?', desc: '+1 battito in questa seduta.' }
  };

  /* ---- Carte ----
     t / r / p: quanto sposta ogni emozione (negativo = calma). add: segni lasciati.
     fx(c): la regola della carta. c.m = segni attuali, c.e = effetto da modificare
     (c.e.t/r/p, c.e.add = segni aggiunti, c.e.set = segni sostituiti; c.e.uses = segni consumati).
     rule: la regola a simboli, stampata sulla carta.
     from: seduta da cui compare all'Ottico (99 = solo dal mazzo iniziale o dai doni). */
  const CARDS = {
    // RICORDI: Nostalgia
    sbiadito: { fam: 'ricordi', name: 'Ricordo sbiadito', t: 2, add: { nos: 1 }, price: 2, from: 99,
      desc: 'Fa piangere un po\' e lascia Nostalgia.' },
    foto: { fam: 'ricordi', name: 'Vecchia foto', t: 1, add: { nos: 3 }, price: 4, from: 1,
      desc: 'Lascia tanta Nostalgia.' },
    infanzia: { fam: 'ricordi', name: 'Ricordo d\'infanzia', t: 2, price: 5, from: 1, rule: '+~ per o',
      desc: 'Piange di piu\' per ogni Nostalgia. Non la consuma.',
      fx(c) { c.e.t += c.m.nos; } },
    album: { fam: 'ricordi', name: 'Album di famiglia', price: 5, from: 2, rule: 'o -> ~~',
      desc: 'Consuma tutta la Nostalgia: ogni segno diventa un fiume di lacrime.',
      fx(c) { c.consume('nos', 2); } },
    diario: { fam: 'ricordi', name: 'Diario segreto', t: 1, price: 4, from: 3, rule: 'o x2',
      desc: 'Raddoppia la Nostalgia.',
      fx(c) { c.give('nos', c.m.nos); } },
    // FERITE: Ferito (e rabbia)
    frecciata: { fam: 'ferite', name: 'Frecciata', t: 3, r: 2, add: { fer: 1 }, price: 2, from: 99,
      desc: 'Punge e irrita. Lascia un segno Ferito.' },
    insulto: { fam: 'ferite', name: 'Insulto', t: 4, r: 3, add: { fer: 2 }, price: 4, from: 1,
      desc: 'Fa male davvero, e fa arrabbiare davvero. Lascia due segni Ferito.' },
    sale: { fam: 'ferite', name: 'Sale sulla ferita', t: 1, r: 1, price: 5, from: 1, rule: '+~~ per x',
      desc: 'Piange molto di piu\' per ogni segno Ferito. Non li consuma.',
      fx(c) { c.e.t += 2 * c.m.fer; } },
    verita: { fam: 'ferite', name: 'Verita\' scomoda', price: 5, from: 2, rule: 'x -> ~~~ ?',
      desc: 'Consuma tutti i segni Ferito: ognuno fa piangere molto, e spaventa un po\'.',
      fx(c) { const n = c.m.fer; c.consume('fer', 3); c.e.p += n; } },
    tradimento: { fam: 'ferite', name: 'Tradimento', t: 6, r: 5, add: { fer: 3 }, price: 6, from: 4,
      desc: 'Il colpo piu\' duro. Se la Rabbia e\' gia\' alta, rischi l\'esplosione.' },
    // CONFORTI: calmano e trasformano i segni
    pacca: { fam: 'conforti', name: 'Pacca sulla spalla', t: 1, r: -2, price: 2, from: 99,
      desc: 'Calma un po\' la Rabbia.' },
    carezza: { fam: 'conforti', name: 'Carezza', r: -2, price: 4, from: 1, rule: 'x -> o',
      desc: 'Calma la Rabbia. Ogni segno Ferito diventa Nostalgia.',
      fx(c) { const n = c.m.fer; c.e.set.fer = 0; c.give('nos', n); } },
    ninna: { fam: 'conforti', name: 'Ninna nanna', r: -2, p: -2, add: { nos: 2 }, price: 4, from: 1,
      desc: 'Calma tutto e lascia Nostalgia.' },
    abbraccio: { fam: 'conforti', name: 'Abbraccio', t: 1, price: 5, from: 2, rule: '! -> ~',
      desc: 'Scioglie tutta la Rabbia: ogni rabbia sciolta diventa tristezza.',
      fx(c) { c.e.t += c.G.emo.r; c.e.r -= c.G.emo.r; } },
    te: { fam: 'conforti', name: 'Te\' caldo', r: -1, price: 3, from: 1, draw: 2, rule: '+2 carte',
      desc: 'Calma un po\'. Peschi due carte.' },
    // OMBRE: Inquieto (e paura)
    ombra: { fam: 'ombre', name: 'Ombra sul muro', t: 1, p: 2, add: { inq: 1 }, price: 2, from: 99,
      desc: 'Qualcosa si muove. L\'occhio si spaventa e resta Inquieto.' },
    incubo: { fam: 'ombre', name: 'Incubo', t: 1, p: 3, add: { inq: 2 }, price: 4, from: 1,
      desc: 'Spaventa molto. Lascia due segni Inquieto.' },
    bugia: { fam: 'ombre', name: 'Bugia', price: 5, from: 2, rule: '! -> ?',
      desc: 'Tutta la Rabbia diventa Paura.',
      fx(c) { c.e.r -= c.G.emo.r; c.e.p += c.G.emo.r; } },
    sussurro: { fam: 'ombre', name: 'Sussurro', p: 1, add: { inq: 1 }, price: 4, from: 1, extra: 1, rule: '+1 occhiata',
      desc: 'Un\'occhiata in piu\' in questo battito. Lascia l\'occhio Inquieto.' },
    panico: { fam: 'ombre', name: 'Panico', price: 5, from: 3, rule: '* -> ~~',
      desc: 'Consuma tutti i segni Inquieto: ognuno fa piangere, e la Paura scende.',
      fx(c) { const n = c.m.inq; c.consume('inq', 2); c.e.p -= n; } },
    // SPECIALI (dalla seduta 5)
    specchio: { fam: 'x', name: 'Specchio', price: 6, from: 5, special: true, rule: 'segno x2',
      desc: 'Raddoppia il segno che l\'occhio ha di piu\'.',
      fx(c) {
        const k = MARK_KEYS.slice().sort((a, b) => c.m[b] - c.m[a])[0];
        if (c.m[k] > 0) c.give(k, c.m[k]);
      } },
    lacrima: { fam: 'x', name: 'Lacrima', t: 1, price: 4, from: 5, special: true, rule: '+1 segno',
      desc: 'Aggiunge un segno di ogni tipo che l\'occhio ha gia\'.',
      fx(c) { for (const k of MARK_KEYS) if (c.m[k] > 0) c.give(k, 1); } },
    battito: { fam: 'x', name: 'Battito', price: 3, from: 5, special: true, free: true, reshuffle: true, rule: 'nuova mano',
      desc: 'Scarti la mano e ne peschi una nuova. Non usa occhiate.' },
    // MALEDETTE: forti, con un difetto
    rancore: { fam: 'ferite', curse: true, name: 'Rancore', t: 8, r: 4, add: { fer: 2 }, price: 2, from: 99,
      desc: 'Fa piangere tantissimo. Ma l\'occhio se la lega al dito: nel battito dopo hai solo due occhiate.' },
    ossessione: { fam: 'ombre', curse: true, name: 'Ossessione', t: 4, r: 2, p: 3, add: { inq: 3 }, price: 2, from: 99,
      desc: 'Lascia tre segni Inquieto. Ma fa anche arrabbiare.' }
  };

  // Lenti: bonus permanenti. Le maledette hanno un difetto e non si tolgono.
  const LENSES = {
    lenteC: { name: 'Lente dei ricordi', desc: 'Quando l\'occhio riceve Nostalgia, ne riceve un segno in piu\'.' },
    lenteA: { name: 'Lente del conforto', desc: 'I Conforti calmano un po\' di piu\' la Rabbia.' },
    lenteV: { name: 'Lente delle ombre', desc: 'Quando l\'occhio riceve segni Inquieto, ne riceve uno in piu\'.' },
    monocolo: { name: 'Monocolo', desc: 'La prima carta di ogni battito fa piangere il doppio.' },
    spessa: { name: 'Lente spessa', desc: 'Le carte che consumano segni fanno piangere ancora di piu\'.' },
    prisma: { name: 'Prisma', desc: 'Se l\'occhio ha tutti e tre i segni, ogni carta fa piangere di piu\'.' },
    sole: { name: 'Occhiali da sole', desc: 'La Rabbia ci mette di piu\' a esplodere, e la noia non ti tocca.' },
    bifocale: { name: 'Bifocale', desc: '+1 battito in ogni seduta.' },
    graffiata: { name: 'Lente graffiata', desc: 'Ogni seduta l\'occhio arriva con un segno di ogni tipo.' },
    terzo: { name: 'Terzo occhio', desc: 'Un\'occhiata in piu\' in ogni battito.' },
    contatto: { name: 'Lente a contatto', desc: 'Un\'occhiata in piu\' nel primo battito di ogni seduta.' },
    caleidoscopio: { name: 'Caleidoscopio', desc: 'Ogni famiglia diversa giocata nello stesso battito fa piangere un po\' di piu\' a fine battito.' },
    appannata: { name: 'Lente appannata', desc: 'Quando l\'occhio e\' fragile piange molto di piu\'.' },
    ciglia: { name: 'Ciglia finte', desc: 'Una carta in piu\' in mano.' },
    lacrimale: { name: 'Lente lacrimale', desc: 'Ogni seduta vinta ti da\' 7 lacrime in piu\'.' },
    incisa: { name: 'Lente incisa', desc: 'Le carte che lasciano segni ne lasciano uno in piu\'.' },
    // MALEDETTE
    vetro: { curse: true, name: 'Occhio di vetro', desc: 'Ogni carta fa piangere di piu\'. Ma ogni carta fa anche arrabbiare.' },
    insanguinata: { curse: true, name: 'Lente insanguinata', desc: 'Ogni carta fa piangere di piu\'. Ma dopo ogni battito la Tristezza scende.' },
    crepata: { curse: true, name: 'Lente crepata', desc: 'Un\'occhiata in piu\' in ogni battito. Ma ogni carta spaventa un po\'.' },
    nero: { curse: true, name: 'Monocolo nero', desc: 'La prima carta del battito fa piangere il triplo. Ma la terza non fa piangere.' },
    pesante: { curse: true, name: 'Lente pesante', desc: '+2 battiti in ogni seduta. Ma un\'occhiata in meno in ogni battito.' }
  };
  // Lenti che si sbloccano con gli obiettivi
  const LENS_LOCK = { contatto: 'catena5', caleidoscopio: 'oneshot', appannata: 'boss1', ciglia: 'nodiscard', lacrimale: 'ricco', incisa: 'colpo200' };

  // Doni iniziali: si sbloccano battendo il record e se ne sceglie uno a partita
  const GIFTS = [
    { id: 'foto', need: 3, name: 'Vecchia foto nel mazzo', desc: 'Parti con una Vecchia foto.' },
    { id: 'album', need: 5, name: 'Album nel mazzo', desc: 'Parti con un Album di famiglia.' },
    { id: 'lente', need: 7, name: 'Lente in tasca', desc: 'Parti con una lente a caso.' },
    { id: 'lacrime', need: 9, name: 'Lacrime da parte', desc: 'Parti con 15 lacrime per il primo Ottico.' },
    { id: 'patto', need: 10, name: 'Patto oscuro', desc: 'Parti con una lente maledetta a caso.' },
    { id: 'coppia', need: 12, name: 'Carezza e verita\'', desc: 'Parti con una Carezza e una Verita\' scomoda.' },
    { id: 'lucido', need: 14, name: 'Occhio lucido', desc: '+2 scarti in ogni seduta.' },
    { id: 'specchio', need: 16, name: 'Specchio in tasca', desc: 'Parti con uno Specchio.' },
    { id: 'posto', need: 18, name: 'Tasca in piu\'', desc: 'Parti con 4 posti per le lenti.' },
    { id: 'cuore', need: 20, name: 'Cuore saldo', desc: '+1 battito nelle prime 4 sedute.' }
  ];

  const STARTER = ['sbiadito', 'sbiadito', 'sbiadito', 'frecciata', 'frecciata', 'pacca', 'pacca', 'ombra', 'ombra', 'infanzia'];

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

    has(G, f) { return (f === 'noia' && G.eye === 'stanco') || G.seduta >= FEATURES[f]; },
    lv(G, k) { return (G.level || 1) >= k; },
    lens(G, id) { return G.lenses.includes(id); },
    tier(n) {
      const pos = (n - 1) % 4;
      return pos === 3 ? (n >= FEATURES.boss ? 'boss' : 'fisso') : TIERS[pos];
    },
    isBoss(G, n) { return R.tier(n) === 'boss'; },
    levelK(G, tr) {
      let k = R.lv(G, 2) ? 1.1 : 1;
      if (G.eye === 'bambino') k *= 0.8;
      if (tr === 'boss' && R.lv(G, 7)) k *= 1.2;
      if (R.lv(G, 8)) k *= 0.75;
      return k;
    },
    targetOf(G, n) {
      const tr = R.tier(n);
      return Math.max(6, Math.round(targetFor(n) * TIER_K[tr] * R.levelK(G, tr)));
    },
    progress(G) { return G.target ? clamp(G.emo.t / G.target, 0, 1) : 0; },
    handSize(G) { return HAND + (R.lens(G, 'ciglia') ? 1 : 0); },
    rageMax(G) { return RAGE_MAX + (R.lens(G, 'sole') ? 4 : 0); },
    fearMax() { return FEAR_MAX; },
    // Fragile: Paura oltre meta', tre segni Inquieto, o l'eclisse. Mai a sangue freddo.
    fragile(G) {
      if (G.boss === 'rettile') return G.marks.inq >= 3 || (G.event && G.event.id === 'eclisse');
      return G.emo.p * 2 >= R.fearMax(G) || G.marks.inq >= 3 || !!(G.event && G.event.id === 'eclisse');
    },
    // Si chiude a riccio: Rabbia oltre meta'
    closed(G) { return G.emo.r * 2 >= R.rageMax(G); },
    hidden(G) { return G.boss === 'bendato'; },
    lensPool(G) { return Object.keys(LENSES).filter((id) => !LENSES[id].curse && (!LENS_LOCK[id] || (G.unlocked || []).includes(id))); },
    cardPool(G, next) {
      return Object.keys(CARDS).filter((id) => {
        const d = CARDS[id];
        return !d.curse && d.from <= next && (!d.special || next >= FEATURES.special);
      });
    },
    blinksFor(G, n) {
      return (R.lv(G, 8) ? 3 : BATTITI) + (R.lens(G, 'bifocale') ? 1 : 0) + (R.lens(G, 'pesante') ? 2 : 0) + (G.giftHeart && n <= 4 ? 1 : 0);
    },
    occhiateFor(G) {
      let n = OCCHIATE + (R.lens(G, 'terzo') ? 1 : 0) + (R.lens(G, 'crepata') ? 1 : 0) - (R.lens(G, 'pesante') ? 1 : 0);
      if (G.battiti === G.maxBattiti && R.lens(G, 'contatto')) n += 1;
      if (G.intent && G.intent.id === 'socchiude') n = Math.min(n, 2);
      return Math.max(1, n);
    },

    newRun(level = 1, unlocked = [], eye = 'occhio') {
      const G = {
        seduta: 0, target: 0, deck: STARTER.map(mk), drawPile: [], hand: [], discard: [], played: [],
        emo: { t: 0, r: 0, p: 0 }, marks: { nos: 0, fer: 0, inq: 0 },
        lacrime: 0, lenses: [], boss: null, mode: 'play', shop: null, removedThisShop: false,
        stats: { cards: 0, total: 0, bestHit: 0, explosions: 0, closes: 0 },
        level: clamp(level, 1, MAX_LEVEL), unlocked: unlocked.slice(), eye: EYES[eye] ? eye : 'occhio', lensSlots: LENS_SLOTS
      };
      R.startSeduta(G, 1);
      return G;
    },

    startSeduta(G, n) {
      G.seduta = n;
      G.target = R.targetOf(G, n);
      G.boss = R.isBoss(G, n) ? pick(Object.keys(BOSSES)) : null;
      G.bossFam = G.boss === 'ciclope' ? pick(FAM_KEYS) : null;
      G.emo = { t: 0, r: TIER_RAGE[R.tier(n)] + (R.lv(G, 6) && n >= 6 ? 1 : 0), p: 0 };
      const one = R.lens(G, 'graffiata') ? 1 : 0;
      G.marks = { nos: one, fer: one, inq: one };
      G.maxBattiti = R.blinksFor(G, n);
      G.battiti = G.maxBattiti;
      G.sedHits = [];
      G.memory = [];
      G.famsUsed = [];
      G.usedDiscard = false;
      G.offended = false;
      G.lastFams = null;
      G.jealousOf = null;
      G.event = null;
      G.oneShot = false;
      G.drawPile = shuffle(G.deck.slice());
      G.hand = [];
      G.discard = [];
      G.played = [];
      G.playedGains = [];
      G.mode = 'play';
      G.discards = (R.lv(G, 3) ? 1 : DISCARDS) + (G.giftDiscard || 0) + (G.bonusDiscardNext || 0);
      G.bonusDiscardNext = 0;
      G.skipRewards = null;
      G.skipOffered = false;
      if (n >= FEATURES.skip && R.tier(n) === 'distratto') R.rollSkipRewards(G);
      R.drawTo(G, R.handSize(G));
      R.rollIntent(G);
      G.occhiate = R.occhiateFor(G);
      G.beatT = 0;
    },

    // Intenzione dell'occhio per questo battito
    rollIntent(G) {
      G.intent = null;
      if (G.offended) { G.offended = false; G.intent = { id: 'socchiude' }; return; }
      if (!R.has(G, 'intent')) return;
      const pool = Object.keys(INTENTS).filter((id) => id !== 'furto' || G.hand.length > 3);
      const threat = clamp(0.35 + G.seduta * 0.07, 0.35, 1.2) * (R.lv(G, 6) ? 1.5 : 1);
      const wOf = (id) => INTENTS[id].w * (INTENTS[id].kind === 'threat' ? threat : 1);
      const total = pool.reduce((a, id) => a + wOf(id), 0);
      let r = rnd() * total;
      let id = pool[pool.length - 1];
      for (const k of pool) { if (r < wOf(k)) { id = k; break; } r -= wOf(k); }
      G.intent = { id };
      if (id === 'odio') G.intent.fam = pick(FAM_KEYS);
      if (id === 'furto') {
        const i = Math.floor(rnd() * G.hand.length);
        const card = G.hand.splice(i, 1)[0];
        G.discard.push(card);
        G.intent.stolen = card;
      }
    },

    rollEvent(G) {
      G.event = null;
      if (G.seduta < 2 || rnd() > 0.11) return;
      const ids = Object.keys(EVENTS);
      const total = ids.reduce((a, id) => a + EVENTS[id].w, 0);
      let r = rnd() * total;
      let id = ids[0];
      for (const k of ids) { if (r < EVENTS[k].w) { id = k; break; } r -= EVENTS[k].w; }
      G.event = { id };
      if (id === 'lacrima') G.lacrime += 3;
      else if (id === 'ricordo') G.marks.nos = Math.min(MARK_MAX, G.marks.nos + 2);
      else if (id === 'adrenalina') { G.battiti += 1; G.maxBattiti += 1; }
      else if (id === 'sbatte') {
        const n = G.hand.length;
        G.discard.push(...G.hand);
        G.hand = [];
        R.drawTo(G, n);
      }
      R.fx('event', G.event);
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

    // Scarto: fino a 3 carte dalla mano tornano negli scarti e se ne pescano altrettante
    discardCards(G, uids) {
      if (G.mode !== 'play' || G.discards <= 0 || !uids.length) return false;
      const take = G.hand.filter((c) => uids.includes(c.uid)).slice(0, 3);
      if (!take.length) return false;
      G.hand = G.hand.filter((c) => !take.includes(c));
      for (let k = 0; k < take.length; k++) {
        if (!G.drawPile.length) { G.drawPile = shuffle(G.discard.slice()); G.discard = []; }
        if (G.drawPile.length) G.hand.push(G.drawPile.pop());
      }
      G.discard.push(...take);
      G.discards--;
      G.usedDiscard = true;
      return true;
    },

    /* ---- Cosa farebbe una carta adesso (senza toccare lo stato) ---- */
    effectOf(G, card) {
      const d = def(card);
      const e = { t: d.t || 0, r: d.r || 0, p: d.p || 0, add: Object.assign({}, d.add || {}), set: {}, uses: 0, notes: [] };
      if (d.reshuffle) return e;
      const c = {
        G, e, m: G.marks,
        give(k, n) { if (n > 0) e.add[k] = (e.add[k] || 0) + n; },
        // consuma tutti i segni k: ognuno fa piangere "per" tristezza
        consume(k, per) {
          const n = G.marks[k];
          e.set[k] = 0;
          e.uses += n;
          e.t += n * per + (R.lens(G, 'spessa') ? n : 0);
        }
      };
      if (d.fx) d.fx(c);
      // segni lasciati: lenti e intenzioni
      if (R.lens(G, 'incisa') && d.add) for (const k of Object.keys(d.add)) e.add[k] += 1;
      if (e.add.nos > 0 && R.lens(G, 'lenteC')) e.add.nos += 1;
      if (e.add.inq > 0 && R.lens(G, 'lenteV')) e.add.inq += 1;
      if (G.intent && G.intent.id === 'muro' && Object.keys(e.add).some((k) => e.add[k] > 0)) {
        e.add = {};
        e.notes.push('note.wall');
      }
      // rabbia: conforti, odio, lenti
      if (d.fam === 'conforti' && e.r < 0 && R.lens(G, 'lenteA')) e.r -= 1;
      if (d.fam === 'conforti' && e.r < 0 && G.boss === 'cieco') { e.r = 0; e.notes.push('note.blind'); }
      if (G.intent && G.intent.id === 'odio' && d.fam === G.intent.fam) { e.r += 2; e.notes.push('note.hate'); }
      if (R.lens(G, 'vetro')) e.r += 1;
      if (R.lens(G, 'crepata')) e.p += 1;
      if (G.boss === 'rettile' && e.p > 0) { e.p = 0; e.notes.push('note.reptile'); }
      // tristezza
      if (e.t > 0) {
        if (G.intent && G.intent.id === 'sfida' && e.uses > 0) { e.t *= 2; e.notes.push('note.dare'); }
        if (G.played.length === 0 && R.lens(G, 'monocolo')) { e.t *= 2; e.notes.push('note.mono'); }
        if (G.played.length === 0 && R.lens(G, 'nero')) { e.t *= 3; e.notes.push('note.blackFirst'); }
        if (R.lens(G, 'prisma') && MARK_KEYS.every((k) => G.marks[k] > 0)) { e.t += 2; e.notes.push('note.prism'); }
        if (R.lens(G, 'vetro')) e.t += 2;
        if (R.lens(G, 'insanguinata')) e.t += 2;
        if (G.intent && G.intent.id === 'lacrime') { e.t += 2; e.notes.push('note.tears'); }
        if (G.eye === 'geloso' && G.jealousOf && d.fam === G.jealousOf) { e.t = Math.max(0, e.t - 2); e.notes.push('note.jealous'); }
        if (G.eye === 'antico' && G.memory.includes(card.id)) { e.t = Math.max(1, e.t - 1); e.notes.push('note.ancient'); }
        if (G.boss === 'ciclope' && d.fam === G.bossFam) { e.t = Math.floor(e.t / 2); e.notes.push('note.cyclops'); }
        // l'umore dell'occhio cambia quanto piange
        if (R.fragile(G)) { e.t += R.lens(G, 'appannata') ? 3 : 1; e.notes.push('note.fragile'); }
        if (R.closed(G)) { e.t = Math.max(0, e.t - 2); e.notes.push('note.closed'); }
        if (G.boss === 'bionico') { const cap = Math.max(2, Math.ceil(G.target / 6)); if (e.t > cap) { e.t = cap; e.notes.push('note.bionic'); } }
        if (R.lens(G, 'nero') && G.played.length === 2) { e.t = 0; e.notes.push('note.blackThird'); }
      }
      return e;
    },

    canPlay(G, i) {
      const c = G.hand[i];
      if (!c || G.mode !== 'play') return false;
      return def(c).free || G.occhiate > 0;
    },

    // Gioca la carta i della mano: l'effetto e' immediato
    playCard(G, i) {
      if (!R.canPlay(G, i)) return null;
      const card = G.hand.splice(i, 1)[0];
      const d = def(card);
      G.stats.cards++;
      if (d.reshuffle) {
        const n = G.hand.length;
        G.discard.push(...G.hand, card);
        G.hand = [];
        R.drawTo(G, n);
        R.fx('battito');
        return { kind: 'battito', card };
      }
      const e = R.effectOf(G, card);
      const before = Object.assign({}, G.marks);
      const emoBefore = Object.assign({}, G.emo);
      G.occhiate--;
      G.emo.t = Math.max(0, G.emo.t + e.t);
      G.emo.r = Math.max(0, G.emo.r + e.r);
      G.emo.p = Math.max(0, G.emo.p + e.p);
      for (const k of MARK_KEYS) {
        if (e.set[k] != null) G.marks[k] = e.set[k];
        G.marks[k] = clamp(G.marks[k] + (e.add[k] || 0), 0, MARK_MAX);
      }
      G.played.push(card);
      (G.playedGains = G.playedGains || []).push(e.t);
      G.memory.push(card.id);
      if (d.fam !== 'x' && !G.famsUsed.includes(d.fam)) G.famsUsed.push(d.fam);
      if (d.extra) G.occhiate += d.extra;
      if (d.draw) R.drawTo(G, G.hand.length + d.draw);
      if (card.id === 'rancore') G.offended = true;
      G.beatT += e.t;
      G.stats.total += e.t;
      G.stats.bestHit = Math.max(G.stats.bestHit, e.t);
      const res = { kind: 'play', card, eff: e, before, emoBefore };
      R.fx('play', res);
      if (G.emo.t >= G.target) { R.win(G); res.won = true; return res; }
      if (G.emo.r >= R.rageMax(G)) { R.explode(G); res.exploded = true; return res; }
      if (G.emo.p >= R.fearMax(G)) { R.closeLid(G); res.closed = true; return res; }
      return res;
    },

    // Rabbia piena: l'occhio esplode, butta via la tua mano, smette un po' di piangere e perde i segni Ferito
    explode(G) {
      G.stats.explosions++;
      G.emo.r = Math.floor(R.rageMax(G) / 2);
      G.emo.t = Math.max(0, G.emo.t - Math.ceil(G.target * 0.15));
      G.marks.fer = 0;
      G.discard.push(...G.hand);
      G.hand = [];
      G.occhiate = 0;
      R.fx('explode');
    },
    // Paura piena: chiude la palpebra, perdi un battito e i segni Inquieto
    closeLid(G) {
      G.stats.closes++;
      G.emo.p = 0;
      G.marks.inq = 0;
      G.occhiate = 0;
      G.battiti = Math.max(1, G.battiti - 1);
      R.fx('closeLid');
    },

    // Chiudi lo sguardo: fine del battito
    endBattito(G) {
      if (G.mode !== 'play') return;
      const fams = {};
      for (const c of G.played) { const f = def(c).fam; if (f !== 'x') fams[f] = (fams[f] || 0) + 1; }
      if (!G.played.length) R.fx('empty');
      // Caleidoscopio: ogni famiglia diversa del battito fa piangere a fine battito
      if (R.lens(G, 'caleidoscopio')) {
        const n = Object.keys(fams).length;
        if (n >= 2) { G.emo.t += n * 2; G.beatT += n * 2; G.stats.total += n * 2; }
      }
      G.sedHits.push(G.beatT);
      if (G.emo.t >= G.target) { R.win(G); return; }
      // la noia: se ha pianto poco in questo battito, si riprende
      if (R.has(G, 'noia') && !R.lens(G, 'sole') && G.played.length) {
        const lim = R.lv(G, 5) ? 0.15 : 0.12;
        if (G.beatT < G.target * lim) {
          let loss = Math.ceil(G.target * (R.lv(G, 5) ? 0.11 : 0.08));
          if (G.eye === 'stanco') loss *= 2;
          G.emo.t = Math.max(0, G.emo.t - loss);
          R.fx('noia', loss);
        }
      }
      if (G.eye === 'bambino' && G.emo.t > 0) {
        const heal = Math.ceil(G.target * 0.05);
        G.emo.t = Math.max(0, G.emo.t - heal);
        R.fx('heal', heal);
      }
      if (R.lens(G, 'insanguinata')) G.emo.t = Math.max(0, G.emo.t - Math.ceil(G.target * 0.08));
      if (G.eye === 'specchio') {
        const k = MARK_KEYS.slice().sort((a, b) => G.marks[b] - G.marks[a])[0];
        if (G.marks[k] > 1) G.marks[k] = Math.floor(G.marks[k] / 2);
      }
      // l'occhio si calma un poco, ma le ferite bruciano
      const burn = Math.floor(G.marks.fer / 2);
      G.emo.r = Math.max(0, G.emo.r - 1 + burn);
      G.emo.p = Math.max(0, G.emo.p - 2);
      if (burn) R.fx('burn', burn);
      G.discard.push(...G.played);
      G.lastFams = fams;
      G.played = [];
      G.playedGains = [];
      G.battiti--;
      if (G.battiti <= 0) { G.mode = 'lost'; R.fx('lost'); return; }
      if (G.emo.r >= R.rageMax(G)) R.explode(G);
      // Occhio Geloso: non sopporta la famiglia giocata di piu'
      const most = Object.keys(fams).sort((a, b) => fams[b] - fams[a])[0];
      G.jealousOf = G.eye === 'geloso' && most ? most : null;
      G.beatT = 0;
      R.drawTo(G, R.handSize(G));
      R.rollIntent(G);
      R.rollEvent(G);
      G.occhiate = R.occhiateFor(G);
      R.fx('newBeat');
    },

    win(G) {
      G.mode = 'won';
      G.discard.push(...G.played, ...G.hand);
      G.played = [];
      G.playedGains = [];
      G.hand = [];
      G.oneShot = G.battiti === G.maxBattiti;
      let reward = 5 + 2 * Math.max(0, G.battiti - 1) + Math.floor(G.seduta / 3);
      if (R.lens(G, 'lacrimale')) reward += 7;
      if (G.oneShot) reward += 5;
      if (G.eye === 'stanco' && G.battiti >= 3) reward += 3;
      G.reward = reward;
      G.lacrime += reward;
      if (G.oneShot) R.fx('oneshot');
      R.fx('crollo');
    },

    afterWin(G) {
      if (G.seduta + 1 >= FEATURES.shop) { G.mode = 'shop'; R.openShop(G); } else R.startSeduta(G, G.seduta + 1);
    },

    /* ---- Sedute saltabili ---- */
    canSkip(G) {
      return G.mode === 'play' && G.seduta >= FEATURES.skip && R.tier(G.seduta) === 'distratto'
        && !G.played.length && G.battiti === G.maxBattiti && G.emo.t === 0 && !!G.skipRewards;
    },
    rollSkipRewards(G) {
      const a = R.rollSkipReward(G, null);
      const b = R.rollSkipReward(G, a);
      G.skipRewards = [a, b];
    },
    rollSkipReward(G, other) {
      let kind = pick(SKIP_REWARDS);
      const freeSlots = (G.lensSlots || LENS_SLOTS) - G.lenses.length - (other && other.kind === 'lens' ? 1 : 0);
      if (kind === 'lens' && (freeSlots <= 0 || G.seduta < FEATURES.lenses)) kind = 'lacrime';
      const r = { kind };
      if (kind === 'lacrime') r.n = 12 + 2 * G.seduta;
      if (kind === 'card') r.card = mk(pick(R.cardPool(G, G.seduta + 1).filter((id) => CARDS[id].price >= 4)));
      if (kind === 'lens') r.lens = pick(R.lensPool(G).filter((id) => !G.lenses.includes(id) && !(other && other.lens === id)));
      if (kind === 'lens' && !r.lens) { r.kind = 'lacrime'; r.n = 12 + 2 * G.seduta; }
      return r;
    },
    skipSeduta(G, count = 1) {
      if (!R.canSkip(G)) return false;
      const n = Math.max(1, Math.min(2, count));
      let discards = 0;
      for (const r of G.skipRewards.slice(0, n)) {
        if (r.kind === 'lacrime') G.lacrime += r.n;
        else if (r.kind === 'card') G.deck.push(r.card);
        else if (r.kind === 'lens') G.lenses.push(r.lens);
        else if (r.kind === 'discard') discards += 3;
      }
      G.stats.skipped = (G.stats.skipped || 0) + n;
      G.discard.push(...G.hand, ...G.played);
      G.bonusDiscardNext = discards;
      G.seduta += n - 1;
      G.hand = [];
      G.played = [];
      G.mode = 'shop';
      R.openShop(G);
      return true;
    },

    /* ---- Doni ---- */
    addCard(G, id) { G.deck.push(mk(id)); },
    applyGift(G, id) {
      G.gift = id;
      if (id === 'foto') R.addCard(G, 'foto');
      else if (id === 'album') R.addCard(G, 'album');
      else if (id === 'lente') { const l = pick(R.lensPool(G)); if (l) G.lenses.push(l); }
      else if (id === 'lacrime') G.lacrime += 15;
      else if (id === 'patto') G.lenses.push(pick(Object.keys(LENSES).filter((k) => LENSES[k].curse)));
      else if (id === 'coppia') { R.addCard(G, 'carezza'); R.addCard(G, 'verita'); }
      else if (id === 'lucido') { G.giftDiscard = 2; G.discards += 2; }
      else if (id === 'specchio') R.addCard(G, 'specchio');
      else if (id === 'posto') G.lensSlots = 4;
      else if (id === 'cuore') { G.giftHeart = true; G.battiti += 1; G.maxBattiti += 1; }
      // le carte nuove entrano subito nel mazzo da pescare
      for (const c of G.deck) if (!G.hand.includes(c) && !G.drawPile.includes(c) && !G.discard.includes(c)) G.drawPile.push(c);
      shuffle(G.drawPile);
    },

    /* ---- L'Ottico ---- */
    makeShop(G) {
      const next = G.seduta + 1;
      const items = [];
      const pool = R.cardPool(G, next);
      for (const id of shuffle(pool.slice()).slice(0, 4)) items.push({ type: 'card', card: mk(id), price: CARDS[id].price });
      if (next >= FEATURES.lenses && G.lenses.length < (G.lensSlots || LENS_SLOTS)) {
        const free = shuffle(R.lensPool(G).filter((id) => !G.lenses.includes(id))).slice(0, 2);
        for (const id of free) items.push({ type: 'lens', lens: id, price: 6 });
      }
      // oggetto maledetto: dalla seduta 6, circa una volta su due
      if (next >= FEATURES.curse && rnd() < (G.curseRate != null ? G.curseRate : 0.5)) {
        const freeSlot = G.lenses.length < (G.lensSlots || LENS_SLOTS);
        const cl = shuffle(Object.keys(LENSES).filter((id) => LENSES[id].curse && !G.lenses.includes(id)));
        if (freeSlot && cl.length && rnd() < 0.5) items.push({ type: 'lens', lens: cl[0], price: 4, curse: true });
        else {
          const id = pick(['rancore', 'ossessione']);
          items.push({ type: 'card', card: mk(id), price: CARDS[id].price, curse: true });
        }
      }
      if (R.lv(G, 4)) for (const it of items) it.price += 1;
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
      if (it.type === 'lens' && G.lenses.length >= (G.lensSlots || LENS_SLOTS)) return false;
      G.lacrime -= it.price;
      it.sold = true;
      if (it.type === 'card') G.deck.push(it.card);
      else G.lenses.push(it.lens);
      R.logShop(G, it.type === 'lens' ? 'lente:' + it.lens : 'carta:' + it.card.id);
      return true;
    },
    slotPrice(G) {
      const n = G.lensSlots || LENS_SLOTS;
      return n >= LENS_SLOTS_MAX ? null : SLOT_PRICE[n] + (R.lv(G, 4) ? 1 : 0);
    },
    buySlot(G) {
      const p = R.slotPrice(G);
      if (p == null || G.lacrime < p) return false;
      G.lacrime -= p;
      G.lensSlots = (G.lensSlots || LENS_SLOTS) + 1;
      R.logShop(G, 'posto');
      return true;
    },
    removeCost(card) { return def(card).curse ? 4 : 2; },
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
    }
  };

  /* ========================================================================
     GIOCATORE AUTOMATICO (per bilanciare: node -e "require('./sguardo-regole.js').simulate()")
     ======================================================================== */
  function botValue(G, card) {
    const d = def(card);
    if (d.reshuffle) return G.played.length === 0 ? 0.5 : -5;
    const e = R.effectOf(G, card);
    if (G.emo.t + e.t >= G.target) return 1000 + e.t;
    let s = e.t;
    const r = G.emo.r + e.r;
    const p = G.emo.p + e.p;
    if (r >= R.rageMax(G)) s -= 12;
    else if (r * 2 >= R.rageMax(G)) s -= 2;
    if (p >= R.fearMax()) s -= 8;
    else if (p * 2 >= R.fearMax() && G.emo.p * 2 < R.fearMax()) s += 1.5;
    if (e.r < 0) s += Math.min(-e.r, G.emo.r) * 0.5;
    const late = G.battiti <= 1 ? 0.2 : 0.8;
    for (const k of MARK_KEYS) {
      const after = (e.set[k] != null ? e.set[k] : G.marks[k]) + (e.add[k] || 0);
      s += (after - G.marks[k]) * late * (k === 'fer' ? 0.9 : 0.7);
    }
    if (d.extra || d.draw) s += 1.5;
    return s;
  }
  function botTurn(G) {
    let guard = 0;
    while (G.mode === 'play' && G.occhiate > 0 && G.hand.length && guard++ < 20) {
      let best = -1;
      let bs = -Infinity;
      for (let i = 0; i < G.hand.length; i++) {
        if (!R.canPlay(G, i)) continue;
        const s = botValue(G, G.hand[i]);
        if (s > bs) { bs = s; best = i; }
      }
      if (best < 0 || bs < -3) break;
      R.playCard(G, best);
    }
    if (G.mode === 'play') R.endBattito(G);
  }
  const BOT_WANT = ['album', 'verita', 'insulto', 'infanzia', 'sale', 'foto', 'carezza', 'abbraccio', 'ninna', 'panico', 'incubo', 'specchio', 'tradimento', 'diario', 'lacrima', 'bugia', 'te', 'sussurro'];
  const BOT_LENS = ['spessa', 'terzo', 'monocolo', 'bifocale', 'appannata', 'graffiata', 'prisma', 'lenteC', 'lenteA', 'lenteV', 'sole', 'ciglia'];
  function botShop(G) {
    const val = (it) => (it.type === 'lens' ? 30 - Math.max(0, BOT_LENS.indexOf(it.lens)) : 20 - BOT_WANT.indexOf(it.card.id));
    const order = G.shop.map((_, i) => i).sort((a, b) => val(G.shop[b]) - val(G.shop[a]));
    for (const i of order) {
      const it = G.shop[i];
      if (it.curse) continue;
      if (it.type === 'lens' || BOT_WANT.indexOf(it.card.id) >= 0) R.buy(G, i);
    }
    const weak = G.deck.find((c) => c.id === 'sbiadito') || G.deck.find((c) => c.id === 'ombra');
    if (weak) R.removeCard(G, weak.uid);
  }
  function simulate(runs = 300, level = 1, eye = 'occhio', maxSed = 40) {
    const reached = [];
    const st = { explosions: 0, closes: 0 };
    const saved = R.fxHandler;
    R.fxHandler = null;
    for (let k = 0; k < runs; k++) {
      const G = R.newRun(level, Object.keys(LENS_LOCK), eye);
      let guard = 0;
      while (G.mode !== 'lost' && G.seduta < maxSed && guard++ < 5000) {
        if (G.mode === 'play') botTurn(G);
        else if (G.mode === 'won') { R.afterWin(G); if (G.mode === 'shop') { botShop(G); R.leaveShop(G); } }
      }
      reached.push(G.seduta);
      st.explosions += G.stats.explosions;
      st.closes += G.stats.closes;
    }
    R.fxHandler = saved;
    reached.sort((a, b) => a - b);
    const q = (f) => reached[Math.floor(f * (reached.length - 1))];
    return { min: reached[0], q25: q(0.25), median: q(0.5), q75: q(0.75), max: reached[reached.length - 1], explosionsPerRun: +(st.explosions / runs).toFixed(2), closesPerRun: +(st.closes / runs).toFixed(2) };
  }

  const API = {
    R, CARDS, FAM, FAM_KEYS, EMO, MARKS, MARK_KEYS, MARK_MAX, LENSES, LENS_LOCK, EYES, EYE_ORDER, BOSSES, INTENTS, EVENTS, GIFTS,
    FEATURES, TIERS, BATTITI, HAND, OCCHIATE, DISCARDS, MAX_LEVEL, LENS_SLOTS, LENS_SLOTS_MAX, STARTER,
    targetFor, mk, def, pick, shuffle, clamp, simulate, setRandom(f) { rnd = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SguardoRegole = API;
})(typeof window !== 'undefined' ? window : this);
