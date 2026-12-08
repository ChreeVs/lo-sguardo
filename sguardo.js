/* ==========================================================================
   LO SGUARDO — Deckbuilder: fai crollare l'occhio con catene di colore
   Regole pure su G · interfaccia DOM · guida iniziale · occhio espressivo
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
     LINGUA — testi in sguardo-lang.js; t(chiave, valori, riserva)
     ======================================================================== */
  const I18N = window.SGUARDO_I18N || { it: { ui: {} }, en: { ui: {} } };
  let LANG = (() => {
    try {
      const v = JSON.parse(localStorage.getItem('sguardo_lang'));
      if (v === 'it' || v === 'en') return v;
    } catch (e) { /* niente */ }
    return /^it/i.test(navigator.language || '') ? 'it' : 'en';
  })();
  function t(key, vars, fallback) {
    const d = (I18N[LANG] && I18N[LANG].ui) || {};
    let str = d[key];
    if (str == null) str = I18N.it && I18N.it.ui && I18N.it.ui[key] != null ? I18N.it.ui[key] : (fallback != null ? fallback : key);
    if (vars) str = str.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return str;
  }

  /* ========================================================================
     DATI
     ======================================================================== */
  const COLORS = ['c', 'a', 'v'];
  const COL = {
    c: { name: 'Ciano', sym: 'o' },
    a: { name: 'Ambra', sym: '^' },
    v: { name: 'Viola', sym: '*' }
  };

  const BATTITI = 4;
  const HAND = 5;
  // Soglie delle prime sedute (curva dolce); dopo crescono senza fine
  const TARGETS = [40, 70, 95, 125, 180, 220, 260, 300];
  function targetFor(n) {
    if (n <= TARGETS.length) return TARGETS[n - 1];
    const k = n - TARGETS.length;
    return Math.round((TARGETS[TARGETS.length - 1] * Math.pow(1.12, k) + 12 * k) / 5) * 5;
  }
  // Livelli di difficolta' "Intensità 1-8": ogni livello aggiunge una regola a quelle prima
  // 2 soglie +10% :: 3 uno scarto :: 4 Ottico +1 :: 5 noia piu' dura :: 6 piu' minacce
  // 7 occhi speciali ogni 3 sedute :: 8 tre battiti
  const MAX_LEVEL = 8;
  // Posti per le lenti: si parte da 3, all'Ottico se ne comprano altri fino a 5
  const LENS_SLOTS = 3;
  const LENS_SLOTS_MAX = 5;
  const SLOT_PRICE = { 3: 12, 4: 20 }; // prezzo del 4o e del 5o posto
  // Occhi da sfidare: ognuno ha una regola sua. Si sbloccano in ordine battendo il primo
  // occhio speciale (seduta 8) con l'occhio precedente.
  const EYES = {
    occhio: { name: 'L\'Occhio', iris: null, desc: 'Il primo. Le regole che conosci.' },
    bambino: { name: 'Occhio Bambino', iris: 'cyan', desc: 'Soglie piu\' basse del 20%, ma dopo ogni battito si consola e la barra scende del 5%.' },
    stanco: { name: 'Occhio Stanco', iris: 'hazel', desc: 'Si annoia gia\' dalla prima seduta e la noia toglie il doppio. Se crolla quando il contatore segna ancora 3 battiti o piu\': +3 lacrime.' },
    geloso: { name: 'Occhio Geloso', iris: 'emerald', desc: 'A ogni battito guarda il colore che hai giocato di meno nel battito precedente, e il colore che hai giocato di piu\' vale 1 in meno.' },
    antico: { name: 'Occhio Antico', iris: 'violet', desc: 'Ricorda le tue file: se nella stessa seduta rigiochi una fila con la stessa sequenza di colori, il colpo vale la meta\'.' },
    specchio: { name: 'Occhio Specchio', iris: 'cyan', desc: 'Riflette la tua carta piu\' forte: se la fila ha almeno 2 carte, il colpo perde un quarto dei punti della carta migliore.' }
  };
  const EYE_ORDER = Object.keys(EYES);
  // Lenti nuove: si sbloccano con gli obiettivi (le altre sono sempre disponibili)
  const LENS_LOCK = { contatto: 'catena5', caleidoscopio: 'oneshot', appannata: 'boss1', ciglia: 'nodiscard', lacrimale: 'ricco', incisa: 'colpo200' };

  // Seduta da cui ogni regola entra in gioco (una novità alla volta)
  const FEATURES = { gaze: 2, shop: 3, intent: 3, noia: 4, lenses: 5, skip: 5, rabbia: 6, curse: 6, special: 7, boss: 8 };
  // Ciclo di 4 sedute, come i "buio" di Balatro: la tensione sale dentro ogni ciclo
  const TIERS = ['distratto', 'attento', 'fisso', 'boss'];
  const TIER_K = { distratto: 0.7, attento: 0.9, fisso: 1.05, boss: 1.15 };
  const SKIP_REWARDS = ['lacrime', 'card', 'lens', 'discard'];
  // Soglia adattiva: dalla seduta 6 la soglia e' almeno forza del mazzo x battiti x questa quota
  const ADAPT_FROM = 6;
  const ADAPT_K = { distratto: 0.45, attento: 0.55, fisso: 0.65, boss: 0.7 };

  // Intenzioni dell'occhio: a ogni battito annuncia cosa fara' (minacce e occasioni)
  const INTENTS = {
    calma: { icon: '. . .', kind: 'neutral', w: 2, say: 'Respiro. Per ora ti lascio fare.', desc: 'Nessun effetto in questo battito.' },
    socchiude: { icon: '-_-', kind: 'threat', w: 2, say: 'Socchiudo le palpebre. Vedo solo tre cose alla volta.', desc: 'In questo battito la fila ha al massimo 3 carte.' },
    odio: { icon: '>:(', kind: 'threat', w: 2, say: 'Il colore {c} mi ricorda qualcosa. Non lo sopporto.', desc: 'In questo battito le carte {c} valgono la meta\'.' },
    furto: { icon: '[x]', kind: 'threat', w: 1.5, say: 'Ti porto via un ricordo. Lo tengo io.', desc: 'Ti ha tolto una carta dalla mano: {card}.' },
    cieco: { icon: '( )', kind: 'threat', w: 1.5, say: 'Non guardo niente. Non voglio vedere.', desc: 'In questo battito non c\'e\' sguardo (un Lampo lo riaccende).' },
    lacrime: { icon: 'T_T', kind: 'chance', w: 1.5, say: 'Sto per piangere. Colpiscimi adesso, se hai coraggio.', desc: 'In questo battito il colpo vale x1,5.' },
    sfida: { icon: '!!', kind: 'chance', w: 1.5, say: 'Fammi vedere una catena vera. Almeno quattro.', desc: 'Se la fila ha una catena di 4 o piu\', il colpo vale x2.' }
  };
  const DISCARDS = 2; // scarti per seduta

  // Eventi casuali a inizio battito (dalla seduta 2, circa 1 battito su 9)
  const EVENTS = {
    lacrima: { icon: '~', w: 3, title: 'UNA LACRIMA CADE', say: 'Mi e\' scappata una lacrima. Tienila, se ti serve.', desc: '+3 lacrime.' },
    ricordo: { icon: '*', w: 3, title: 'UN RICORDO RIAFFIORA', say: 'Questa carta... la conosco. Brilla piu\' di prima.', desc: 'Una carta della tua mano guadagna +2 per sempre: {card}.' },
    eclisse: { icon: '@', w: 2, title: 'ECLISSE', say: 'Si fa buio. Per un attimo vedo tutti i colori insieme.', desc: 'In questo battito lo sguardo vale per tutti i colori.' },
    sbatte: { icon: '-', w: 2, title: 'BATTITO IMPROVVISO', say: 'Ho sbattuto le palpebre. Il mondo si e\' rimescolato.', desc: 'Hai una mano nuova.' },
    adrenalina: { icon: '!', w: 1, title: 'ADRENALINA', say: 'Il cuore accelera. Il tuo, o il mio?', desc: '+1 battito in questa seduta.' }
  };

  const NEWS = {
    gaze: {
      title: 'Lo sguardo',
      text: 'Da ora l\'occhio <b>fissa un colore</b> a ogni battito: lo vedi dal lato verso cui guarda. Le carte di quel colore valgono <b>il doppio</b>.'
    },
    shop: {
      title: 'L\'Ottico',
      text: 'Ogni seduta vinta ti dà <b>Lacrime</b> (di più se avanzi battiti). Tra una seduta e l\'altra le spendi dall\'Ottico per comprare carte più forti o dimenticarne una debole. Alcune carte hanno un <b>effetto</b> scritto in basso (bordo =====): passaci sopra col mouse per leggerlo.'
    },
    noia: {
      title: 'La noia',
      text: 'Se un battito fa <b>meno del 12% della soglia</b>, l\'occhio ride di te e <b>recupera</b> l\'8% della barra.'
    },
    lenses: {
      title: 'Le lenti',
      text: 'L\'Ottico ora vende <b>lenti</b>: bonus permanenti che restano con te per tutta la partita. Ne puoi portare 3, e all\'Ottico puoi comprare altri posti con le lacrime, fino a 5. Arrivano anche effetti più forti: Pupilla, Lampo e Bicolore.'
    },
    rabbia: {
      title: 'La rabbia',
      text: 'Quando l\'occhio è oltre metà barra si <b>arrabbia e socchiude le palpebre</b>: la fila si accorcia a <b>4 carte</b>.'
    },
    special: {
      title: 'Carte speciali',
      text: 'All\'Ottico compaiono la <b>Lacrima</b> (prende il colore della carta prima e continua la catena) e il <b>Battito</b> (scarta la mano e ne peschi una nuova, senza occupare la fila).'
    },
    intent: {
      title: 'Le intenzioni',
      text: 'Da ora a ogni battito l\'occhio <b>annuncia cosa fara\'</b>: lo leggi sotto la barra. A volte e\' una <b>minaccia</b> (fila corta, un colore che odia, una carta rubata), a volte un\'<b>occasione</b> (colpo x1,5, oppure colpo x2 se fai una catena da 4).'
    },
    skip: {
      title: 'Il ciclo dello sguardo',
      text: 'Le sedute vanno a cicli di 4: <b>distratto</b> (soglia bassa), <b>attento</b>, <b>fisso</b> (soglia alta) e, dalla seduta 8, un <b>occhio speciale</b>. Le sedute distratte e attente si possono <b>saltare</b>: non le giochi, ricevi subito un premio e passi lo stesso dall\'Ottico.'
    },
    curse: {
      title: 'Oggetti maledetti',
      text: 'Ogni tanto l\'Ottico tira fuori qualcosa da sotto il banco: un oggetto <b>maledetto</b>, col bordo rosso. Costa poco e rende molto, ma ha un <b>difetto</b>. Le lenti maledette non si possono togliere; le carte maledette costano 4 lacrime per dimenticarle.'
    },
    boss: {
      title: 'Gli occhi speciali',
      text: 'Dalla seduta 8, e poi ogni 4 sedute, arriva un occhio diverso con una regola tutta sua. Il gioco non finisce: le soglie salgono sempre. Fin dove arrivi?'
    }
  };

  const BOSSES = {
    rettile: { name: 'Occhio di Rettile', morph: 'reptile', iris: 'hazel', desc: 'Le carte di un colore diverso dallo sguardo valgono la metà.' },
    bionico: { name: 'Occhio Bionico', morph: 'bionic', iris: 'emerald', desc: 'Il moltiplicatore non supera mai x3.' },
    ciclope: { name: 'Occhio Ciclope', morph: 'human', iris: 'violet', desc: 'Fissa un solo colore per tutta la seduta: le carte di quel colore non superano x2 di catena.' },
    cieco: { name: 'Occhio Cieco', morph: 'human', iris: 'cyan', desc: 'Non guarda nessun colore: niente sguardo, nemmeno col Lampo. In cambio, le carte da x2 di catena in su hanno +1 al moltiplicatore.' },
    bendato: { name: 'Occhio Bendato', morph: 'reptile', iris: 'hazel', desc: 'Non vedi i punti delle carte finche\' non chiudi lo sguardo.' }
  };

  const LENSES = {
    lenteC: { name: 'Lente Ciano', desc: 'Le carte (o) Ciano valgono +2.' },
    lenteA: { name: 'Lente Ambra', desc: 'Le carte (^) Ambra valgono +2.' },
    lenteV: { name: 'Lente Viola', desc: 'Le carte (*) Viola valgono +2.' },
    monocolo: { name: 'Monocolo', desc: 'La prima carta della fila vale il doppio.' },
    spessa: { name: 'Lente spessa', desc: 'Le carte del colore guardato valgono x3 invece di x2.' },
    prisma: { name: 'Prisma', desc: 'Quando una catena arriva a 4 carte, +40 punti.' },
    sole: { name: 'Occhiali da sole', desc: 'Ogni carta vale +1, e la noia e la rabbia non ti toccano piu\'.' },
    bifocale: { name: 'Bifocale', desc: '+1 battito in ogni seduta.' },
    graffiata: { name: 'Lente graffiata', desc: 'Le carte normali da 1 e da 2 valgono 5.' },
    contatto: { name: 'Lente a contatto', desc: 'Le carte della prima catena della fila hanno +1 al moltiplicatore.' },
    caleidoscopio: { name: 'Caleidoscopio', desc: 'Ogni colore diverso nella fila da\' +6 punti al colpo.' },
    appannata: { name: 'Lente appannata', desc: 'Il colpo vale il 40% in piu\', ma non vedi i punti finche\' non chiudi lo sguardo.' },
    ciglia: { name: 'Ciglia finte', desc: 'In mano hai 6 carte invece di 5.' },
    lacrimale: { name: 'Lente lacrimale', desc: 'Ogni seduta vinta ti da\' 7 lacrime in piu\'.' },
    incisa: { name: 'Lente incisa', desc: 'Le carte con un effetto hanno +2 al numero.' },
    // MALEDETTE: piu' forti, con un difetto, e non si tolgono
    vetro: { curse: true, name: 'Occhio di vetro', desc: 'Le carte del colore guardato valgono x4 invece di x2. Ma tutte le altre valgono la meta\'.' },
    insanguinata: { curse: true, name: 'Lente insanguinata', desc: 'Ogni colpo vale il 50% in piu\'. Ma dopo ogni battito la barra scende dell\'8%.' },
    crepata: { curse: true, name: 'Lente crepata', desc: 'Ogni carta ha +1 al moltiplicatore. Ma la fila ha un posto in meno.' },
    nero: { curse: true, name: 'Monocolo nero', desc: 'La prima carta della fila vale x3. Ma l\'ultima, se non e\' anche la prima, vale 0.' },
    pesante: { curse: true, name: 'Lente pesante', desc: '+2 battiti in ogni seduta. Ma la fila ha un posto in meno.' }
  };

  const SPECIALS = {
    lacrima: { name: 'LACRIMA', foot: '~LACRIMA~', value: 3, note: 'Continua la catena di qualsiasi colore', price: 4 },
    battito: { name: 'BATTITO', foot: '~BATTITO~', value: 0, note: 'Scarta la mano e ne peschi una nuova. Non va in fila', price: 3 },
    lacrimanera: { curse: true, name: 'LACRIMA NERA', foot: '~ NERA! ~', value: 9, note: 'Vale 9 e continua ogni catena. Ma l\'occhio si offende: nel battito dopo la fila ha al massimo 3 carte', price: 3 }
  };

  // Effetti stampati su carte colorate: continuano le catene come le carte normali.
  // label: 9 caratteri esatti, e' la riga in basso della carta ASCII.
  const SHORT = {
    eco: 'ripete la carta prima', ciglio: '+2 carte al battito dopo', slancio: 'la catena sale di 2',
    pupilla: 'la prossima vale x2', lampo: 'sposta lo sguardo qui', bicolore: 'vale per 2 colori',
    lacrima: 'continua ogni catena', battito: 'nuova mano',
    lacrimanera: 'vale 9, poi l\'occhio si offende', spina: '+4, ma spezza la catena', azzardo: '1 colore x2, piu\' colori x0,75'
  };
  const EFFECTS = {
    eco:      { label: '  ~ECO~  ', name: 'Eco', desc: 'Oltre ai suoi punti, ripete i punti della carta subito prima.', from: 3, price: 2 },
    ciglio:   { label: ' CIGLIO+ ', name: 'Ciglio', desc: 'Al prossimo battito hai 2 carte in piu\' in mano.', from: 3, price: 2 },
    slancio:  { label: ' SLANCIO ', name: 'Slancio', desc: 'Fa salire la catena di 2 invece che di 1: lei e tutte le carte dopo nella stessa catena hanno +1 al moltiplicatore. Funziona solo il primo Slancio della fila: un secondo vale come una carta normale.', from: 3, price: 2 },
    pupilla:  { label: 'PUPILLA2x', name: 'Pupilla', desc: 'La carta giocata dopo vale il doppio.', from: 5, price: 3 },
    lampo:    { label: ' LAMPO!  ', name: 'Lampo', desc: 'In questo battito l\'occhio guarda il colore di questa carta, anche per le carte messe prima.', from: 5, price: 3 },
    bicolore: { label: 'BICOLORE ', name: 'Bicolore', desc: 'Ha due colori: continua la catena di entrambi.', from: 5, price: 3 },
    spina: { curse: true, label: ' SPINA!  ', name: 'Spina', desc: 'Vale +4. Ma spezza la catena: la carta dopo riparte da x1.', from: 6, price: 1 },
    azzardo: { curse: true, label: 'AZZARDO? ', name: 'Azzardo', desc: 'Se la fila ha un solo colore il colpo vale x2. Se ne ha di piu\', vale tre quarti.', from: 6, price: 1 }
  };

  // Esempi pratici per la scheda della carta e il catalogo
  // Frase semplice che accompagna l'esempio con le mini carte
  const EXAMPLES = {
    base: 'Tre carte ciano di fila: la catena sale a ogni carta. Se in mezzo cambi colore, la catena riparte da x1.',
    eco: 'Mettila dopo una carta dello stesso colore, cosi\' la catena continua: oltre ai suoi punti ripete quelli della carta prima.',
    ciglio: 'Non cambia i punti di questo battito: in quello dopo hai 7 carte in mano invece di 5.',
    slancio: 'Fa salire la catena di 2: lei e tutte le carte dopo hanno un moltiplicatore in piu\'. Rende di piu\' come prima carta della fila. Se ne giochi due nello stesso battito, il secondo vale come una carta normale.',
    pupilla: 'Raddoppia la carta che metti subito dopo: mettila prima della tua carta piu\' forte.',
    lampo: 'Qui l\'occhio guardava il viola: la Lampo ciano sposta lo sguardo sul ciano e tutte le ciano del battito valgono doppio.',
    bicolore: 'Ha due colori: la carta dopo puo\' essere dell\'uno o dell\'altro senza spezzare la catena.',
    lacrima: 'Continua la catena di qualsiasi colore: la tiene viva anche quando non hai la carta giusta.',
    battito: 'Non va nella fila: scarta la tua mano e ne peschi 5 nuove.',
    lacrimanera: 'Come la Lacrima continua ogni catena, ma vale 9. Il prezzo: nel battito dopo l\'occhio socchiude, e la fila ha solo 3 posti.',
    spina: 'Vale 4 in piu\', ma la carta dopo di lei riparte da x1: mettila in fondo alla catena.',
    azzardo: 'Con una fila di un solo colore il colpo raddoppia. Con colori misti vale solo tre quarti.'
  };

  // Esempi con le mini carte: i punti si calcolano con le regole vere del gioco
  // [colore, valore, effetto, secondo colore]; colore 'x' = carta speciale
  const EXAMPLE_ROWS = {
    base: { row: [['c', 2], ['c', 3], ['c', 4]], without: [['c', 2], ['a', 3], ['c', 4]], broken: true },
    eco: { row: [['c', 3], ['c', 4, 'eco']], without: [['c', 3], ['c', 4]] },
    slancio: { row: [['c', 2, 'slancio'], ['c', 3], ['c', 4]], without: [['c', 2], ['c', 3], ['c', 4]] },
    pupilla: { row: [['a', 3, 'pupilla'], ['a', 4]], without: [['a', 3], ['a', 4]] },
    lampo: { row: [['c', 3, 'lampo'], ['c', 4]], without: [['c', 3], ['c', 4]], gaze: 'v' },
    bicolore: { row: [['c', 2, 'bicolore', 'a'], ['a', 3], ['a', 4]], without: [['c', 2], ['a', 3], ['a', 4]] },
    lacrima: { row: [['c', 3], ['x', 3, 'lacrima'], ['c', 4]], without: [['c', 3], ['a', 3], ['c', 4]] },
    ciglio: { single: ['c', 3, 'ciglio'] },
    battito: { single: ['x', 0, 'battito'] },
    lacrimanera: { row: [['c', 3], ['x', 9, 'lacrimanera'], ['c', 4]], without: [['c', 3], ['x', 3, 'lacrima'], ['c', 4]] },
    spina: { row: [['c', 3], ['c', 4, 'spina'], ['c', 5]], without: [['c', 3], ['c', 4], ['c', 5]] },
    azzardo: { single: ['a', 5, 'azzardo'] }
  };

  // Doni iniziali: si sbloccano battendo il record (seduta raggiunta) e se ne sceglie uno a partita
  const GIFTS = [
    { id: 'eco', need: 3, name: 'Eco nel mazzo', desc: 'Parti con una carta Eco ciano da 3.' },
    { id: 'pupilla', need: 5, name: 'Pupilla nel mazzo', desc: 'Parti con una carta Pupilla ambra da 4.' },
    { id: 'lente', need: 7, name: 'Lente in tasca', desc: 'Parti con una lente a caso.' },
    { id: 'lacrime', need: 9, name: 'Lacrime da parte', desc: 'Parti con 15 lacrime per il primo Ottico.' },
    { id: 'bicolore', need: 12, name: 'Doppio colore', desc: 'Parti con due carte Bicolore da 5.' },
    { id: 'patto', need: 10, name: 'Patto oscuro', desc: 'Parti con una lente maledetta a caso.' },
    { id: 'lucido', need: 14, name: 'Occhio lucido', desc: '+2 scarti in ogni seduta.' },
    { id: 'slancio', need: 16, name: 'Slancio e pupilla', desc: 'Parti con uno Slancio e una Pupilla di colori diversi, da 4 o 5.' },
    { id: 'posto', need: 18, name: 'Tasca in piu\'', desc: 'Parti con 4 posti per le lenti.' },
    { id: 'cuore', need: 20, name: 'Cuore saldo', desc: '+1 battito nelle prime 4 sedute.' }
  ];

  /* ========================================================================
     REGOLE
     ======================================================================== */
  let uid = 1;
  const mk = (color, value, kind = 'normal', fx = null, color2 = null) => ({ uid: uid++, color, value, kind, fx, color2 });

  const R = {
    fxHandler: null,
    fx(kind, ...args) { if (R.fxHandler) R.fxHandler(kind, ...args); },

    has(G, f) { return (f === 'noia' && G.eye === 'stanco') || G.seduta >= FEATURES[f]; },
    lv(G, k) { return (G.level || 1) >= k; },
    // Posto nel ciclo: 1a distratto, 2a attento, 3a fisso, 4a occhio speciale (dalla seduta 8; prima, fisso)
    tier(n) {
      const pos = (n - 1) % 4;
      return pos === 3 ? (n >= FEATURES.boss ? 'boss' : 'fisso') : TIERS[pos];
    },
    // Soglia della curva fissa (senza tener conto del mazzo)
    curveOf(G, n) {
      const tr = R.tier(n);
      let k = R.levelK(G, tr) * TIER_K[tr];
      if (R.lv(G, 8)) k *= 0.75; // Intensità 8: 3 battiti, ma soglie piu' basse
      return Math.max(5, Math.round((targetFor(n) * k) / 5) * 5);
    },
    levelK(G, tr) {
      let k = R.lv(G, 2) ? 1.1 : 1;
      if (G.eye === 'bambino') k *= 0.8;
      if (tr === 'boss' && R.lv(G, 7)) k *= 1.2;
      return k;
    },
    // Soglia vera: la curva, oppure di piu' se il mazzo e' forte. La forza usata e' quella
    // misurata a inizio della seduta prima (gli acquisti contano una seduta dopo) e non scende mai.
    adaptOf(G, n) {
      if (n < ADAPT_FROM || !G.powerRef) return 0;
      const tr = R.tier(n);
      return Math.round((G.powerRef * R.blinksFor(G) * ADAPT_K[tr] * R.levelK(G, tr)) / 5) * 5;
    },
    targetOf(G, n) { return Math.max(R.curveOf(G, n), R.adaptOf(G, n)); },
    blinksFor(G) { return (R.lv(G, 8) ? 3 : BATTITI) + (R.lens(G, 'bifocale') ? 1 : 0) + (R.lens(G, 'pesante') ? 2 : 0); },
    // Forza del mazzo: il miglior colpo medio con una mano pescata a caso
    // (sguardo a caso, senza boss, intenzioni ed eventi)
    deckPower(G) {
      const pool = G.deck.filter((c) => c.kind !== 'battito');
      if (!pool.length) return 0;
      const size = Math.min(R.handSize(G), pool.length);
      const T = Object.assign({}, G, { intent: null, event: null, boss: null, memory: [], jealousOf: null, score: 0, target: 1, row: [] });
      const samples = size > 5 ? 10 : 20;
      let sum = 0;
      for (let s = 0; s < samples; s++) {
        T.gaze = R.has(G, 'gaze') ? pick(COLORS) : null;
        sum += R.bestStrike(T, shuffle(pool.slice()).slice(0, size));
      }
      return sum / samples;
    },
    // Il colpo piu' forte possibile con queste carte: prova tutti gli ordini
    bestStrike(G, cards) {
      const max = R.rowMax(G);
      const used = new Array(cards.length).fill(false);
      const seq = [];
      let best = 0;
      (function dfs() {
        if (seq.length) best = Math.max(best, R.rowPoints(G, seq).total);
        if (seq.length >= max) return;
        for (let i = 0; i < cards.length; i++) {
          if (used[i]) continue;
          used[i] = true; seq.push(cards[i]); dfs(); seq.pop(); used[i] = false;
        }
      })();
      return best;
    },
    // Occhi speciali: alla seduta 8, poi ogni 4 sedute
    isBoss(G, n) { return R.tier(n) === 'boss'; },
    // Le sedute distratte e attente si possono saltare, in cambio di un premio (dalla seduta 5)
    canSkip(G) {
      return G.mode === 'play' && G.seduta >= FEATURES.skip && R.tier(G.seduta) === 'distratto'
        && !G.row.length && G.battiti === G.maxBattiti && G.score === 0 && !!G.skipRewards;
    },
    // due premi: il primo per la seduta distratta, il secondo per l'attenta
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
      if (kind === 'lacrime') r.n = 15 + 2 * G.seduta;
      if (kind === 'card') {
        const pool = Object.keys(EFFECTS).filter((k) => !EFFECTS[k].curse && G.seduta >= EFFECTS[k].from);
        r.card = mk(pick(COLORS), pick([6, 7, 8]), 'normal', pick(pool));
        if (r.card.fx === 'bicolore') r.card.color2 = pick(COLORS.filter((c) => c !== r.card.color));
      }
      if (kind === 'lens') r.lens = pick(R.lensPool(G).filter((id) => !G.lenses.includes(id) && !(other && other.lens === id)));
      if (kind === 'lens' && !r.lens) { r.kind = 'lacrime'; r.n = 15 + 2 * G.seduta; }
      return r;
    },
    // salta 1 (la distratta) o 2 sedute (distratta e attenta), prendendo i premi corrispondenti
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
      G.discard.push(...G.hand, ...G.row);
      G.bonusDiscardNext = discards;
      // dall'Ottico ci vai lo stesso: poi si riparte dalla seduta dopo quelle saltate
      G.seduta += n - 1;
      G.hand = [];
      G.row = [];
      G.mode = 'shop';
      R.openShop(G);
      return true;
    },
    lensPool(G) { return Object.keys(LENSES).filter((id) => !LENSES[id].curse && (!LENS_LOCK[id] || (G.unlocked || []).includes(id))); },
    handSize(G) { return HAND + (R.lens(G, 'ciglia') ? 1 : 0); },
    isTear(c) { return c.kind === 'lacrima' || c.kind === 'lacrimanera'; },
    lens(G, id) { return G.lenses.includes(id); },
    progress(G) { return G.target ? G.score / G.target : 0; },
    rowMax(G) {
      let m = R.has(G, 'rabbia') && R.progress(G) >= 0.5 && !R.lens(G, 'sole') ? 4 : 5;
      if (G.intent && G.intent.id === 'socchiude') m = Math.min(m, 3);
      if (R.lens(G, 'crepata')) m -= 1;
      if (R.lens(G, 'pesante')) m -= 1;
      return m;
    },

    newRun(level = 1, unlocked = [], eye = 'occhio') {
      const deck = [];
      for (const c of COLORS) for (let v = 1; v <= 4; v++) deck.push(mk(c, v));
      const G = {
        seduta: 0, target: 0, score: 0, battiti: 0, beatPts: 0,
        deck, drawPile: [], hand: [], row: [], discard: [],
        lacrime: 0, lenses: [], gaze: null, boss: null,
        mode: 'play', shop: null, removedThisShop: false,
        lastGain: 0, stats: { cards: 0, best: 0, total: 0, bestHit: 0 },
        level: clamp(level, 1, MAX_LEVEL), unlocked: unlocked.slice(), eye: EYES[eye] ? eye : 'occhio', lensSlots: LENS_SLOTS
      };
      R.startSeduta(G, 1);
      return G;
    },

    startSeduta(G, n) {
      G.seduta = n;
      G.target = R.targetOf(G, n);
      G.curve = R.curveOf(G, n);
      G.adapted = G.target > G.curve;
      // la forza misurata adesso decide la soglia della seduta dopo (e non scende mai)
      G.powerRef = Math.max(G.powerRef || 0, R.deckPower(G));
      G.sedHits = [];
      G.score = 0;
      G.beatPts = 0;
      G.maxBattiti = (R.lv(G, 8) ? 3 : BATTITI) + (R.lens(G, 'bifocale') ? 1 : 0) + (R.lens(G, 'pesante') ? 2 : 0) + (G.giftHeart && n <= 4 ? 1 : 0);
      G.battiti = G.maxBattiti;
      G.boss = R.isBoss(G, n) ? pick(Object.keys(BOSSES)) : null;
      G.usedDiscard = false;
      G.playedColors = [];
      G.memory = [];
      G.offended = false;
      G.lastCount = null;
      G.jealousOf = null;
      G.drawPile = shuffle(G.deck.slice());
      G.hand = [];
      G.row = [];
      G.discard = [];
      G.mode = 'play';
      G.discards = (R.lv(G, 3) ? 1 : DISCARDS) + (G.giftDiscard || 0) + (G.bonusDiscardNext || 0);
      G.bonusDiscardNext = 0;
      G.skipRewards = null;
      G.skipOffered = false;
      if (G.seduta >= FEATURES.skip && R.tier(n) === 'distratto') R.rollSkipRewards(G);
      G.bossColor = G.boss === 'ciclope' ? pick(COLORS) : null;
      G.adrenaline = 0;
      G.event = null;
      G.oneShot = false;
      R.drawTo(G, R.handSize(G));
      R.rollGaze(G);
      R.rollIntent(G);
    },

    // Sceglie l'intenzione dell'occhio per questo battito
    rollIntent(G) {
      G.intent = null;
      if (G.offended) { G.offended = false; G.intent = { id: 'socchiude' }; return; }
      if (!R.has(G, 'intent')) return;
      const pool = Object.keys(INTENTS).filter((id) =>
        (id !== 'cieco' || R.has(G, 'gaze')) && (id !== 'furto' || G.hand.length > 3));
      // Le minacce si fanno piu' frequenti con le sedute; all'inizio prevalgono calma e occasioni
      const threat = clamp(0.35 + G.seduta * 0.07, 0.35, 1.2) * (R.lv(G, 6) ? 1.5 : 1);
      const wOf = (id) => INTENTS[id].w * (INTENTS[id].kind === 'threat' ? threat : 1);
      const total = pool.reduce((a, id) => a + wOf(id), 0);
      let r = Math.random() * total;
      let id = pool[pool.length - 1];
      for (const k of pool) { if (r < wOf(k)) { id = k; break; } r -= wOf(k); }
      G.intent = { id };
      if (id === 'odio') G.intent.color = pick(COLORS);
      if (id === 'furto') {
        const i = Math.floor(Math.random() * G.hand.length);
        const card = G.hand.splice(i, 1)[0];
        G.discard.push(card);
        G.intent.stolen = card;
      }
    },

    rollEvent(G) {
      G.event = null;
      if (G.seduta < 2 || Math.random() > 0.11) return;
      const ids = Object.keys(EVENTS);
      const total = ids.reduce((a, id) => a + EVENTS[id].w, 0);
      let r = Math.random() * total;
      let id = ids[0];
      for (const k of ids) { if (r < EVENTS[k].w) { id = k; break; } r -= EVENTS[k].w; }
      G.event = { id };
      if (id === 'lacrima') G.lacrime += 3;
      else if (id === 'adrenalina') { G.battiti += 1; G.adrenaline = (G.adrenaline || 0) + 1; }
      else if (id === 'ricordo') {
        const pool = G.hand.filter((c) => c.kind === 'normal' && c.value < 9);
        if (!pool.length) { G.event = null; return; }
        const c = pick(pool);
        c.value = Math.min(9, c.value + 2);
        c.up = (c.up || 0) + 2;
        G.event.card = c;
      } else if (id === 'sbatte') {
        const n = G.hand.length;
        G.discard.push(...G.hand);
        G.hand = [];
        R.drawTo(G, n);
      }
      R.fx('event', G.event);
    },

    // Scarto: fino a 3 carte dalla mano tornano negli scarti e se ne pescano altrettante
    discardCards(G, uids) {
      if (G.mode !== 'play' || G.discards <= 0 || !uids.length) return false;
      const take = G.hand.filter((c) => uids.includes(c.uid)).slice(0, 3);
      if (!take.length) return false;
      G.hand = G.hand.filter((c) => !take.includes(c));
      G.discard.push(...take);
      for (let k = 0; k < take.length; k++) {
        if (!G.drawPile.length) { G.drawPile = shuffle(G.discard.filter((c) => !take.includes(c))); G.discard = take.slice(); }
        if (G.drawPile.length) G.hand.push(G.drawPile.pop());
      }
      G.discards--;
      G.usedDiscard = true;
      return true;
    },

    rollGaze(G) {
      G.gaze = !R.has(G, 'gaze') || G.boss === 'cieco' ? null : G.boss === 'ciclope' ? G.bossColor : pick(COLORS);
      // Occhio Geloso: guarda il colore che hai trascurato nel battito prima
      if (G.gaze && G.eye === 'geloso' && G.lastCount && G.boss !== 'ciclope') {
        const min = Math.min(...COLORS.map((c) => G.lastCount[c] || 0));
        G.gaze = pick(COLORS.filter((c) => (G.lastCount[c] || 0) === min));
      }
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

    // Catene: per ogni carta della fila, lunghezza della catena e colori che la tengono viva.
    // Una carta Bicolore ha due colori; la Lacrima vale come qualsiasi colore.
    colorsOf(card) {
      if (card.kind === 'lacrima' || card.kind === 'lacrimanera') return null;
      return card.color2 ? [card.color, card.color2] : [card.color];
    },
    chains(row) {
      const out = [];
      let cur = null; // colori che possono continuare la catena (null = qualsiasi)
      let chain = 0;
      let prev = null;
      let surged = false; // solo il primo Slancio della fila conta: gli altri sono carte normali
      for (const card of row) {
        if (prev && prev.fx === 'spina') { chain = 0; cur = null; }
        prev = card;
        const own = R.colorsOf(card);
        if (own === null) {
          chain = chain === 0 ? 1 : chain + 1;
        } else {
          const meet = chain === 0 ? [] : cur === null ? own : own.filter((c) => cur.includes(c));
          if (meet.length) { chain++; cur = meet; } else { chain = 1; cur = own; }
        }
        // Slancio conta come due anelli: alza lei e tutte le carte dopo nella stessa catena
        const surge = card.fx === 'slancio' && !surged;
        if (surge) { chain++; surged = true; }
        const colors = cur ? cur.slice() : COLORS.slice();
        out.push({ chain, colors, color: colors[0], surge });
      }
      return out;
    },

    valueOf(G, card, colors) {
      let v = card.value;
      if (R.lens(G, 'graffiata') && card.kind === 'normal' && v <= 2) v = 5;
      if (R.lens(G, 'incisa') && card.fx) v += 2;
      if (R.lens(G, 'sole')) v += 1;
      if (card.fx === 'spina') v += 4;
      if (G.eye === 'geloso' && G.jealousOf && card.color === G.jealousOf && card.kind === 'normal') v = Math.max(1, v - 1);
      const LENS_OF = { c: 'lenteC', a: 'lenteA', v: 'lenteV' };
      if (colors.some((c) => R.lens(G, LENS_OF[c]))) v += 2;
      return v;
    },

    // Colore guardato per questa fila: una carta Lampo lo sposta per tutto il battito
    gazeFor(G, row) {
      if (!R.has(G, 'gaze')) return G.gaze;
      if (G.boss === 'cieco') return null;
      let g = G.intent && G.intent.id === 'cieco' ? null : G.gaze;
      for (const c of row) if (c.fx === 'lampo') g = c.color;
      return g;
    },

    // Questa carta fa parte della prima catena del battito? (per la Lente a contatto)
    inFirstChain(row, i) {
      const chs = R.chains(row);
      for (let j = 1; j <= i; j++) if (chs[j].chain <= (chs[j].surge ? 2 : 1)) return false;
      return true;
    },
    multAt(G, row, i, info) {
      const card = row[i];
      let mult = info.chain;
      if (G.boss === 'ciclope' && (R.colorsOf(card) || []).includes(G.bossColor)) mult = Math.min(mult, 2);
      if (G.boss === 'cieco' && info.chain >= 2) mult += 1;
      if (R.lens(G, 'contatto') && R.inFirstChain(row, i)) mult += 1;
      if (R.lens(G, 'crepata')) mult += 1;
      if (G.boss === 'bionico') mult = Math.min(mult, 3);
      return mult;
    },
    rowSig(row) { return row.map((c) => (R.isTear(c) ? 'x' : c.color + (c.color2 || ''))).join(''); },
    hidden(G) { return G.boss === 'bendato' || R.lens(G, 'appannata'); },

    pointsAt(G, row, i) {
      const info = R.chains(row)[i];
      const card = row[i];
      const gaze = R.gazeFor(G, row);
      const mult = R.multAt(G, row, i, info);
      const inGaze = (G.event && G.event.id === 'eclisse') || (!!gaze && info.colors.includes(gaze));
      let pts = R.valueOf(G, card, info.colors) * mult;
      if (inGaze) pts *= R.lens(G, 'vetro') ? 4 : R.lens(G, 'spessa') ? 3 : 2;
      else if (R.lens(G, 'vetro') && gaze) pts = Math.floor(pts * 0.5);
      if (G.boss === 'rettile' && !inGaze) pts = Math.floor(pts / 2);
      if (G.intent && G.intent.id === 'odio' && info.colors.length === 1 && info.colors[0] === G.intent.color) pts = Math.floor(pts / 2);
      if (i > 0 && row[i - 1].fx === 'pupilla') pts *= 2;
      if (i === 0 && R.lens(G, 'monocolo')) pts *= 2;
      if (i === 0 && R.lens(G, 'nero')) pts *= 3;
      if (R.lens(G, 'nero') && row.length > 1 && i === row.length - 1) pts = 0;
      if (info.chain >= 4 && R.lens(G, 'prisma') && (i === 0 || R.chains(row)[i - 1].chain < 4)) pts += 40; // una volta, quando la catena arriva a 4
      if (card.fx === 'eco' && i > 0) pts += R.pointsAt(G, row, i - 1).pts;
      return { pts, mult, color: inGaze ? gaze : info.color };
    },

    // Totale previsto della fila: i danni partono solo quando si chiude lo sguardo
    rowPoints(G, row = G.row) {
      const list = row.map((_, i) => R.pointsAt(G, row, i).pts);
      let total = list.reduce((a, b) => a + b, 0);
      let bonus = 1;
      if (G.intent && G.intent.id === 'lacrime') bonus = 1.5;
      if (G.intent && G.intent.id === 'sfida' && row.length && Math.max(...R.chains(row).map((c) => c.chain)) >= 4) bonus = 2;
      if (R.lens(G, 'caleidoscopio')) {
        const cols = new Set();
        for (const c of row) for (const col of R.colorsOf(c) || []) cols.add(col);
        total += cols.size * 6;
      }
      if (R.lens(G, 'appannata')) bonus *= 1.4;
      if (R.lens(G, 'insanguinata')) bonus *= 1.5;
      let gamble = 0;
      if (row.some((c) => c.fx === 'azzardo')) {
        const cols = new Set();
        for (const c of row) for (const col of R.colorsOf(c) || []) cols.add(col);
        gamble = cols.size <= 1 ? 2 : 0.75;
        bonus *= gamble;
      }
      let repeat = false;
      let mirror = 0;
      if (G.eye === 'antico' && row.length && (G.memory || []).includes(R.rowSig(row))) { bonus *= 0.5; repeat = true; }
      if (G.eye === 'specchio' && list.length >= 2) { mirror = Math.floor(Math.max(...list) / 4); total -= mirror; }
      total = Math.max(0, Math.round(total * bonus));
      return { list, total, bonus, repeat, mirror, gamble };
    },

    preview(G, card) {
      if (card.kind === 'battito') return null;
      const row = G.row.concat([card]);
      const p = R.pointsAt(G, row, row.length - 1);
      // col Monocolo nero l'ultima vale 0, ma la carta prima torna a valere: conta la differenza
      if (R.lens(G, 'nero') && G.row.length) return Object.assign({}, p, { pts: R.rowGain(G, row) });
      return p;
    },
    rowGain(G, row) {
      const sum = (r) => r.reduce((a, _, i) => a + R.pointsAt(G, r, i).pts, 0);
      return sum(row) - sum(row.slice(0, -1));
    },

    // Spiega da dove vengono i punti di una carta se giocata adesso
    explain(G, card) {
      if (card.kind === 'battito') return { parts: [t('ex.blink1'), t('ex.blink2')], pts: 0 };
      const row = G.row.concat([card]);
      const i = row.length - 1;
      const info = R.chains(row)[i];
      const parts = [];
      const base = R.valueOf(G, card, info.colors);
      parts.push(t('ex.value', { v: base }) + (base !== card.value ? t('ex.base', { b: card.value }) : ''));
      const mult = R.multAt(G, row, i, info);
      parts.push(t('ex.chain', { m: mult }) + (info.surge ? t('ex.surge') : '') + (info.chain === 1 ? t('ex.new') : ''));
      const gz = R.gazeFor(G, row);
      const inGaze = (G.event && G.event.id === 'eclisse') || (!!gz && info.colors.includes(gz));
      if (inGaze) parts.push(t('ex.gaze', { m: R.lens(G, 'vetro') ? 4 : R.lens(G, 'spessa') ? 3 : 2 }) + (row.some((c) => c.fx === 'lampo') ? t('ex.flash') : ''));
      else if (R.lens(G, 'vetro') && gz) parts.push(t('ex.glass'));
      if (R.lens(G, 'crepata')) parts.push(t('ex.cracked'));
      if (i === 0 && R.lens(G, 'nero')) parts.push(t('ex.blackFirst'));
      if (R.lens(G, 'nero') && row.length > 1 && i === row.length - 1) parts.push(t('ex.blackLast'));
      if (card.fx === 'spina') parts.push(t('ex.thorn'));
      if (G.boss === 'rettile' && !inGaze) parts.push(t('ex.reptile'));
      if (G.boss === 'ciclope' && (R.colorsOf(card) || []).includes(G.bossColor)) parts.push(t('ex.cyclops'));
      if (G.boss === 'cieco' && info.chain >= 2) parts.push(t('ex.blind'));
      if (R.lens(G, 'contatto') && R.inFirstChain(row, i)) parts.push(t('ex.contact'));
      if (R.lens(G, 'incisa') && card.fx) parts.push(t('ex.incised'));
      if (i > 0 && row[i - 1].fx === 'pupilla') parts.push(t('ex.pupil'));
      if (i === 0 && R.lens(G, 'monocolo')) parts.push(t('ex.mono'));
      if (info.chain >= 4 && R.lens(G, 'prisma') && (i === 0 || R.chains(row)[i - 1].chain < 4)) parts.push(t('ex.prism'));
      if (card.fx === 'eco' && i > 0) parts.push(t('ex.echo', { n: R.pointsAt(G, row, i - 1).pts }));
      return { parts, pts: R.lens(G, 'nero') && i > 0 ? R.rowGain(G, row) : R.pointsAt(G, row, i).pts };
    },

    addCard(G, card) {
      G.deck.push(card);
      G.drawPile.splice(Math.floor(Math.random() * (G.drawPile.length + 1)), 0, card);
    },
    applyGift(G, id) {
      if (id === 'eco') R.addCard(G, mk('c', 3, 'normal', 'eco'));
      else if (id === 'pupilla') R.addCard(G, mk('a', 4, 'normal', 'pupilla'));
      else if (id === 'lente') {
        const l = pick(R.lensPool(G));
        G.lenses.push(l);
        if (l === 'bifocale') { G.battiti += 1; G.maxBattiti += 1; }
      } else if (id === 'lacrime') G.lacrime += 15;
      else if (id === 'patto') {
        G.lenses.push(pick(Object.keys(LENSES).filter((l) => LENSES[l].curse)));
        const l = G.lenses[G.lenses.length - 1];
        if (l === 'pesante') { G.battiti += 2; G.maxBattiti += 2; }
      } else if (id === 'lucido') { G.giftDiscard = 2; G.discards += 2; }
      else if (id === 'slancio') {
        // uno Slancio e una Pupilla di colori diversi, da 4 o 5
        const [c1, c2] = shuffle(COLORS.slice());
        R.addCard(G, mk(c1, 4 + Math.floor(Math.random() * 2), 'normal', 'slancio'));
        R.addCard(G, mk(c2, 4 + Math.floor(Math.random() * 2), 'normal', 'pupilla'));
      } else if (id === 'posto') G.lensSlots = 4;
      else if (id === 'cuore') { G.giftHeart = true; G.battiti += 1; G.maxBattiti += 1; }
      else if (id === 'bicolore') {
        R.addCard(G, mk('c', 5, 'normal', 'bicolore', 'v'));
        R.addCard(G, mk('a', 5, 'normal', 'bicolore', 'c'));
      }
      G.gift = id;
    },

    canPlay(G, i) {
      const card = G.hand[i];
      if (G.mode !== 'play' || !card) return false;
      return card.kind === 'battito' || G.row.length < R.rowMax(G);
    },

    playCard(G, i) {
      if (!R.canPlay(G, i)) return null;
      const card = G.hand.splice(i, 1)[0];
      G.stats.cards++;
      if (card.kind === 'battito') {
        G.discard.push(card, ...G.hand);
        G.hand = [];
        R.drawTo(G, R.handSize(G));
        R.fx('battito');
        return { kind: 'battito', pts: 0 };
      }
      // La carta va nella fila ma non colpisce ancora: si puo' riprendere
      G.row.push(card);
      const r = R.pointsAt(G, G.row, G.row.length - 1);
      return { kind: 'stage', pts: r.pts, mult: r.mult };
    },

    unstage(G, i) {
      if (G.mode !== 'play' || !G.row[i]) return false;
      G.hand.push(G.row.splice(i, 1)[0]);
      G.stats.cards--;
      return true;
    },

    rowFull(G) { return G.mode === 'play' && G.row.length >= R.rowMax(G); },

    endBattito(G) {
      if (G.mode !== 'play') return false;
      // Il colpo: tutti i punti della fila arrivano insieme
      const hit = R.rowPoints(G);
      const extraDraw = 2 * G.row.filter((c) => c.fx === 'ciglio').length;
      G.score += hit.total;
      G.beatPts = hit.total;
      G.lastGain = hit.total;
      G.lastHit = hit;
      (G.sedHits = G.sedHits || []).push(hit.total);
      G.stats.total += hit.total;
      G.stats.bestHit = Math.max(G.stats.bestHit || 0, hit.total);
      for (const p of hit.list) G.stats.best = Math.max(G.stats.best, p);
      const maxChain = G.row.length ? Math.max(...R.chains(G.row).map((c) => c.chain)) : 0;
      const firstBlink = G.battiti === G.maxBattiti + (G.adrenaline || 0);
      for (const c of G.row) for (const col of R.colorsOf(c) || []) if (!G.playedColors.includes(col)) G.playedColors.push(col);
      if (G.row.length) G.memory.push(R.rowSig(G.row));
      if (G.row.some((c) => c.kind === 'lacrimanera')) G.offended = true;
      G.lastCount = {};
      for (const c of G.row) if (c.color && c.kind === 'normal') G.lastCount[c.color] = (G.lastCount[c.color] || 0) + 1;
      const most = Math.max(0, ...Object.values(G.lastCount));
      G.jealousOf = most > 0 ? COLORS.find((c) => G.lastCount[c] === most) : null;
      R.fx('hit', hit);
      if (!G.row.length) R.fx('empty');
      if (maxChain >= 5) R.fx('perfect');
      if (G.score >= G.target) {
        // Crollo al primo battito: "sguardo fatale", con lacrime in piu'
        if (firstBlink) { G.oneShot = true; R.fx('oneshot'); }
        R.win(G);
        return true;
      }
      if (hit.total >= G.target * 0.4) R.fx('devastating');
      if (R.has(G, 'noia') && G.beatPts < G.target * (R.lv(G, 5) ? 0.15 : 0.12) && !R.lens(G, 'sole')) {
        const loss = Math.min(G.score, Math.round(G.target * (R.lv(G, 5) ? 0.11 : 0.08) * (G.eye === 'stanco' ? 2 : 1)));
        if (loss > 0) {
          G.score -= loss;
          R.fx('noia', loss);
        }
      }
      // Occhio Bambino (e Lente insanguinata): tra un battito e l'altro si consola
      const healK = (G.eye === 'bambino' ? 0.05 : 0) + (R.lens(G, 'insanguinata') ? 0.08 : 0);
      if (healK && G.score > 0) {
        const heal = Math.min(G.score, Math.round(G.target * healK));
        G.score -= heal;
        R.fx('heal', heal);
      }
      G.discard.push(...G.row);
      G.row = [];
      G.beatPts = 0;
      G.battiti--;
      if (G.battiti <= 0) {
        G.mode = 'lost';
        R.fx('lost');
        return true;
      }
      R.drawTo(G, Math.min(9, R.handSize(G) + extraDraw));
      R.rollGaze(G);
      R.rollIntent(G);
      R.rollEvent(G);
      R.fx('newBeat');
      return true;
    },

    win(G) {
      if (G.boss) G.stats.bosses = (G.stats.bosses || 0) + 1;
      G.mode = 'won';
      G.reward = 5 + G.seduta + 2 * (G.battiti - 1) + (G.oneShot ? 5 : 0) + (R.lens(G, 'lacrimale') ? 7 : 0)
        + (G.eye === 'stanco' && G.battiti >= 3 ? 3 : 0);
      G.lacrime += G.reward;
      R.fx('crollo');
    },

    afterWin(G) {
      if (G.mode !== 'won') return;
      G.discard.push(...G.row);
      G.row = [];
      if (G.seduta + 1 >= FEATURES.shop) {
        G.mode = 'shop';
        R.openShop(G);
      } else {
        R.startSeduta(G, G.seduta + 1);
      }
    },

    makeShop(G) {
      const next = G.seduta + 1;
      const items = [];
      const fxPool = Object.keys(EFFECTS).filter((k) => next >= EFFECTS[k].from && !EFFECTS[k].curse);
      for (let i = 0; i < 4; i++) {
        const v = pick([2, 3, 3, 4, 4, 5, 5, 6]);
        const card = mk(pick(COLORS), v);
        let price = Math.max(2, v - 1);
        // Almeno una carta con effetto per negozio, poi a caso
        if (fxPool.length && (i === 0 || Math.random() < 0.35)) {
          const f = pick(fxPool);
          card.fx = f;
          if (f === 'bicolore') card.color2 = pick(COLORS.filter((c) => c !== card.color));
          price += EFFECTS[f].price;
        }
        items.push({ type: 'card', card, price });
      }
      if (next >= FEATURES.special) {
        for (const k of shuffle(Object.keys(SPECIALS).filter((k) => !SPECIALS[k].curse)).slice(0, 2)) {
          items.push({ type: 'card', card: mk(null, SPECIALS[k].value, k), price: SPECIALS[k].price });
        }
      }
      if (next >= FEATURES.lenses && G.lenses.length < (G.lensSlots || LENS_SLOTS)) {
        const free = shuffle(R.lensPool(G).filter((id) => !G.lenses.includes(id))).slice(0, 2);
        for (const id of free) items.push({ type: 'lens', lens: id, price: 6 });
      }
      // oggetto maledetto: dalla seduta 6, circa una volta su due
      if (next >= 6 && Math.random() < (G.curseRate != null ? G.curseRate : 0.5)) {
        const freeSlot = G.lenses.length < (G.lensSlots || LENS_SLOTS);
        const cl = shuffle(Object.keys(LENSES).filter((id) => LENSES[id].curse && !G.lenses.includes(id)));
        if (freeSlot && cl.length && Math.random() < 0.5) items.push({ type: 'lens', lens: cl[0], price: 4, curse: true });
        else {
          const kind = pick(['lacrimanera', 'spina', 'azzardo']);
          const card = kind === 'lacrimanera' ? mk(null, SPECIALS.lacrimanera.value, 'lacrimanera') : mk(pick(COLORS), pick([3, 4, 5, 6]), 'normal', kind);
          items.push({ type: 'card', card, price: kind === 'lacrimanera' ? 3 : Math.max(2, card.value - 1), curse: true });
        }
      }
      if (R.lv(G, 4)) for (const it of items) it.price += 1;
      G.shop = items;
    },

    openShop(G) {
      G.lastUpgrade = null;
      R.makeShop(G);
      G.removedThisShop = false;
      G.upgradedThisShop = false;
      G.rerollCost = 2;
      G.shopLog = []; // per la telemetria: cosa si fa dall'Ottico
    },

    // Nuova offerta dell'Ottico: costa sempre un po' di piu'
    rerollShop(G) {
      if (G.mode !== 'shop' || G.lacrime < G.rerollCost) return false;
      G.lacrime -= G.rerollCost;
      G.rerollCost++;
      R.logShop(G, 'nuova_offerta');
      R.makeShop(G);
      return true;
    },

    // Migliora una carta: +1 al numero (una volta per Ottico)
    upgradeCard(G, cardUid) {
      if (G.upgradedThisShop || G.lacrime < 3) return false;
      const c = G.deck.find((k) => k.uid === cardUid);
      if (!c || c.kind !== 'normal' || c.value >= 9) return false;
      c.value++;
      c.up = (c.up || 0) + 1;
      G.lacrime -= 3;
      G.upgradedThisShop = true;
      G.lastUpgrade = { card: c, from: c.value - 1, to: c.value };
      R.logShop(G, 'migliorata');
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
      R.logShop(G, it.type === 'lens' ? 'lente:' + it.lens : it.card.kind !== 'normal' ? 'carta:' + it.card.kind : it.card.fx ? 'carta:' + it.card.fx : 'carta:' + it.card.value);
      return true;
    },

    slotPrice(G) {
      const n = G.lensSlots || LENS_SLOTS;
      return n >= LENS_SLOTS_MAX ? null : SLOT_PRICE[n] + (R.lv(G, 4) ? 1 : 0);
    },
    // Compra un posto in piu' per le lenti; se in vetrina non ci sono lenti, ne arrivano due
    buySlot(G) {
      const price = R.slotPrice(G);
      if (G.mode !== 'shop' || price == null || G.lacrime < price || G.seduta + 1 < FEATURES.lenses) return false;
      G.lacrime -= price;
      G.lensSlots = (G.lensSlots || LENS_SLOTS) + 1;
      R.logShop(G, 'posto_lente');
      if (!G.shop.some((it) => it.type === 'lens' && !it.sold)) {
        const free = shuffle(R.lensPool(G).filter((id) => !G.lenses.includes(id))).slice(0, 2);
        for (const id of free) G.shop.push({ type: 'lens', lens: id, price: 6 + (R.lv(G, 4) ? 1 : 0) });
      }
      return true;
    },

    removeCost(card) { return card && (card.kind === 'lacrimanera' || (card.fx && EFFECTS[card.fx] && EFFECTS[card.fx].curse)) ? 4 : 2; },
    removeCard(G, cardUid) {
      const i = G.deck.findIndex((c) => c.uid === cardUid);
      if (i < 0) return false;
      const cost = R.removeCost(G.deck[i]);
      if (G.removedThisShop || G.lacrime < cost || G.deck.length <= 8) return false;
      G.deck.splice(i, 1);
      G.lacrime -= cost;
      G.removedThisShop = true;
      R.logShop(G, 'dimenticata');
      return true;
    },

    logShop(G, what) { (G.shopLog = G.shopLog || []).push(what); },

    leaveShop(G) {
      if (G.mode !== 'shop') return;
      R.startSeduta(G, G.seduta + 1);
    }
  };

  /* ========================================================================
     SIMULAZIONE (bilanciamento): Sguardo.simulate(500)
     ======================================================================== */
  function bestOrder(G) {
    // Raggruppa per colore (lo sguardo per primo), ogni gruppo in ordine crescente
    const groups = {};
    const lac = [];
    G.hand.forEach((c, i) => {
      if (c.kind === 'lacrima' || c.kind === 'lacrimanera') lac.push(i);
      else if (c.kind === 'normal') (groups[c.color] = groups[c.color] || []).push(i);
    });
    const keys = Object.keys(groups).sort((x, y) => {
      const sx = groups[x].reduce((s, i) => s + G.hand[i].value, 0) + (x === G.gaze ? 50 : 0);
      const sy = groups[y].reduce((s, i) => s + G.hand[i].value, 0) + (y === G.gaze ? 50 : 0);
      return sy - sx;
    });
    const order = [];
    keys.forEach((k, gi) => {
      const g = groups[k].sort((p, q) => G.hand[p].value - G.hand[q].value);
      if (gi === 0) { order.push(...g.slice(0, 1), ...lac, ...g.slice(1)); } else order.push(...g);
    });
    if (!keys.length) order.push(...lac);
    return order.map((i) => G.hand[i].uid);
  }

  function simulate(runs = 300, level = 1, allLenses = true, eyeId = 'occhio') {
    const save = R.fxHandler;
    R.fxHandler = null;
    const res = { runs, avg: 0, best: 0, reached: {}, errors: [] };
    for (let r = 0; r < runs; r++) {
      const G = R.newRun(level, allLenses ? Object.keys(LENS_LOCK) : [], eyeId);
      try {
        let guard = 0;
        while (G.mode !== 'lost' && G.seduta < 60 && guard++ < 40000) {
          if (G.mode === 'won') { R.afterWin(G); continue; }
          if (G.mode === 'shop') {
            const order = G.shop.map((_, i) => i).sort((a, b) => (G.shop[b].type === 'lens') - (G.shop[a].type === 'lens') || (G.shop[b].card ? G.shop[b].card.value : 0) - (G.shop[a].card ? G.shop[a].card.value : 0));
            const low = G.deck.filter((c) => c.kind === 'normal').sort((x, y) => x.value - y.value)[0];
            if (low && low.value <= 2) R.removeCard(G, low.uid);
            if (G.lenses.length >= (G.lensSlots || LENS_SLOTS) && R.slotPrice(G) != null && G.lacrime >= R.slotPrice(G) + 6) {
              R.buySlot(G);
              order.splice(0, order.length, ...G.shop.map((_, i) => i).sort((a, b) => (G.shop[b].type === 'lens') - (G.shop[a].type === 'lens')));
            }
            for (const i of order) R.buy(G, i);
            R.leaveShop(G);
            continue;
          }
          if (G.simSkip && R.canSkip(G) && Math.random() < G.simSkip) { R.skipSeduta(G, G.simSkipN || (Math.random() < 0.5 ? 1 : 2)); continue; }
          const b = G.hand.findIndex((c) => c.kind === 'battito');
          if (b >= 0 && Math.random() < 0.5) R.playCard(G, b);
          for (const id of bestOrder(G)) {
            if (G.mode !== 'play' || R.rowFull(G)) break;
            const i = G.hand.findIndex((c) => c.uid === id);
            if (i >= 0) R.playCard(G, i);
          }
          if (G.mode === 'play') R.endBattito(G);
          if (!Number.isFinite(G.score)) throw new Error('punteggio non valido');
        }
        if (guard >= 40000) throw new Error('bloccata in ' + G.mode);
      } catch (e) { res.errors.push(String(e.message || e)); }
      res.reached[G.seduta] = (res.reached[G.seduta] || 0) + 1;
      res.avg += G.seduta / runs;
      res.best = Math.max(res.best, G.seduta);
    }
    R.fxHandler = save;
    return res;
  }

  /* ========================================================================
     OCCHIO ESPRESSIVO
     ======================================================================== */
  const A = window.AsciiAtelier || {};
  const hasEye = !!(A.AsciiEngine && A.Scenes && A.Scenes.EyeScene);
  // Espressioni e sopracciglio dell'occhio stanno in eye-expressive.js (condiviso con gli sfondi)
  const XP = A.Expressive || {};
  const EXPR = XP.EXPR;
  const BROW = XP.BROW;
  const GLINT = XP.GLINT;
  const ExpressiveEye = hasEye ? XP.ExpressiveEye : null;

  /* ========================================================================
     INTERFACCIA — tutto in caratteri ASCII
     ======================================================================== */
  const $ = (id) => document.getElementById(id);
  const el = {
    stats: $('s-stats'), mood: $('s-mood'), bar: $('s-bar'), rules: $('s-rules'),
    stage: $('eye-stage'), eyeWrap: $('eye-wrap'), eyeOut: $('eye-out'), floatEye: $('float-eye'), speech: $('speech'),
    row: $('row'), rowInfo: $('row-info'), hand: $('hand'), piles: $('s-piles'), end: $('btn-end'),
    modal: $('modal'), box: $('modal-box'), tut: $('tut'), tutText: $('tut-text'), tutNext: $('tut-next'), tutArrow: $('tut-arrow'),
    probe: $('font-probe')
  };

  // Modalita' regista (sguardo.html?trailer): il trailer gioca da solo, senza salvare niente
  const DIRECTOR = /[?&]trailer\b/.test(location.search);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('sguardo_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { if (DIRECTOR) return; try { localStorage.setItem('sguardo_' + k, JSON.stringify(v)); } catch (e) { /* niente */ } }
  };


  /* ---- Effetti sonori sintetizzati (WebAudio), separati dal drone ---- */
  const sfx = (() => {
    let ctx = null;
    let master = null;
    let on = store.get('sfx', true);
    let vol = store.get('sfxVol', 0.6);
    let lastHover = 0;
    function ac() {
      if (!on) return null;
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C();
        master = ctx.createGain();
        master.gain.value = vol * 0.85;
        master.connect(ctx.destination);
        // eco metallico: da' a tutti i suoni una coda "da astronave"
        const dl = ctx.createDelay(1);
        dl.delayTime.value = 0.13;
        const fb = ctx.createGain();
        fb.gain.value = 0.32;
        const lp = ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.value = 1800;
        lp.Q.value = 0.7;
        const wet = ctx.createGain();
        wet.gain.value = 0.3;
        master.connect(dl);
        dl.connect(lp);
        lp.connect(fb);
        fb.connect(dl);
        lp.connect(wet);
        wet.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    // o.fm = { r: rapporto, d: profondita' } modulazione di frequenza (suono metallico/elettronico)
    // o.lfo = { rate, depth } vibrato veloce (gorgoglio robotico)
    function tone(freq, dur, o = {}) {
      const c = ac();
      if (!c) return;
      const t = c.currentTime + (o.at || 0);
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * o.slide), t + dur);
      const mods = [];
      if (o.fm) {
        const m = c.createOscillator();
        const mg = c.createGain();
        m.frequency.value = freq * o.fm.r;
        mg.gain.value = freq * o.fm.d;
        m.connect(mg);
        mg.connect(osc.frequency);
        mods.push(m);
      }
      if (o.lfo) {
        const m = c.createOscillator();
        const mg = c.createGain();
        m.type = 'square';
        m.frequency.value = o.lfo.rate;
        mg.gain.value = freq * o.lfo.depth;
        m.connect(mg);
        mg.connect(osc.frequency);
        mods.push(m);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.gain || 0.2, t + (o.attack || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(master);
      for (const m of [osc, ...mods]) { m.start(t); m.stop(t + dur + 0.02); }
    }
    // rumore filtrato; o.to = frequenza finale del filtro (sweep), o.band = filtro passa-banda
    function noise(dur, o = {}) {
      const c = ac();
      if (!c) return;
      const t = c.currentTime + (o.at || 0);
      const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = o.band ? 'bandpass' : 'lowpass';
      if (o.band) f.Q.value = 6;
      f.frequency.setValueAtTime(o.freq || 800, t);
      if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
      const g = c.createGain();
      g.gain.value = o.gain || 0.2;
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(t);
    }
    const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]; // pentatonica: suona sempre bene
    const note = (n, base) => base * Math.pow(2, n / 12);
    const sc = (i) => SCALE[Math.max(0, Math.min(SCALE.length - 1, i))];
    return {
      get on() { return on; },
      toggle() { on = !on; store.set('sfx', on); if (on) this.ui(); return on; },
      get volume() { return vol; },
      setVolume(v) {
        vol = clamp(v, 0, 1);
        store.set('sfxVol', vol);
        if (master) master.gain.value = vol * 0.85;
        this.ui();
      },
      hover(v) {
        const now = performance.now();
        if (now - lastHover < 45) return;
        lastHover = now;
        tone(note(sc(v), 1320), 0.04, { gain: 0.03, slide: 1.25, fm: { r: 2.01, d: 0.6 } });
      },
      ui() { tone(2600, 0.03, { type: 'square', gain: 0.014, slide: 0.55 }); },
      place(mult) {
        tone(note(sc(mult + 1), 440), 0.14, { type: 'square', gain: 0.05, slide: 1.7, fm: { r: 0.5, d: 0.4 } });
        tone(note(sc(mult + 1) + 12, 440), 0.1, { gain: 0.05, at: 0.03, fm: { r: 3.5, d: 1.2 } });
      },
      unplace() { tone(1100, 0.15, { type: 'square', gain: 0.045, slide: 0.3 }); },
      shuffle() {
        for (let k = 0; k < 7; k++) tone(600 + Math.random() * 1800, 0.03, { type: 'square', gain: 0.025, at: k * 0.028 });
        noise(0.25, { gain: 0.1, freq: 600, to: 5000, band: true });
      },
      tick(i) {
        tone(note(sc(i * 2), 523), 0.13, { type: 'square', gain: 0.04, fm: { r: 3, d: 1.5 } });
        tone(note(sc(i * 2) + 12, 523), 0.09, { gain: 0.04, slide: 1.2 });
      },
      hit(share) {
        const big = clamp(share / 0.25, 0, 1);
        tone(180, 0.4 + big * 0.35, { gain: 0.35 + big * 0.25, slide: 0.2 });
        tone(900, 0.18 + big * 0.2, { type: 'sawtooth', gain: 0.05 + big * 0.06, slide: 0.15, fm: { r: 1.41, d: 2 } });
        noise(0.2 + big * 0.35, { gain: 0.14 + big * 0.25, freq: 4000 + big * 3000, to: 200, band: true });
        if (big > 0.6) tone(55, 0.8, { type: 'sawtooth', gain: 0.1, slide: 0.5, lfo: { rate: 18, depth: 0.08 } });
      },
      laugh() { [0, 0.13, 0.26].forEach((at, k) => tone(620 - k * 70, 0.1, { type: 'square', gain: 0.04, at, lfo: { rate: 45, depth: 0.12 } })); },
      noia() { tone(700, 0.8, { type: 'sawtooth', gain: 0.05, slide: 0.12, lfo: { rate: 9, depth: 0.04 } }); },
      win() {
        [0, 4, 7, 12, 16, 19].forEach((n, k) => tone(note(n, 523), 0.6, { gain: 0.1, at: k * 0.07, fm: { r: 3.5, d: 0.9 } }));
        noise(0.9, { gain: 0.06, freq: 2000, to: 9000, band: true, at: 0.25 });
      },
      lost() { [0, -3, -7].forEach((n, k) => tone(note(n, 262), 0.7, { type: 'sawtooth', gain: 0.07, at: k * 0.24, slide: 0.85, lfo: { rate: 7, depth: 0.02 } })); },
      coin() { tone(1200, 0.06, { type: 'square', gain: 0.04, slide: 1.5 }); tone(1800, 0.3, { gain: 0.05, at: 0.06, fm: { r: 3.5, d: 1 } }); },
      record() { [0, 4, 7, 12, 7, 12, 16, 24].forEach((n, k) => tone(note(n, 523), 0.16, { type: 'square', gain: 0.035, at: 0.9 + k * 0.07, fm: { r: 2, d: 0.3 } })); },
      snap() { noise(0.1, { gain: 0.25, freq: 6000, to: 1500, band: true }); tone(2400, 0.06, { type: 'square', gain: 0.03, slide: 0.4 }); },
      newBeat() { tone(160, 0.25, { gain: 0.06, slide: 3, fm: { r: 2, d: 0.5 } }); },
      blink() { tone(2300, 0.03, { gain: 0.012, slide: 0.55 }); tone(900, 0.05, { type: 'triangle', gain: 0.01, at: 0.02, slide: 0.7 }); },
      tear() { tone(1500, 0.3, { gain: 0.03, slide: 0.35, fm: { r: 2, d: 0.35 } }); tone(700, 0.12, { gain: 0.02, at: 0.22, slide: 0.6 }); },
      heartbeat() {
        [0, 0.18, 0.75, 0.93].forEach((at, k) => tone(k % 2 ? 48 : 58, 0.16, { gain: 0.32, at, slide: 0.6, fm: { r: 0.5, d: 0.3 } }));
      }
    };
  })();

  let G = null;
  let busy = false;
  let modal = null;
  let reaction = null; // { expr, until }
  let holdModal = false; // lascia vedere l'occhio crollare prima della finestra

  const engine = hasEye ? new A.AsciiEngine() : null;
  const eye = hasEye ? new ExpressiveEye() : null;
  const synth = A.EyeSynth ? new A.EyeSynth() : null;
  const eyeConfig = { eyeMorph: 'human', eyeMood: 'alert', gazeMode: 'cursor', pupilSize: 0.4 };
  const pointer = { nx: 0, ny: 0, active: false, lastMove: -10 };
  const mouse = { nx: 0, ny: 0 };
  let simTime = 0;
  // Impostazioni dell'occhio (salvate nel browser)
  const EYE_DEFAULTS = {
    zoom: 1.5, detail: 'alto', charset: 'engraving', theme: 'iride', iris: 'cyan', edges: true, dither: false,
    morph: 'human', pose: 'auto', gaze: 'mouse', glint: 'tenue', cards: 'auto', crt: false, calm: false
  };
  const eyeSet = Object.assign({}, EYE_DEFAULTS, store.get('eye', {}));
  let cinema = false; // modalita' cinema: solo l'occhio, a tutto schermo
  let dirPose = null; // regista: espressione imposta
  let dirLook = null; // regista: { iris, morph } imposti
  let dirGaze = null; // regista: [nx, ny] o funzione del tempo; null = copione predefinito
  let defeat = false; // sconfitta: sparisce tutto, resta l'occhio che ti fissa
  let fatal = 0;       // sguardo fatale: istante d'inizio della sequenza (0 = spenta)
  const EYE_OPTS = {
    morph: [['human', 'umano'], ['reptile', 'rettile'], ['bionic', 'bionico']],
    pose: [['auto', 'segue il gioco'], ['neutro', 'osserva'], ['allegro', 'allegro'], ['ride', 'ride'], ['nervoso', 'nervoso'],
      ['arrabbiato', 'arrabbiato'], ['furia', 'furioso'], ['piange', 'piange'], ['crollo', 'crollato']],
    gaze: [['mouse', 'segue il mouse'], ['center', 'guarda dritto'], ['auto', 'vaga da solo']],
    glint: [['spento', 'spento'], ['tenue', 'tenue'], ['medio', 'medio'], ['forte', 'forte']],
    cards: [['auto', 'come l\'occhio'], ['classica', 'classiche'], ['editoriale', 'editoriali'], ['braille', 'braille'], ['blocchi', 'blocchi'], ['cifre', 'cifre']],
    detail: [['normale', 'normale'], ['alto', 'alto'], ['massimo', 'massimo']],
    charset: [['engraving', 'incisione'], ['editorial', 'editoriale'], ['braille', 'braille'], ['blocks', 'blocchi'], ['cyber', 'cifre']],
    theme: [['iride', 'a colori'], ['avorio', 'avorio'], ['fosforo', 'fosforo'], ['ambra', 'ambra']],
    iris: [['cyan', 'ghiaccio'], ['hazel', 'nocciola'], ['emerald', 'smeraldo'], ['violet', 'viola']]
  };
  function saveEye() {
    store.set('eye', eyeSet);
    applyLook();
    layoutEye(true);
    update();
  }

  if (eye) {
    // suonano con gli effetti sonori (non piu' legati alla musica)
    eye.onBlink = () => sfx.blink();
    eye.onTearDetach = () => sfx.tear();
  }

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /* ---- Emozione di base dell'occhio in base alla barra ---- */
  function baseExpr() {
    if (!G) return 'neutro';
    if (G.mode === 'won' || G.mode === 'victory') return 'crollo';
    if (G.mode !== 'play') return 'neutro';
    const p = R.progress(G);
    if (p < 0.3) return 'allegro';
    if (p < 0.55) return 'nervoso';
    if (p < 0.82) return 'arrabbiato';
    return 'piange';
  }
  // Paura: la fila pronta, o la fila piu' la carta sotto il mouse, basterebbe a farlo crollare
  let fearOn = false;
  function lethalNow() {
    if (!G || G.mode !== 'play' || cinema || busy || discardMode) return false;
    const need = G.target - G.score;
    if (R.rowPoints(G).total >= need) return true;
    const c = hoverIdx >= 0 ? G.hand[hoverIdx] : null;
    if (!c || c.kind === 'battito' || R.rowFull(G)) return false;
    return R.rowPoints(G, G.row.concat([c])).total >= need;
  }

  function currentExpr() {
    if (dirPose && EXPR[dirPose]) return dirPose;
    if (defeat) return 'fissa';
    if (fearOn && !reaction) return 'paura';
    if (fearOn && reaction && reaction.until <= simTime) return 'paura';
    // sguardo fatale: prima la furia, poi l'occhio si spezza e crolla
    if (fatal) return simTime - fatal < 1.1 ? 'furia' : 'crollo';
    if (!G && !cinema && simTime < eyeWakeUntil) return 'crollo';
    if (cinema && eyeSet.pose !== 'auto' && EXPR[eyeSet.pose]) return eyeSet.pose;
    if (reaction && reaction.until > simTime && ((G && G.mode === 'play') || (!G && modal && modal.kind === 'setup'))) return reaction.expr;
    if (lastStand()) return 'minaccia';
    return baseExpr();
  }
  // ultimo battito e la vittoria non e' in vista: lo sguardo si fa fisso e minaccioso
  function lastStand() {
    return !!G && G.mode === 'play' && G.battiti === 1 && !cinema && !fearOn && R.progress(G) < 0.85;
  }
  function react(expr, secs) { reaction = { expr, until: simTime + secs }; }

  /* ========================================================================
     L'OCCHIO PARLA
     ======================================================================== */
  // Frasi a livelli: 0 = intatto (fiero, sprezzante) ... 4 = a pezzi (supplica).
  // Il livello dipende da quanto danno ha preso l'occhio in questa seduta.
  const LINES = {
    start: [
      'Di solito sono io che guardo. Vediamo chi cede.',
      'Ho visto tante cose. Tu sarai solo un\'altra.',
      'Non mi chiudo. Chiudersi e\' da deboli. Credo.',
      'Mi hanno sempre detto che sono lo specchio dell\'anima. La mia sta benissimo.',
      'Guardami pure. Io so chi sono.',
      'Ogni seduta penso: oggi nessuno mi vedra\' davvero.'
    ],
    first: ['Allora? Gioca una carta. Io intanto ti studio.'],
    weak: [
      ['Tutto qui? E io che mi ero preparato.', 'Mi guardi, ma non mi vedi. Come tutti.', 'Lo sapevo. Nessuno arriva fin qui.', 'Che sollievo essere cosi\' difficile da toccare.', 'Ahah. Sono fatto di cose piu\' dure.'],
      ['Vedi? Ho ancora il controllo. Me lo ripeto.', 'Per un attimo ho avuto paura. Solo un attimo.', 'Bene. Posso tornare a fingere di stare bene.'],
      ['Respiro. Non sapevo di trattenere il fiato.', 'Forse ti stai stancando di me. Anche io, a volte.', 'Una tregua. Strano quanto la desideravo.'],
      ['Grazie. Non so nemmeno perche\' ti ringrazio.', 'Piano... ho bisogno di ricordarmi chi ero.', 'Ogni carta piccola e\' un respiro in piu\'.'],
      ['Se continui cosi\', forse resto intero.', 'Non ho piu\' niente da nascondere. Lo vedi?', 'Resisto ancora... ma per cosa?']
    ],
    mid: [
      ['Hm. Mi hai sfiorato. Non succedeva da tanto.', 'Interessante. Non pensavo di avere un punto debole.', 'Ehi. Chi ti ha detto dove guardare?'],
      ['Questo l\'ho sentito. E non mi piace sentire.', 'Perche\' insisti proprio li\'?', 'Comincio a chiedermi cosa vedi in me.'],
      ['Fa male. Me l\'ero dimenticato, il male.', 'Ogni colore che giochi e\' un ricordo che torna.', 'Smetti di frugare dentro di me.'],
      ['Non ricordo piu\' come si fa a non sentire niente.', 'Mi stai togliendo i miei muri. Uno alla volta.', 'E se sotto non ci fosse niente?'],
      ['Ancora... e ancora... ti prego.', 'Non c\'e\' piu\' niente da colpire. Solo me.', 'Ho finito le difese. Ho finito le scuse.']
    ],
    strong: [
      ['EHI! Nessuno mi aveva mai guardato cosi\'.', 'Colpo fortunato. Deve esserlo. Vero?', 'Ok. Era il riscaldamento. Lo era per me.'],
      ['Come fai a sapere dove fa male?!', 'Questo... questo non doveva arrivare cosi\' a fondo.', 'Mi hai visto. Non dovevi vedermi.'],
      ['SMETTILA! Non voglio ricordare!', 'Mi fa male la pupilla. E qualcos\'altro.', 'Perche\' tutti vogliono vedermi piangere?'],
      ['BASTA! Mi stai guardando dentro!', 'Non vedo piu\' niente. Forse non ho mai visto.', 'Ho passato la vita a fissare gli altri per non guardarmi.'],
      ['Ecco... e\' questo che c\'era dietro?', 'Mi rompo... e non e\' cosi\' terribile.', 'Fa male... e stavolta non ho voglia di fingere il contrario.']
    ],
    beat: [
      ['Guardo il colore {c}. Lo scelgo io. Scelgo sempre io.', 'Sbatto le palpebre ogni tanto. Mi tiene umido.', 'Mi piace la mia iride. Mi ricorda che sono qualcuno.', 'Il colore {c}. Mi da\' sicurezza, non chiedermi perche\'.'],
      ['Guardo il colore {c}. Almeno quello lo controllo.', 'Un graffio. Ho imparato a non farli vedere.', 'Ancora qui. Perche\' resti? Cosa cerchi?'],
      ['Guardo il colore {c}. Era il colore di qualcosa, una volta.', 'Ogni battito pesa di piu\'. Non era cosi\' prima.', 'Mi chiedo da quanto tempo non chiudo gli occhi.'],
      ['Il colore {c}... fisso il colore {c} per non pensare.', 'Respira, occhio. Ti hanno insegnato a respirare?', 'Se mi chiudo, mi dimentichi?'],
      ['Non riesco a smettere di guardare il colore {c}. Ne\' te.', 'Un altro battito. Forse l\'ultimo. Forse va bene.', 'Ho sempre avuto paura di essere visto. Eccomi.']
    ],
    noia: [
      ['Che noia. Pensavo saresti stato diverso.', 'Zzz... scusa, ero in un\'altra seduta.', 'Mi annoi. Ed e\' piu\' comodo cosi\'.'],
      ['Una pausa. La uso per rimettere a posto le difese.', 'Ti stanchi presto. Io non mi stanco mai. Credo.'],
      ['Una pausa... la prendo, anche se non dovrei averne bisogno.', 'Mi ricompongo. Sono bravo a ricompormi.'],
      ['Grazie del silenzio. Mi ricorda com\'ero.', 'Respiro. Mi rimetto i pezzi in fila.'],
      ['Mi riprendo un pochino... solo un pochino.', 'Anche un minuto di buio e\' una carezza.']
    ],
    tier: [
      ['Tutto sotto controllo. Come sempre.'],
      ['Mi hai graffiato. Strano: non ricordavo di avere la pelle.', 'Un segno. Il primo da tanto tempo.'],
      ['Adesso fa male. E non so piu\' se e\' colpa tua.', 'Basta giochi. Mi stai costringendo a sentire.'],
      ['Non sto piangendo. E\' solo... un ricordo che esce.', 'Ho qualcosa nell\'occhio. Forse sono io.'],
      ['Va bene. Sto per crollare. Guardami, almeno.', 'Non ho piu\' niente da mostrarti. Ne\' da nascondere.']
    ],
    fear: ['No... non quella carta.', 'Aspetta. Parliamone.', 'Ti prego. Non adesso.', 'Lo sento arrivare... non farlo.', 'Sto tremando. Sei contento?'],
    empty: ['Non giochi niente? Allora ti guardo io.', 'Silenzio. Lo scrivo nella tua cartella.', 'Mi stai ignorando? Nessuno mi ignora.', 'Va bene. Aspetto. So aspettare.'],
    rabbia: ['Stringo le palpebre. Se vedo meno, sento meno. Quattro carte.'],
    win: ['...mi hai visto. Davvero. Non succedeva da anni.', 'Chiudo gli occhi e non controllo se sei ancora li\'.', 'Grazie. Non so perche\' lo dico.', 'Piango. Ed e\' strano quanto mi senta leggero.'],
    lost: [
      ['Lo sapevo. Nessuno mi vede davvero. E va bene cosi\'.', 'Il mio sguardo regge. Il mio sguardo regge sempre.', 'Torna quando avrai imparato a guardare.'],
      ['Lo sapevo. Nessuno mi vede davvero.', 'Ho retto. Come sempre. Perche\' non mi sento meglio?'],
      ['Ho vinto. Allora perche\' tremo?', 'Ci sei andato vicino a qualcosa. Non so a cosa.'],
      ['Per un pelo... ancora un battito e mi avresti visto.', 'Ce l\'ho fatta. Credo. Non tornare. Oppure si\'.'],
      ['Per un pelo... ero quasi pronto a lasciarmi vedere.', 'Mi rialzo. Ma qualcosa resta incrinato. Lo sai.']
    ],
    boss: [
      'Sangue freddo. Ho smesso di sentire tanto tempo fa. Fuori dal mio sguardo non esisti.',
      'Mi hanno sostituito i pezzi che facevano male. Moltiplicatore limitato a x3. Anche il dolore.',
      'Ho un occhio solo e un colore solo. Quello lo fisso. Quello non mi tocca.',
      'Non guardo piu\' niente da anni. Ma sento ogni catena che stringi.',
      'Mi hanno bendato perche\' non vedessi. Adesso nemmeno tu vedi quanto mi fai male.'
    ],
    heal: ['Shh... passa tutto. Passa sempre.', 'Mi soffio sulla ferita. Va meglio.', 'Non piango piu\'. Quasi.', 'La mamma diceva che si guarisce dormendo.'],
    eye_bambino: ['Giochiamo? Io conto e tu ti nascondi.', 'Se mi fai male piango. Poi mi passa.', 'Sono piccolo, ma guardo tutto.'],
    eye_stanco: ['Ancora tu... ho sonno da secoli.', 'Fai presto. Le palpebre mi pesano.', 'Mi addormento se non mi stupisci.'],
    eye_geloso: ['Chi stavi guardando prima di me?', 'Ogni colore che trascuri, lo guardo io.', 'Non mi piace come tratti quel colore. E nemmeno me.'],
    eye_antico: ['Ho visto mille file come la tua.', 'Ripetiti, se vuoi. Io ricordo tutto.', 'Sono piu\' vecchio delle tue carte.'],
    eye_specchio: ['Guardami: vedrai te stesso.', 'La tua carta migliore e\' anche la mia.', 'Ogni colpo che dai, un po\' te lo restituisco.'],
    // Schermata di scelta prima della partita: l'occhio commenta intensita' e avversario
    su_open: [
      'Prima di cominciare, decidi quanto vuoi soffrire. Io ho gia\' deciso.',
      'Scegli pure. Io intanto fingo di non guardare.',
      'Ah, la schermata delle scelte. L\'unico momento in cui ti senti al comando.',
      'Prenditi il tempo che vuoi. Tanto il tempo lo conto io.',
      'Dimmi chi vuoi affrontare. Ti rovino la sorpresa: sono sempre io.'
    ],
    su_up: [
      'Piu\' forte? Ti piace farti male, eh.',
      'Alzi l\'asticella. Io alzo lo sguardo.',
      'Coraggio o vanita\'? Lo scopriamo tra quattro battiti.',
      'Bene. Finalmente qualcuno che mi prende sul serio.',
      'Ogni livello in piu\' e\' una scusa in meno.'
    ],
    su_down: [
      'Scendi? Nessuno lo sapra\'. Tranne me.',
      'Saggio. O pauroso. Da qui sembrano uguali.',
      'Anche io a volte vorrei essere piu\' facile.',
      'Va bene, ti tratto con i guanti. Solo per oggi.',
      'Un passo indietro non e\' una sconfitta. Di solito la precede.'
    ],
    su_min: [
      'Il livello dei principianti. Nessun giudizio. Va bene, un po\'.',
      'Da qui partono tutti. Quasi tutti ci restano.',
      'Le regole nude. Vediamo se le hai capite davvero.'
    ],
    su_max: [
      'Intensità 8. Tre battiti. Sai cosa stai chiedendo?',
      'Sopra questo non c\'e\' niente. Solo io, al massimo.',
      'Chi arriva qui di solito smette di parlare. Vediamo te.'
    ],
    su_lock: [
      'Quella porta e\' chiusa. Non ti ho ancora visto meritarla.',
      'Ambizioso. Prima batti quello che hai davanti.',
      'Puoi guardare ma non toccare. Come me con la gente.',
      'Ci arriverai. O forse no. Mi piace non saperlo.'
    ],
    su_eyelock: [
      'Non lo conosci ancora. Lui invece conosce te.',
      'Quell\'occhio dorme. Svegliarlo ti costera\' una seduta 8.',
      'Bloccato. Anche tra noi occhi c\'e\' una gerarchia.'
    ],
    su_eye_occhio: [
      'Io. L\'originale. Niente trucchi, solo cattiveria onesta.',
      'Torni da me? Lo sapevo. Tornano tutti.',
      'Nessuna regola strana. Solo io, e tutto quello che non dico.'
    ],
    su_eye_bambino: [
      'Sono piccolo, ma guarisco in fretta. Piu\' di te.',
      'La mamma dice che non devo fissare la gente. Io la fisso lo stesso.',
      'Soglie basse, perche\' sono piccolo. Non approfittarne. Anzi si\', ma piano.'
    ],
    su_eye_stanco: [
      'Mi hai scelto? Che fatica. Anche essere scelto.',
      'Mi annoio in fretta. Con te ancora prima.',
      'Fammi crollare presto e ti lascio tre lacrime. Cosi\' poi dormo.'
    ],
    su_eye_geloso: [
      'Scegli me. Solo me. Gli altri occhi non ti meritano.',
      'Ogni colore che trascuri lo guardo io. Qualcuno deve pur farlo.',
      'Il colore che usi di piu\' vale meno. Cosi\' impari a fare preferenze.'
    ],
    su_eye_antico: [
      'Ho visto nascere il primo mazzo di carte. Giocava meglio di te.',
      'Rigioca la stessa fila e te la dimezzo. La noia la punisco io.',
      'Ricordo tutto. E\' una condanna, non un talento.'
    ],
    su_eye_specchio: [
      'Guardami bene. Quello che vedi non ti piacera\'.',
      'La tua carta migliore? La prendo in prestito. Un quarto, per ora.',
      'Io non ho una faccia. Uso la tua.'
    ],
    curse: ['Lo senti anche tu? Quella non ti vuole bene.', 'Interessante. Hai appena fatto un patto con qualcosa di peggio di me.', 'Prendila pure. Vedremo chi la paga.', 'Quella cosa mi guarda. E non mi piace come mi guarda.'],
    lastbeat: [
      'Ultimo battito. Guardami bene, perche\' io ti sto guardando.',
      'Ecco. Adesso si vede chi sbatte le palpebre per primo.',
      'Un battito. Uno solo. Sento gia\' il sapore della tua sconfitta.',
      'Non distogliere lo sguardo. Non adesso.',
      'Ti resta un respiro. Sprecalo pure.',
      'Lo senti? E\' il silenzio prima che io vinca.'
    ],
    idle: [
      'Pensi ancora? Io ho tutto il tempo del mondo. Tu no.',
      'Lo so cosa stai facendo. Stai sperando.',
      'Tic tac. Anche gli occhi invecchiano. Tu prima.',
      'Scegli pure con calma. Tanto finisce sempre allo stesso modo.',
      'La tua esitazione e\' la cosa piu\' sincera che hai fatto oggi.',
      'Mi annoio a guardarti pensare. E io guardo per mestiere.',
      'Hai mai finito qualcosa, nella vita? Una partita, magari?',
      'Tutti credono di essere strategici. Poi giocano il viola.',
      'Fissare le carte non ti rende piu\' intelligente. Fidati, io fisso da sempre.',
      'Sento il tuo cuore da qui. Batte piu\' forte del mio.',
      'Le carte non cambiano se le guardi piu\' a lungo.',
      'Pensaci bene. Oppure no: il risultato e\' lo stesso.',
      'Prenditi il tuo tempo. Io intanto mi prendo il tuo.',
      'Sai qual e\' la differenza tra noi? Io non devo decidere niente.'
    ],
    place: [
      'Quella? Davvero?',
      'Coraggioso. O disperato. Da qui non vedo la differenza.',
      'Scelta interessante. Per un principiante.',
      'Ah, la famosa strategia del "speriamo".',
      'Mettila pure in fila. Le file non mi hanno mai fatto paura.',
      'Mmh. Ho visto di peggio. Non molto peggio.',
      'Ti piace quel colore? A me no.',
      'Continua cosi\'. Mi stai quasi divertendo.',
      'Ogni carta che metti giu\' finisce nei miei appunti.',
      'Bella mossa. Lo dico a tutti, per gentilezza.'
    ],
    drag: [
      'Riordinare le carte non riordina la tua vita.',
      'Sposta pure. Il destino non si trascina col mouse.',
      'Ancora a cambiare idea? Che fatica, essere te.',
      'Avanti e indietro. Come i tuoi pensieri.',
      'Mettile in fila come vuoi. Io le leggo lo stesso.'
    ],
    shop: ['L\'Ottico. Vai pure a comprarti occhi migliori.', 'Ti aspetto. Ho tempo. Ho sempre tempo per aspettare.']
  };

  function addLines(base, more) {
    if (!base || !more) return;
    for (const k of Object.keys(more)) {
      if (!base[k]) { base[k] = more[k]; continue; }
      if (Array.isArray(base[k][0])) more[k].forEach((list, i) => { if (base[k][i]) base[k][i].push(...list); });
      else base[k].push(...more[k]);
    }
  }
  const MORE_LINES = window.SGUARDO_MORE_LINES || {};
  addLines(LINES, MORE_LINES.it);
  if (I18N.en && I18N.en.data) addLines(I18N.en.data.LINES, MORE_LINES.en);

  // Frasi gia' sentite: id "categoria.livello.numero" (o "categoria.numero"), uguale in ogni lingua
  const heard = new Set(store.get('heard', []));
  function markHeard(id) {
    if (heard.has(id)) return;
    heard.add(id);
    store.set('heard', [...heard]);
  }
  // Categorie del glossario, nell'ordine in cui compaiono
  const GLOSS_KINDS = ['start', 'first', 'weak', 'mid', 'strong', 'beat', 'noia', 'tier', 'fear', 'empty', 'rabbia', 'shop', 'boss',
    'lastbeat', 'idle', 'place', 'drag', 'curse', 'eye_bambino', 'heal', 'eye_stanco', 'eye_geloso', 'eye_antico', 'eye_specchio', 'win', 'lost',
    'su_open', 'su_up', 'su_down', 'su_min', 'su_max', 'su_lock', 'su_eyelock',
    'su_eye_occhio', 'su_eye_bambino', 'su_eye_stanco', 'su_eye_geloso', 'su_eye_antico', 'su_eye_specchio'];

  // Livello di danno: 0 intatto, 1 graffiato, 2 ferito, 3 grave, 4 a pezzi
  function tier() {
    if (!G || !G.target) return 0;
    const p = R.progress(G);
    return p < 0.2 ? 0 : p < 0.45 ? 1 : p < 0.7 ? 2 : p < 0.88 ? 3 : 4;
  }

  const speech = { text: '', shown: 0, until: 0, cool: 0, last: '' };
  // Chiacchiere: l'occhio commenta se esiti, a volte quando giochi una carta o riordini
  const chat = { last: 0, next: 11, cool: 0 };
  function playerActed() { chat.last = simTime; }
  function canChat() {
    return !!G && G.mode === 'play' && !busy && !modal && !cinema && !tut.active && !DIRECTOR && !defeat && !fatal
      && simTime > speech.until + 1.5 && simTime > chat.cool;
  }
  function chatter(kind, chance) {
    if (!canChat() || Math.random() > chance) return;
    chat.cool = simTime + 9;
    setTimeout(() => { if (canChat() || kind !== 'idle') say(kind, null, true); }, 450);
  }
  function say(kind, arg, force) {
    if (!force && simTime < speech.cool) return;
    let pool = LINES[kind];
    if (!pool) return;
    let lv = -1;
    if (Array.isArray(pool[0])) { lv = Math.min(tier(), pool.length - 1); pool = pool[lv]; }
    const all = pool;
    const color = G && G.gaze ? COL[G.gaze].name.toLowerCase() : null;
    if (kind === 'boss') pool = [all[Math.max(0, Object.keys(BOSSES).indexOf(arg))]];
    pool = pool.filter((t) => typeof t !== 'string' || !t.includes('{c}') || color);
    if (!pool.length) return;
    let t = pick(pool);
    if (t === speech.text && pool.length > 1) t = pick(pool.filter((x) => x !== t));
    markHeard(kind + (lv >= 0 ? '.' + lv : '') + '.' + all.indexOf(t));
    t = t.replace(/\{c\}/g, color || '');
    speech.text = t;
    speech.shown = 0;
    speech.until = simTime + 1.6 + t.length * 0.055;
    speech.cool = simTime + 0.25;
  }

  // Fa dire all'occhio una frase precisa (es. la sua intenzione)
  function sayText(text) {
    speech.text = text;
    speech.shown = 0;
    speech.until = simTime + 1.8 + text.length * 0.055;
    speech.cool = simTime + 0.25;
  }

  function wrapText(t, w) {
    const words = t.split(' ');
    const lines = [];
    let cur = '';
    for (const wd of words) {
      if ((cur + ' ' + wd).trim().length > w) { lines.push(cur.trim()); cur = wd; } else cur += ' ' + wd;
    }
    if (cur.trim()) lines.push(cur.trim());
    return lines;
  }

  function renderSpeech() {
    const visible = speech.text && simTime < speech.until;
    const key = visible ? `${speech.text}|${Math.floor(speech.shown)}` : '';
    if (key === speech.last) return;
    speech.last = key;
    if (!visible) { el.speech.textContent = ''; el.speech.classList.add('hidden'); return; }
    const lines = wrapText(speech.text, 32);
    const w = Math.max(...lines.map((l) => l.length));
    let left = Math.floor(speech.shown);
    const body = lines.map((l) => {
      const part = l.slice(0, Math.max(0, left));
      left -= l.length + 1;
      return ' | ' + part.padEnd(w) + ' |';
    });
    const out = [
      ' .' + '-'.repeat(w + 2) + '.',
      ...body,
      " '--." + '-'.repeat(Math.max(0, w - 1)) + "'",
      '   /',
      '  /'
    ];
    el.speech.textContent = out.join('\n');
    el.speech.classList.remove('hidden');
  }

  /* ========================================================================
     DISEGNI ASCII (carte, barre, lenti)
     ======================================================================== */
  const DIGITS = {
    0: ['###', '# #', '# #', '# #', '###'],
    1: [' # ', '## ', ' # ', ' # ', '###'],
    2: ['###', '  #', '###', '#  ', '###'],
    3: ['###', '  #', ' ##', '  #', '###'],
    4: ['# #', '# #', '###', '  #', '  #'],
    5: ['###', '#  ', '###', '  #', '###'],
    6: ['###', '#  ', '###', '# #', '###'],
    7: ['###', '  #', ' # ', ' # ', ' # '],
    8: ['###', '# #', '###', '# #', '###'],
    9: ['###', '# #', '###', '  #', '###']
  };

  function cardColor(card) { return card.kind === 'normal' ? card.color : 'x'; }
  function cardSym(card) { return card.kind === 'normal' ? COL[card.color].sym : card.kind === 'lacrima' || card.kind === 'lacrimanera' ? '~' : '@'; }

  // Stili delle carte, come i set di caratteri dell'occhio.
  // tl/tr/bl/br angoli, h/v bordi (vr = bordo destro se diverso), fh bordo delle carte con effetto,
  // fill = carattere delle cifre grandi ('val' = la cifra stessa della carta)
  const CARD_STYLES = {
    classica: { tl: '+', tr: '+', bl: '+', br: '+', h: '-', fh: '=', v: '|', fill: '#' },
    editoriale: { tl: '.', tr: '.', bl: "'", br: "'", h: '-', fh: '~', v: ':', fill: '@' },
    braille: { tl: '\u284F', tr: '\u28B9', bl: '\u28C7', br: '\u28F8', h: '\u2809', hb: '\u28C0', fh: '\u281B', fhb: '\u28E4', v: '\u2847', vr: '\u28B8', fill: '\u28FF' },
    blocchi: { tl: '\u259B', tr: '\u259C', bl: '\u2599', br: '\u259F', h: '\u2580', hb: '\u2584', fh: '\u2588', fhb: '\u2588', v: '\u258C', vr: '\u2590', fill: '\u2588' },
    cifre: { tl: '0', tr: '0', bl: '0', br: '0', h: '0', fh: '1', v: '1', fill: 'val' }
  };
  const CHARSET_TO_CARDS = { engraving: 'classica', editorial: 'editoriale', braille: 'braille', blocks: 'blocchi', cyber: 'cifre' };
  function cardStyle() {
    const k = eyeSet.cards === 'auto' || !CARD_STYLES[eyeSet.cards] ? CHARSET_TO_CARDS[eyeSet.charset] || 'classica' : eyeSet.cards;
    return CARD_STYLES[k];
  }
  // Righe della cifra grande nello stile scelto
  function digitRows(d, st = cardStyle()) {
    const fill = st.fill === 'val' ? String(d % 10) : st.fill;
    return DIGITS[d % 10].map((row) => row.replace(/#/g, fill));
  }
  // Bordi di una carta larga w caratteri interni
  function edges(w, fx, st = cardStyle()) {
    const top = st.tl + (fx ? st.fh : st.h).repeat(w) + st.tr;
    const bot = st.bl + (fx ? (st.fhb || st.fh) : (st.hb || st.h)).repeat(w) + st.br;
    return { top, bot, l: st.v, r: st.vr || st.v };
  }

  function cardArt(card) {
    const st = cardStyle();
    const s = cardSym(card);
    const s2 = card.color2 ? COL[card.color2].sym : s;
    const e = edges(9, !!card.fx, st);
    let top = e.top;
    let bot = e.bot;
    // carta potenziata all'Ottico: [+N] nel bordo in alto e in basso
    if (card.up) {
      const mark = `[+${Math.min(card.up, 9)}]`;
      top = top.slice(0, 6) + mark + top.slice(10);
      bot = bot.slice(0, 6) + mark + bot.slice(10);
    }
    let mid;
    if (card.kind === 'battito') {
      mid = ['         ', '   .-.   ', '  ( @ )  ', "   '-'   ", '  < ! >  '];
    } else {
      mid = digitRows(card.value, st).map((d) => `   ${d}   `);
    }
    let foot;
    if (card.kind !== 'normal') foot = SPECIALS[card.kind].foot;
    else if (card.fx) foot = EFFECTS[card.fx].label;
    else foot = `${s}       ${s}`;
    return [top, `${e.l}${s}       ${s2}${e.r}`, ...mid.map((m) => `${e.l}${m}${e.r}`), `${e.l}${foot}${e.r}`, bot].join('\n');
  }

  function cardDesc(card) {
    if (card.kind !== 'normal') return SPECIALS[card.kind].note;
    return card.fx ? `${EFFECTS[card.fx].name}: ${EFFECTS[card.fx].desc}` : '';
  }

  const cardRegistry = new Map();
  function cardHtml(card, opts = {}) {
    if (card && card.uid != null) cardRegistry.set(card.uid, card);
    const cursed = card.kind === 'lacrimanera' || (card.fx && EFFECTS[card.fx] && EFFECTS[card.fx].curse);
    const cls = ['card', 'k-' + cardColor(card)].concat(card.color2 ? ['bi'] : [], card.fx ? ['fx'] : [], cursed ? ['curse'] : [], opts.cls || []).join(' ');
    const bi = card.color2 ? ` style="--c1:var(--k-${card.color});--c2:var(--k-${card.color2})"` : '';
    const desc = cardDesc(card);
    const short = card.kind !== 'normal' ? SHORT[card.kind] : card.fx ? SHORT[card.fx] : '';
    const note = opts.note === true ? short : opts.note;
    const style = opts.style ? ` style="${opts.style}"` : '';
    return `<div class="${cls}"${style} ${opts.data || ''} data-cid="${card.uid}">${opts.preview !== undefined ? `<div class="pv">${esc(opts.preview)}</div>` : ''}<pre${bi}>${esc(cardArt(card))}</pre>${note ? `<div class="note">${esc(note)}</div>` : ''}</div>`;
  }

  function slotArt(card, mult, n, locked) {
    const e = edges(5, !!(card && card.fx));
    if (locked) return [e.top, `${e.l}/////${e.r}`, `${e.l}/////${e.r}`, `${e.l}/////${e.r}`, e.bot].join('\n');
    if (!card) return ['.  .  .', '.     .', `.  ${n}  .`, '.     .', '.  .  .'].join('\n');
    const s = cardSym(card);
    const v = card.kind === 'lacrima' ? '~' : String(card.value);
    return [e.top, `${e.l}${s}   ${s}${e.r}`, `${e.l}  ${v.padEnd(3)}${e.r}`, `${e.l}${('x' + mult).padStart(4)} ${e.r}`, e.bot].join('\n');
  }

  function barHtml(p, w = 38, ghost = 0) {
    const filled = Math.round(clamp(p, 0, 1) * w);
    const projected = Math.round(clamp(p + ghost, 0, 1) * w);
    let html = '[';
    for (let i = 0; i < w; i++) {
      const t = i / w;
      const k = t < 0.3 ? 'k-c' : t < 0.55 ? 'k-a' : t < 0.82 ? 'k-o' : 'k-r';
      if (i < filled) html += `<b class="${k}">#</b>`;
      else if (i < projected) html += '<b class="ghost">=</b>';
      else html += '<i>.</i>';
    }
    return html + ']';
  }

  // Ogni lente ha il suo disegno e il suo colore (13 x 5)
  const LENS_ART = {
    lenteC: ['   .-----.   ', "  /  o o  \\  ", ' |  o O o  | ', "  \\  o o  /  ", "   '-----'   ", 'k-c'],
    lenteA: ['   .-----.   ', "  /  ^ ^  \\  ", ' |  ^ A ^  | ', "  \\  ^ ^  /  ", "   '-----'   ", 'k-a'],
    lenteV: ['   .-----.   ', "  /  * *  \\  ", ' |  * V *  | ', "  \\  * *  /  ", "   '-----'   ", 'k-v'],
    monocolo: ['    .---.    ', '   ( 2 x )   ', "    '---'\\   ", '          \\  ', '           o ', 'k-x'],
    spessa: ['  .=======.  ', ' ((  x3   )) ', ' ((  ( )  )) ', ' ((       )) ', "  '======='  ", 'k-o'],
    prisma: ['      ^      ', '     / \\     ', '    /   \\ -o-', '   /     \\-^-', '  /_______\\-*', 'k-v'],
    sole: [' ____   ____ ', '|####|-|####|', '|####| |####|', " '--'   '--' ", '   ~ zzz ~   ', 'k-a'],
    bifocale: ['   .-----.   ', '  /   +1  \\  ', ' |---------| ', '  \\  ( )  /  ', "   '-----'   ", 'k-c'],
    graffiata: ['   .-----.   ', '  /  \\ |  \\  ', ' |  1-+-2  | ', '  \\  / |  /  ', "   '-----'   ", 'k-r'],
    contatto: ['   _______   ', '  /       \\  ', ' (  ~ ~ ~  ) ', '  \\_______/  ', '   catena+1  ', 'k-c'],
    caleidoscopio: ['   .-----.   ', '  / o ^ * \\  ', ' | * o ^ o | ', '  \\ ^ * o /  ', "   '-----'   ", 'k-v'],
    appannata: ['   .-----.   ', '  /:::::::\\  ', ' |:: ? ? ::| ', '  \\:::::::/  ', "   '-----'   ", 'k-x'],
    ciglia: ['  \\ | | | /  ', '   .-----.   ', '  (  ( )  )  ', "   '-----'   ", '      +1     ', 'k-c'],
    lacrimale: ['   .-----.   ', '  /   ~   \\  ', ' |   ~ ~   | ', '  \\  ~~~  /  ', "   '--+4-'   ", 'k-c'],
    incisa: ['   .-----.   ', '  /  ===  \\  ', ' | = +3 =  | ', '  \\  ===  /  ', "   '-----'   ", 'k-a'],
    vetro: ['   .-----.   ', '  /  x4   \\  ', ' |  ( @ )  | ', '  \\  /.\\  /  ', "   '-----'   ", 'k-r'],
    insanguinata: ['   .-----.   ', '  / ~/~\\~ \\  ', ' |~( + )~ | ', '  \\ ~\\~/~ /  ', "   '--,--'   ", 'k-r'],
    crepata: ['   .--.--.   ', '  /  /|\\  \\  ', ' | -+-+-+- | ', '  \\  \\|/  /  ', "   '--'--'   ", 'k-r'],
    nero: ['    .---.    ', '   (#x4##)   ', "    '---'\\   ", '          \\  ', '          0  ', 'k-r'],
    pesante: ['   .=====.   ', '  ((  +2 )) ', ' ((  ( )  ))', '  ((  -1 )) ', "   '====='   ", 'k-r']
  };
  function lensArt(k) {
    const a = LENS_ART[k] || LENS_ART.lenteC;
    return { art: a.slice(0, 5).join('\n'), cls: a[5] };
  }

  /* ---- Cornici ASCII per pannelli e finestre (si adattano da sole) ---- */
  const H_LINE = '-'.repeat(400);
  const H_DBL = '='.repeat(400);
  const V_LINE = '|\n'.repeat(200);
  function frameify(root) {
    (root || document).querySelectorAll('.af').forEach((n) => {
      if (n.querySelector(':scope > .af-t')) return;
      const dbl = n.classList.contains('af-dbl');
      const h = dbl ? H_DBL : H_LINE;
      n.insertAdjacentHTML('beforeend',
        `<span class="af-t" aria-hidden="true">${h}</span><span class="af-b" aria-hidden="true">${h}</span>` +
        `<span class="af-l" aria-hidden="true">${V_LINE}</span><span class="af-r" aria-hidden="true">${V_LINE}</span>` +
        '<span class="af-c c1" aria-hidden="true">+</span><span class="af-c c2" aria-hidden="true">+</span>' +
        '<span class="af-c c3" aria-hidden="true">+</span><span class="af-c c4" aria-hidden="true">+</span>');
    });
  }

  /* ========================================================================
     RENDER
     ======================================================================== */
  function render() {
    renderStats();
    renderProgress();
    renderGaze();
    renderRow();
    renderHand();
    renderModal();
    frameify();
  }

  // Lenti in alto a sinistra: tre posti, descrizione al passaggio del mouse
  function renderLenses() {
    const box = $('s-lenses');
    if (!box) return;
    const show = G && (G.lenses.length || R.has(G, 'lenses'));
    if (!show) { box.innerHTML = ''; return; }
    let html = `<div class="lens-title">${t('lenses.title')}</div>`;
    for (let i = 0; i < (G.lensSlots || LENS_SLOTS); i++) {
      const l = G.lenses[i];
      html += l
        ? `<div class="lens-slot on ${LENSES[l].curse ? 'curse' : ''}" tabindex="0" data-tip="${esc(LENSES[l].name)}: ${esc(LENSES[l].desc)}"><b>${LENSES[l].curse ? '(x)' : '(o)'}</b> ${esc(LENSES[l].name)}</div>`
        : `<div class="lens-slot" data-tip="${esc(t('lenses.emptyTip'))}"><i>( )</i> <i>${t('lenses.empty')}</i></div>`;
    }
    box.innerHTML = html;
  }

  function renderBeatsBig() {
    const box = $('beats-big');
    if (!box) return;
    if (!G || G.mode !== 'play') { box.innerHTML = ''; box.className = 'beats-big'; return; }
    const max = Math.max(G.maxBattiti || BATTITI, G.battiti);
    let pips = '';
    for (let i = 0; i < max; i++) pips += i < G.battiti ? '<b>(o)</b>' : '<i>(-)</i>';
    const last = G.battiti === 1;
    box.className = 'beats-big' + (last ? ' last' : '');
    box.innerHTML = `<span class="bb-label">${t(last ? 'beats.last' : 'beats.left', { n: G.battiti })}</span><span class="bb-pips${max >= 5 ? ' many' : ''}">${pips}</span>`;
  }
  // l'ultimo battito si annuncia: lampeggio rosso sul contatore e un battito di cuore
  function lastBeatAlert() {
    const box = $('beats-big');
    if (box) { box.classList.remove('alert'); void box.offsetWidth; box.classList.add('alert'); }
    sfx.heartbeat();
  }

  function renderStats() {
    renderBeatsBig();
    renderLenses();
    if (!G) { el.stats.innerHTML = ''; return; }
    const maxB = G.maxBattiti || BATTITI;
    let beats = '';
    // un carattere per battito, cosi' anche 5 o 6 battiti stanno su una riga
    for (let i = 0; i < Math.max(maxB, G.battiti); i++) beats += i < G.battiti ? '<b class="k-c">o</b> ' : '<i>-</i> ';
    const rec = store.get('record', 0);
    const parts = [
      `${t('stat.session')} <b>${G.seduta}</b>${G.level > 1 ? ` <span class="heat-tag" data-tip="${esc(t('lvl.label') + ' ' + G.level)}">[${t('lvl.short')}${G.level}]</span>` : ''}`,
      ...(G.eye !== 'occhio' ? [`<span class="k-v" data-tip="${esc(EYES[G.eye].desc)}">${esc(EYES[G.eye].name)}</span>`] : []),
      `${t('stat.record')} <b>${Math.max(rec, G.seduta)}</b>`,
      `<span id="battiti">${t('stat.beats')}<br>${beats}</span>`
    ];
    if (R.has(G, 'shop') || G.lacrime > 0) parts.push(`${t('stat.tears')} <b class="k-c">~${G.lacrime}</b>`);
    el.stats.innerHTML = parts.map((x) => `<div>${x}</div>`).join('');
  }

  function intentText(G, field) {
    const it = G && G.intent ? INTENTS[G.intent.id] : null;
    if (!it) return '';
    const card = G.intent.stolen;
    const cardName = card ? (card.kind !== 'normal' ? SPECIALS[card.kind].name : `${COL[card.color].name} ${card.value}`) : '';
    return it[field].replace(/\{c\}/g, G.intent.color ? COL[G.intent.color].name.toLowerCase() : '').replace(/\{card\}/g, cardName);
  }
  function eventDesc(G) {
    const ev = G && G.event ? EVENTS[G.event.id] : null;
    if (!ev) return '';
    const c = G.event.card;
    return ev.desc.replace(/\{card\}/g, c ? `${COL[c.color].name} ${c.value}` : '');
  }
  function renderIntent() {
    const box = $('s-intent');
    if (!box) return;
    if (!G || G.mode !== 'play' || (!G.intent && !G.event)) { box.innerHTML = ''; box.className = 's-intent'; return; }
    let html = '';
    if (G.intent) {
      const it = INTENTS[G.intent.id];
      box.className = `s-intent ${it.kind}`;
      html += `<b class="ico">${esc(it.icon)}</b> <span class="say">&quot;${esc(intentText(G, 'say'))}&quot;</span> <i>::</i> <span class="desc">${esc(intentText(G, 'desc'))}</span>`;
    } else box.className = 's-intent';
    if (G.event) {
      const ev = EVENTS[G.event.id];
      html += `<div class="ev">[${esc(ev.icon)}] <b>${esc(ev.title)}</b> <i>::</i> ${esc(eventDesc(G))}</div>`;
    }
    box.innerHTML = html;
  }

  // Il ciclo di 4 sedute: distratto > attento > fisso > occhio speciale, la corrente evidenziata
  function cycleHtml() {
    const start = G.seduta - ((G.seduta - 1) % 4);
    const parts = [];
    for (let k = 0; k < 4; k++) {
      const n = start + k;
      const tr = R.tier(n);
      const name = t('tier.s.' + tr);
      parts.push(n === G.seduta ? `<b class="cyc-on tier-${tr}">${name.toUpperCase()}</b>` : `<span class="cyc-off">${name}</span>`);
    }
    return `<span class="cyc">${parts.join(' > ')}</span>`;
  }

  function renderProgress() {
    renderIntent();
    if (!G || G.mode === 'shop') {
      el.mood.textContent = G ? t('mood.waiting') : '';
      el.bar.innerHTML = '';
      el.rules.innerHTML = '';
      return;
    }
    const e = EXPR[currentExpr()];
    const who = G.boss ? BOSSES[G.boss].name.toUpperCase() + ' ::' : t('mood.eye');
    el.mood.textContent = `-- ${who} ${e.label} --`;
    const staged = G.mode === 'play' && G.row.length ? R.rowPoints(G).total : 0;
    el.bar.innerHTML = `${barHtml(R.progress(G), 38, staged / G.target)} <b>${G.score}</b>${staged ? `<b class="ghost"> +${staged}</b>` : ''}/${G.target}`;
    const chips = [cycleHtml(), t('chip.chain')];
    if (R.has(G, 'gaze')) chips.push(t('chip.gaze', { n: R.lens(G, 'spessa') ? 3 : 2 }));
    if (R.has(G, 'noia')) chips.push(t('chip.noia', { n: Math.ceil(G.target * 0.12) }));
    if (G.adapted) chips.push(`<span class="k-a">${t('chip.adapt')}</span>`);
    if (R.has(G, 'rabbia')) chips.push(`<span class="${R.rowMax(G) === 4 ? 'k-r' : ''}">${t('chip.rage')}</span>`);
    if (G.boss) chips.push(`<span class="k-o">[${esc(BOSSES[G.boss].desc)}]</span>`);
    el.rules.innerHTML = chips.join(' ');
  }

  const GAZE_ART = { c: '<< o', a: '^ ^', v: '* >>' };
  function renderGaze() {
    const active = !!(G && R.has(G, 'gaze') && G.mode === 'play');
    for (const c of COLORS) {
      const m = $('gaze-' + c);
      m.classList.toggle('hidden', !active);
      const on = active && G.gaze === c;
      m.classList.toggle('on', on);
      m.textContent = `${GAZE_ART[c]} ${COL[c].name.toLowerCase()}${on ? ` x${R.lens(G, 'spessa') ? 3 : 2}` : ''}`;
    }
  }

  function renderRow() {
    if (!G || G.mode !== 'play') { el.row.innerHTML = ''; el.rowInfo.textContent = ''; return; }
    const max = R.rowMax(G);
    let html = '';
    const chs = R.chains(G.row);
    for (let i = 0; i < 5; i++) {
      const card = G.row[i];
      if (card) {
        const r = R.pointsAt(G, G.row, i);
        // filo verso la carta prima se la catena continua: piu' lunga la catena, piu' spesso il filo
        const chain = chs[i] ? chs[i].chain : 1;
        let link = '';
        if (i > 0 && chain > 1) {
          const n = Math.min(3, chain - 1);
          const ch = chain >= 4 ? '=' : '~';
          link = ` data-link="${'\n'.repeat(Math.floor((5 - n) / 2)) + Array(n).fill(ch).join('\n')}" data-hot="${chain >= 4 ? 1 : 0}"`;
        }
        html += `<div class="slot k-${cardColor(card)} staged"${link} data-row="${i}" title="${esc(t('row.take'))}"><pre>${esc(slotArt(card, r.mult))}</pre><span class="pts">${R.hidden(G) ? '+?' : '+' + r.pts}</span></div>`;
      } else {
        html += `<div class="slot ${i >= max ? 'k-r' : 'empty'}"><pre>${esc(slotArt(null, 0, i + 1, i >= max))}</pre><span class="pts"></span></div>`;
      }
    }
    el.row.innerHTML = html;
    const ch = R.chains(G.row);
    const tot = R.rowPoints(G).total;
    const rp = R.rowPoints(G);
    const warn = (rp.gamble ? ` <span class="${rp.gamble > 1 ? 'k-a' : 'k-r'}">${t(rp.gamble > 1 ? 'curse.gambleOk' : 'curse.gambleKo')}</span>` : '')
      + (rp.repeat ? ` <span class="k-r">${t('eyes.repeat')}</span>` : '') + (rp.mirror && !R.hidden(G) ? ` <span class="k-v">${t('eyes.mirror', { n: rp.mirror })}</span>` : '');
    el.rowInfo.innerHTML = G.row.length ? t('row.ready', { tot: R.hidden(G) ? '?' : tot, ch: ch[ch.length - 1].chain }) + warn : t('row.empty');
  }

  // Carta in miniatura (9 x 4) per gli esempi
  function exCard(spec) {
    const [col, v, fx, col2] = spec;
    if (col === 'x') return mk(null, SPECIALS[fx].value, fx);
    return mk(col, v, 'normal', fx || null, col2 || null);
  }
  function miniArt(card) {
    const s = cardSym(card);
    const val = card.kind === 'lacrima' ? '~' : card.kind === 'battito' ? '@' : String(card.value);
    const label = (card.kind !== 'normal' ? SPECIALS[card.kind].name : card.fx ? EFFECTS[card.fx].name : '').toUpperCase().slice(0, 7);
    const pad = Math.floor((7 - label.length) / 2);
    const mid = ' '.repeat(pad) + label + ' '.repeat(7 - label.length - pad);
    const e = edges(7, !!card.fx);
    return [e.top, `${e.l}${s}     ${val}${e.r}`, `${e.l}${mid}${e.r}`, e.bot].join('\n');
  }
  function miniHtml(card) {
    const bi = card.color2 ? ` style="--c1:var(--k-${card.color});--c2:var(--k-${card.color2})"` : '';
    return `<pre class="mini k-${cardColor(card)}${card.color2 ? ' bi' : ''}"${bi}>${esc(miniArt(card))}</pre>`;
  }
  // Fila d'esempio: mini carte, catena e punti sotto ciascuna, totale e confronto
  function exampleHtml(key, animated) {
    const ex = EXAMPLE_ROWS[key];
    if (!ex) return '';
    if (ex.single) return `<div class="exrow single">${miniHtml(exCard(ex.single))}</div>`;
    const fakeG = { row: [], lenses: [], gaze: ex.gaze || null, boss: null, seduta: 5, intent: null, event: null };
    const row = ex.row.map(exCard);
    const ch = R.chains(row);
    const pts = row.map((_, i) => R.pointsAt(fakeG, row, i).pts);
    const total = pts.reduce((a, b) => a + b, 0);
    const wRow = ex.without.map(exCard);
    const wTot = wRow.reduce((a, _, i) => a + R.pointsAt(fakeG, wRow, i).pts, 0);
    let mult = ch.map((c) => c.chain);
    let html = `<div class="exrow${animated ? ' anim' : ''}"><div class="exlab"><span>&nbsp;</span><span>${t('exr.chain')}</span><span>${t('exr.pts')}</span></div>`;
    row.forEach((c, i) => {
      html += `<div class="excol" style="--i:${i}">${miniHtml(c)}<span class="exm">x${mult[i]}</span><span class="exp">${i ? '+' : ''}${pts[i]}</span></div>`;
    });
    html += `<div class="extot" style="--i:${row.length}"><b class="k-a">= ${total}</b></div></div>`;
    const raw = key === 'base' ? '' : (EFFECTS[key] ? EFFECTS[key].name : SPECIALS[key] ? SPECIALS[key].name : '');
    const name = raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : '';
    html += `<div class="exwo">${ex.broken ? t('exr.broken', { n: wTot }) : t('exr.without', { name, n: wTot })}</div>`;
    return html;
  }

  // Scheda della carta: compare subito accanto alla carta sotto il mouse
  function cardTipHtml(c, inHand) {
    const name = c.kind !== 'normal' ? SPECIALS[c.kind].name : `${COL[c.color].name}${c.color2 ? '/' + COL[c.color2].name : ''} ${c.value}`;
    const key = c.kind !== 'normal' ? c.kind : c.fx;
    let html = `<div class="tip-name">${esc(name)}${c.up ? ` <span class="k-a">[+${c.up}]</span>` : ''}</div>`;
    if (c.fx) html += `<div class="tip-fx"><b>${esc(EFFECTS[c.fx].name)}</b> :: ${esc(EFFECTS[c.fx].desc)}</div>`;
    else if (c.kind !== 'normal') html += `<div class="tip-fx">${esc(SPECIALS[c.kind].note)}</div>`;
    else html += `<div class="tip-fx muted">${esc(t('tip.plain'))}</div>`;
    if (key && EXAMPLES[key]) html += `<div class="tip-ex">${esc(EXAMPLES[key])}</div>${exampleHtml(key, false)}`;
    if (inHand && G && G.mode === 'play') {
      const ex = R.explain(G, c);
      html += `<div class="tip-pts"><i>${esc(t('tip.now'))}</i> ${ex.parts.map(esc).join(' &middot; ')}${c.kind === 'battito' ? '' : ` = <b class="k-a">${R.hidden(G) ? '+?' : '+' + ex.pts}</b>`}</div>`;
    }
    return html;
  }
  function showTip(node, c, inHand) {
    const tip = $('card-tip');
    if (!tip || !c) return;
    tip.innerHTML = cardTipHtml(c, inHand);
    tip.classList.remove('hidden');
    const r = node.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    let y = r.top - th - 12;
    if (y < 8) y = r.bottom + 12;
    tip.style.left = `${clamp(x, 8, window.innerWidth - tw - 8)}px`;
    tip.style.top = `${clamp(y, 8, window.innerHeight - th - 8)}px`;
  }
  function hideTip() {
    const tip = $('card-tip');
    if (tip) tip.classList.add('hidden');
  }
  function cardInfo() { /* sostituita dalla scheda accanto alla carta */ }

  const BACK_ART = ['+---------+', '|.-.-.-.-.|', '|-.-.-.-.-|', '|  .---.  |', '| ( (@) ) |', "|  '---'  |", '|-.-.-.-.-|', '|.-.-.-.-.|', '+---------+'].join('\n');
  let prevHand = new Set();
  let prevRow = new Set();
  function renderHand() {
    const playing = G && G.mode === 'play';
    el.end.disabled = !playing || busy || discardMode;
    renderDiscard();
    if (!playing) { el.hand.innerHTML = ''; el.piles.textContent = ''; return; }
    const tutCards = tut.active ? tut.allowed() : null;
    let fresh = 0;
    el.hand.innerHTML = G.hand.map((c, i) => {
      const pv = R.preview(G, c);
      const drawn = !prevHand.has(c.uid) && !prevRow.has(c.uid);
      const ok = R.canPlay(G, i) && !busy && (!tutCards || tutCards.includes(c.uid));
      const cls = [ok ? '' : 'dim', tutCards && tutCards.includes(c.uid) ? 'tut-target' : ''];
      const preview = pv ? `${R.hidden(G) ? '+?' : '+' + pv.pts}${pv.mult > 1 ? ` x${pv.mult}` : ''}` : (c.kind === 'battito' ? t('hand.newhand') : '');
      if (pv && pv.mult > 1) cls.push('chain');
      if (discardMode) { cls.length = 0; cls.push(marked.includes(c.uid) ? 'marked' : 'markable'); }
      if (pv && G.gaze && pv.color === G.gaze) cls.push('gazed');
      const tag = c.kind !== 'normal' ? SHORT[c.kind] : c.fx ? SHORT[c.fx] : '';
      // Ventaglio: le carte si inclinano verso il centro della mano. Con tante carte
      // l'inclinazione e la discesa si riducono, cosi' le carte ai lati non escono dallo schermo.
      const half = Math.max(1, (G.hand.length - 1) / 2);
      const off = i - (G.hand.length - 1) / 2;
      const rot = off * Math.min(4, 9 / half);
      const dy = off * off * Math.min(3, 12 / (half * half));
      let fan = `--rot:${rot.toFixed(1)}deg;--dy:${dy.toFixed(1)}px`;
      if (drawn) { cls.push('drawn'); fan += `;--fd:${(fresh++ * 0.07).toFixed(2)}s`; }
      return cardHtml(c, { cls, style: fan, data: `data-hand="${i}"`, preview: `${i + 1}: ${preview}`, note: tag });
    }).join('');
    prevHand = new Set(G.hand.map((c) => c.uid));
    prevRow = new Set(G.row.map((c) => c.uid));
    // la carta mostra il dorso, si gira a meta' animazione
    el.hand.querySelectorAll('.card.drawn').forEach((n) => {
      const pre = n.querySelector('pre');
      if (!pre) return;
      const front = pre.textContent;
      const delay = parseFloat(n.style.getPropertyValue('--fd')) * 1000 || 0;
      pre.textContent = BACK_ART;
      pre.classList.add('back');
      setTimeout(() => { pre.textContent = front; pre.classList.remove('back'); }, delay + 210);
    });
    // Se le carte non entrano in larghezza si sovrappongono quanto basta
    const first = el.hand.firstElementChild;
    if (first) {
      const n = G.hand.length;
      // Lo spazio disponibile si misura sulla colonna che contiene la mano:
      // la mano stessa si restringe con le carte e falserebbe il calcolo
      const need = n * (first.offsetWidth + 8);
      const avail = (el.hand.parentElement || el.hand).clientWidth - 24;
      el.hand.style.setProperty('--ov', need > avail && n > 1 ? `${((avail - need) / (n - 1) / 2).toFixed(1)}px` : '0px');
    }
    cardInfo(-1);
    el.piles.textContent = t('piles', { d: G.drawPile.length, s: G.discard.length, c: G.deck.length });
  }

  /* ---- Finestre ---- */
  const TITLE_ART = [
    "        .-\"\"\"\"\"\"\"-.",
    "      .'  .-----.  '.",
    "     /   /  ( )  \\   \\",
    "     \\   \\       /   /",
    "      '.  '-----'  .'",
    "        '-.......-'"
  ].join('\n');

  function btn(act, label, primary, disabled) {
    return `<button class="ab ${primary ? 'primary' : ''}" type="button" data-act="${act}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  }

  /* ---- Classifica: online con Supabase (classifica-config.js), altrimenti locale ---- */
  const BOARD_CFG = window.SGUARDO_CLASSIFICA || {};
  // Da localhost (prove in locale) la classifica resta nel browser: niente punteggi finti online
  const IS_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const boardOnline = !!(BOARD_CFG.url && BOARD_CFG.key) && !IS_LOCAL;
  const BOARD_API = boardOnline ? `${String(BOARD_CFG.url).replace(/\/+$/, '')}/rest/v1/classifica` : '';
  // Le nuove chiavi Supabase "sb_publishable_..." vanno solo nell'header apikey;
  // le vecchie chiavi "anon" (eyJ...) anche come Bearer.
  const BOARD_HEADERS = !boardOnline ? {}
    : String(BOARD_CFG.key).startsWith('sb_') ? { apikey: BOARD_CFG.key }
    : { apikey: BOARD_CFG.key, Authorization: `Bearer ${BOARD_CFG.key}` };
  const board = { list: null, loading: false, sending: false, error: '', view: 'seduta' };
  let boardHasColpo = true; // diventa false se la tabella online non ha ancora la colonna "colpo"

  function sortBoard(list) {
    return list.sort((x, y) => y.seduta - x.seduta || y.punti - x.punti || String(x.creato).localeCompare(String(y.creato)));
  }

  async function boardFetch() {
    board.loading = true;
    board.error = '';
    try {
      if (boardOnline) {
        const byHit = board.view === 'colpo';
        const order = byHit ? 'colpo.desc,creato.asc' : 'seduta.desc,punti.desc,creato.asc';
        // con livello e occhio (dopo supabase-livello.sql); se la tabella non li ha, senza
        let res = await fetch(`${BOARD_API}?select=nome,seduta,punti,colpo,livello,occhio,creato&order=${order}&limit=20`, { headers: BOARD_HEADERS });
        if (!res.ok) res = await fetch(`${BOARD_API}?select=nome,seduta,punti,colpo,creato&order=${order}&limit=20`, { headers: BOARD_HEADERS });
        if (!res.ok && !byHit) {
          // tabella senza la colonna "colpo": si legge la classifica classica
          boardHasColpo = false;
          res = await fetch(`${BOARD_API}?select=nome,seduta,punti,creato&order=${order}&limit=20`, { headers: BOARD_HEADERS });
        }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        board.list = await res.json();
      } else {
        const local = store.get('board', []);
        board.list = (board.view === 'colpo'
          ? local.slice().sort((x, y) => (y.colpo || 0) - (x.colpo || 0))
          : sortBoard(local)).slice(0, 20);
      }
    } catch (e) {
      board.error = t('board.err');
      board.list = board.list || [];
    }
    board.loading = false;
    renderModal();
    frameify();
  }

  // Invia il punteggio della partita finita: con il nome scritto, oppure "Sconosciuto"
  async function boardPost(nome, quiet) {
    if (!G || G.boardSent) return false;
    G.boardSent = true;
    const entry = { nome, seduta: G.seduta, punti: G.stats.total, colpo: G.stats.bestHit || 0, livello: G.level || 1, occhio: G.eye || 'occhio' };
    try {
      if (boardOnline) {
        const send = (body) => fetch(BOARD_API, {
          method: 'POST',
          keepalive: true,
          headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, BOARD_HEADERS),
          body: JSON.stringify(body)
        });
        let res = await send(entry);
        // la tabella non ha ancora le colonne nuove: si salva senza, un passo alla volta
        const plain = Object.assign({}, entry);
        if (!res.ok) { delete plain.livello; delete plain.occhio; res = await send(plain); }
        if (!res.ok) { delete plain.colpo; res = await send(plain); }
        if (!res.ok) throw new Error('HTTP ' + res.status);
      } else {
        const local = store.get('board', []);
        local.push(Object.assign({ creato: new Date().toISOString() }, entry));
        store.set('board', sortBoard(local).slice(0, 50));
      }
      return true;
    } catch (e) {
      G.boardSent = false;
      if (!quiet) board.error = t('board.sendErr');
      return false;
    }
  }

  async function boardSubmit() {
    if (!G || G.mode !== 'lost' || G.boardSent || board.sending) return;
    const input = $('board-name');
    const nome = (input ? input.value : '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 16);
    if (!nome) { board.error = t('board.noname'); renderModal(); frameify(); return; }
    store.set('nome', nome);
    board.sending = true;
    board.error = '';
    renderModal();
    frameify();
    await boardPost(nome);
    board.sending = false;
    await boardFetch();
  }

  // Partita finita senza nome: si salva comunque come "Sconosciuto" quando si esce dalla schermata
  function boardAutoSave() {
    if (DIRECTOR) return;
    if (G && G.mode === 'lost' && !G.boardSent) boardPost(t('board.unknown'), true);
  }
  window.addEventListener('pagehide', boardAutoSave);

  const TRACK_ON = boardOnline && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  function newRunId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
  }
  // Telemetria (supabase-partite.sql + supabase-telemetria.sql): anonima, solo per bilanciare il gioco
  const BUILD = '2026-12-08b';
  function deckInfo() {
    const fx = {};
    let sum = 0;
    let n = 0;
    for (const c of G.deck) {
      const k = c.kind !== 'normal' ? c.kind : c.fx;
      if (k) fx[k] = (fx[k] || 0) + 1;
      if (c.kind === 'normal') { sum += c.value; n++; }
    }
    return { carte: G.deck.length, media: n ? Math.round((sum / n) * 10) / 10 : 0, effetti: fx };
  }
  function sedutaInfo() {
    return {
      tier: R.tier(G.seduta), boss: G.boss || null,
      soglia: G.target, soglia_curva: G.curve || G.target, adattata: !!G.adapted, forza: Math.round(G.powerRef || 0),
      punti: G.score, colpi: (G.sedHits || []).slice(0, 12), battiti: G.maxBattiti, scarti_rimasti: G.discards,
      oneshot: !!G.oneShot, lenti: G.lenses.slice(), lacrime: G.lacrime, mazzo: deckInfo(),
      saltate: G.stats.skipped || 0, miglior_colpo: G.stats.bestHit || 0
    };
  }
  function track(evento, extra) {
    if (DIRECTOR || !TRACK_ON || !G) return;
    if (!G.runId) G.runId = newRunId();
    const base = { v: BUILD, livello: G.level || 1, occhio: G.eye || 'occhio', dono: G.gift || null };
    const dati = Object.assign(base, evento === 'seduta' || evento === 'fine' ? sedutaInfo() : {}, extra || {});
    const body = { run: G.runId, evento, seduta: evento === 'inizio' ? 0 : G.seduta, punti: G.stats.total || 0, dati };
    const send = (b) => fetch(BOARD_API.replace(/classifica$/, 'partite'), {
      method: 'POST',
      keepalive: true,
      headers: Object.assign({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }, BOARD_HEADERS),
      body: JSON.stringify(b)
    });
    try {
      // se il database non ha ancora la colonna "dati" (supabase-telemetria.sql non eseguito),
      // gli eventi di base partono lo stesso senza dettagli
      send(body).then((r) => {
        if (!r.ok && ['inizio', 'seduta', 'fine'].includes(evento)) {
          const plain = Object.assign({}, body);
          delete plain.dati;
          return send(plain);
        }
        return null;
      }).catch(() => {});
    } catch (e) { /* le statistiche non devono mai bloccare il gioco */ }
  }

  function boardTable() {
    if (board.loading && !board.list) return `<pre class="board">${t('board.loading')}</pre>`;
    const list = board.list || [];
    if (!list.length) return `<pre class="board">${t('board.empty')}</pre>`;
    const byHit = board.view === 'colpo';
    const head = byHit ? t('board.headHit') : t('board.head');
    // intensita' e occhio: "I3 Antico" (l'occhio normale non si scrive)
    const tag = (e) => {
      const lv = t('lvl.short') + (e.livello || 1);
      const oc = e.occhio && e.occhio !== 'occhio' && EYES[e.occhio] ? EYES[e.occhio].name.replace(/^Occhio /, '').replace(/ Eye$/, '') : '';
      return `${lv} ${oc}`.trimEnd();
    };
    const lines = list.map((e, i) => {
      const n = String(i + 1).padStart(2) + '.';
      if (byHit) return `${n}  ${String(e.nome).slice(0, 16).padEnd(16)}  ${String(e.colpo || 0).padStart(9)}  ${String(e.seduta).padStart(6)}  ${tag(e)}`;
      return `${n}  ${String(e.nome).slice(0, 16).padEnd(16)}  ${String(e.seduta).padStart(6)}  ${String(e.punti).padStart(9)}  ${tag(e)}`;
    });
    return `<pre class="board"><b>${head}</b>\n${'-'.repeat(head.length)}\n${esc(lines.join('\n'))}</pre>
      <p class="muted board-legend">${t('board.legend')}</p>`;
  }

  const LOGO = String.raw`
 _      ___     ____   ____ _   _    _    ____  ____   ___
| |    / _ \   / ___| / ___| | | |  / \  |  _ \|  _ \ / _ \
| |   | | | |  \___ \| |  _| | | | / _ \ | |_) | | | | | | |
| |___| |_| |   ___) | |_| | |_| |/ ___ \|  _ <| |_| | |_| |
|_____|\___/   |____/ \____|\___//_/   \_\_| \_\____/ \___/`.replace(/^\n/, '');

  // Animazione della schermata iniziale
  let titleIntro = true;     // la prossima volta che compare il menu, parte l'animazione
  let eyeWakeUntil = -1;     // fino a questo istante l'occhio resta chiuso, poi si apre
  function logoIntro(node) {
    if (!node) return;
    eyeWakeUntil = simTime + 0.9;
    const lines = LOGO.split('\n');
    const width = Math.max(...lines.map((l) => l.length));
    // ogni carattere ha il suo istante: da sinistra a destra, con un po' di disordine
    const at = lines.map((l) => Array.from(l, (ch, c) => 0.25 + (c / width) * 0.85 + Math.random() * 0.3));
    const NOISE = '#@%&*+=-:.<>/\\|';
    const t0 = performance.now();
    const step = () => {
      const p = (performance.now() - t0) / 1000;
      node.textContent = lines.map((l, r) => Array.from(l, (ch, c) => {
        if (ch === ' ') return ' ';
        const tc = at[r][c];
        if (p >= tc) return ch;
        if (p >= tc - 0.35) return NOISE[Math.floor(Math.random() * NOISE.length)];
        return ' ';
      }).join('')).join('\n');
      if (p < 1.5 && node.isConnected) requestAnimationFrame(step);
      else node.textContent = LOGO;
    };
    requestAnimationFrame(step);
    setTimeout(() => sfx.newBeat(), 1100);
  }

  function renderModal() {
    let kind = modal ? modal.kind : null;
    if (!kind && !G && !cinema) kind = 'title';
    if (!kind && G && !holdModal) {
      if (G.mode === 'won') kind = 'won';
      else if (G.mode === 'shop') kind = 'shop';
      else if (G.mode === 'lost') kind = 'lost';
    }
    document.body.classList.toggle('title-screen', kind === 'title' && !G);
    document.body.classList.toggle('setup-screen', kind === 'setup' && !G);
    el.modal.classList.toggle('hidden', !kind);
    el.modal.classList.toggle('see', kind === 'settings');
    el.modal.classList.toggle('start', kind === 'title');
    el.modal.classList.toggle('setup', kind === 'setup');
    if (!kind) return;
    const b = el.box;
    const sample = [mk('c', 2), mk('c', 3), mk('c', 4)];
    const help = !store.get('noHelp', false);

    if (kind === 'title') {
      const rec = store.get('record', 0);
      const open = GIFTS.filter((g) => g.need <= rec).length;
      const nx = GIFTS.find((g) => g.need > rec);
      // La prima volta che compare: l'occhio si apre, il logo si decifra, il menu sale
      const intro = titleIntro;
      titleIntro = false;
      const d = (n) => (intro ? ` style="--d:${n}s"` : '');
      b.innerHTML = `<pre class="logo">${intro ? '' : esc(LOGO)}</pre>
        <div class="${intro ? 'intro' : ''}">
          <p class="tagline"${d(1.5)}>${t('start.tag')}</p>
          ${rec ? `<p class="muted"${d(1.75)}>${t('start.record', { rec, open, tot: GIFTS.length })}${nx ? t('start.nextGift', { n: nx.need }) : ''}</p>` : ''}
          <div class="start-menu">
            ${savedRun() ? `<span${d(1.85)}>${btn('continue-run', t('start.continue', { n: savedRun().seduta }), true)}</span>` : ''}
            <span${d(1.9)}>${btn('start', t('start.play'), !savedRun())}</span>
            <span${d(2.0)}>${btn('start-tut', t('start.tutorial'))}</span>
            <span${d(2.1)}>${btn('board-open', t('start.board'))}</span>
            <span${d(2.15)}>${btn('catalog', t('start.catalog'))}</span>
            <span${d(2.18)}>${btn('phrases', t('start.phrases'))}</span>
            <span${d(2.19)}>${btn('ach', t('start.ach', { n: achDone.size, t: ACH.length }))}</span>
            <span${d(2.2)}>${btn('cinema', t('start.cinema'))}</span>
          </div>
          <div class="start-opts"${d(2.4)}>
            <span>${t('start.lang')}:</span>
            <button class="ab ${LANG === 'it' ? 'primary' : ''}" type="button" data-act="lang-it">${LANG === 'it' ? '(o)' : '( )'} italiano</button>
            <button class="ab ${LANG === 'en' ? 'primary' : ''}" type="button" data-act="lang-en">${LANG === 'en' ? '(o)' : '( )'} english</button>
            <span class="sep">::</span>
            <button class="ab ${help ? 'primary' : ''}" type="button" data-act="help-toggle">${help ? '[x]' : '[ ]'} ${t('start.help')}</button>
          </div>
        </div>`;
      if (intro) logoIntro(b.querySelector('.logo'));
    } else if (kind === 'setup') {
      // Prima della partita: intensita' (difficolta') e occhio (avversario), l'occhio vero a destra commenta
      const { lv, ei } = modal;
      const mx = store.get('maxLevel', 1);
      const lvLock = lv > mx;
      const eyeLock = ei > eyeMax();
      const id = EYE_ORDER[ei];
      const rules = lv === 1 ? [t('lvl.1')] : Array.from({ length: lv - 1 }, (_, i) => t('lvl.' + (i + 2)));
      const meter = '#'.repeat(lv) + '.'.repeat(MAX_LEVEL - lv);
      const lvWhy = lv === mx + 1 ? t('su.lvLockNext', { n: mx }) : t('su.lvLockFar', { n: lv - 1 });
      const eyeWhy = !eyeLock ? '' : ei === eyeMax() + 1 ? t('su.eyeLockNext', { e: esc(EYES[EYE_ORDER[eyeMax()]].name) }) : t('su.eyeLockFar', { e: esc(EYES[EYE_ORDER[ei - 1]].name) });
      const arrow = (act, off) => `<button class="ab" type="button" data-act="${act}" ${off ? 'disabled' : ''}>${act.endsWith('dn') ? '&lt;' : '&gt;'}</button>`;
      b.innerHTML = `<div class="setup-box">
        <h2>${t('su.title')}</h2>
        <section class="su-block su-lv">
          <div class="su-h">${t('lvl.label')}</div>
          <div class="su-pick">${arrow('su-lv-dn', lv <= 1)}<b class="su-num">${lv}</b>${arrow('su-lv-up', lv >= MAX_LEVEL)}
            <pre class="su-meter">[${meter}]</pre>${lvLock ? `<span class="su-lock">${t('su.locked')}</span>` : ''}</div>
          <p class="muted">${t('su.lvWhat')}</p>
          <ul class="su-rules">${rules.map((r, i) => `<li${i === rules.length - 1 && lv > 1 ? ' class="new"' : ''}>${r}</li>`).join('')}</ul>
          ${lvLock ? `<p class="su-why">${lvWhy}</p>` : ''}
        </section>
        <section class="su-block su-eye">
          <div class="su-h">${t('eyes.label')}</div>
          <div class="su-pick">${arrow('su-eye-dn', ei <= 0)}<b class="su-name">${esc(EYES[id].name)}</b>${arrow('su-eye-up', ei >= EYE_ORDER.length - 1)}
            <span class="muted">${ei + 1}/${EYE_ORDER.length}</span>${eyeLock ? `<span class="su-lock">${t('su.locked')}</span>` : ''}</div>
          <p class="muted">${t('su.eyeWhat')}</p>
          <p class="su-desc">${esc(EYES[id].desc)}</p>
          ${eyeLock ? `<p class="su-why">${eyeWhy}</p>` : ''}
        </section>
        <div class="btn-row">${btn('su-play', lvLock || eyeLock ? t('su.playLocked') : t('su.play'), true, lvLock || eyeLock)}${btn('su-back', t('su.back'))}</div>
        <p class="muted su-keys">${t('su.keys')}</p>
      </div>`;
    } else if (kind === 'news') {
      const n = NEWS[modal.feature];
      b.innerHTML = `<div class="tag-new">${t('news.tag', { n: G.seduta })}</div><h2>${n.title}</h2><p>${n.text}</p>
        ${G.boss && modal.feature === 'boss' ? `<p><b>${BOSSES[G.boss].name}:</b> ${BOSSES[G.boss].desc}</p>` : ''}
        <div class="btn-row">${btn('close-news', t('news.ok'), true)}${btn('help-off', t('news.hide'))}</div>`;
    } else if (kind === 'won') {
      b.innerHTML = `<h2>${t('won.title')}</h2>
        ${G.oneShot ? `<div class="tag-new">${t('ban.oneshot')}</div>` : ''}
        <p>${t('won.text', { n: G.seduta, b: G.battiti - 1, r: G.reward })}${G.oneShot ? `<br><span class="k-a">${t('ban.oneshotSub')}</span>` : ''}</p>
        <div class="btn-row">${btn('continue', G.seduta + 1 >= FEATURES.shop ? t('won.shop') : t('common.next'), true)}</div>`;
    } else if (kind === 'shop') {
      const items = G.shop.map((it, i) => {
        const can = !it.sold && G.lacrime >= it.price && !(it.type === 'lens' && G.lenses.length >= (G.lensSlots || LENS_SLOTS));
        const body = it.type === 'card'
          ? cardHtml(it.card, { cls: 'static', note: true })
          : `<div class="lens"><pre class="${lensArt(it.lens).cls}">${esc(lensArt(it.lens).art)}</pre><b>${LENSES[it.lens].name}</b><div class="note">${LENSES[it.lens].desc}</div></div>`;
        const cursed = it.curse || (it.type === 'lens' && LENSES[it.lens].curse);
        return `<div class="shop-item ${it.sold ? 'sold' : ''} ${cursed ? 'curse' : ''}">${cursed ? `<div class="curse-tag">${t('curse.tag')}</div>` : ''}${body}
          <button class="ab" type="button" data-buy="${i}" ${can ? '' : 'disabled'}>${it.sold ? t('shop.sold') : `~${it.price}`}</button></div>`;
      }).join('');
      const canRemove = !G.removedThisShop && G.lacrime >= 2 && G.deck.length > 8;
      b.innerHTML = `<h2>${t('shop.title')}</h2>
        <p>${t('shop.text', { l: G.lacrime, t: R.targetOf(G, G.seduta + 1) })}</p>
        ${G.lastUpgrade ? `<div class="upgraded-note">${miniHtml(G.lastUpgrade.card)}<span>${t('up.done', { from: G.lastUpgrade.from, to: G.lastUpgrade.to })}</span></div>` : ''}
        <div class="row-c">${items}</div>
        <div class="btn-row">${R.slotPrice(G) != null && G.seduta + 1 >= FEATURES.lenses ? btn('lens-slot', t('shop.slot', { n: R.slotPrice(G), a: G.lensSlots || LENS_SLOTS, b: (G.lensSlots || LENS_SLOTS) + 1 }), false, G.lacrime < R.slotPrice(G)) : ''}${btn('reroll', t('shop.reroll', { n: G.rerollCost }), false, G.lacrime < G.rerollCost)}${btn('upgrade', t('shop.upgrade'), false, G.upgradedThisShop || G.lacrime < 3)}${btn('remove', t('shop.remove'), false, !canRemove)}${btn('leave', t('common.next'), true)}</div>`;
    } else if (kind === 'upgrade') {
      const ups = G.deck.filter((c) => c.kind === 'normal' && c.value < 9).sort((x, y) => y.value - x.value);
      b.innerHTML = `<h2>${t('up.title')}</h2><p class="muted">${t('up.text')}</p>
        <div class="row-c">${ups.map((c) => cardHtml(c, { cls: 'static pick', note: true, preview: `${c.value} -> ${c.value + 1}`, data: `data-upgrade="${c.uid}"` })).join('')}</div>
        <div class="btn-row">${btn('back', t('common.back'))}</div>`;
    } else if (kind === 'remove') {
      b.innerHTML = `<h2>${t('remove.title')}</h2><p class="muted">${t('remove.text')}</p>
        <div class="row-c">${G.deck.slice().sort((x, y) => x.value - y.value).map((c) => {
          const cost = R.removeCost(c);
          return cardHtml(c, { cls: 'static pick' + (G.lacrime < cost ? ' dim' : ''), note: cost > 2 ? `~${cost}` : true, data: `data-remove="${c.uid}"` });
        }).join('')}</div>
        <div class="btn-row">${btn('back', t('common.back'))}</div>`;
    } else if (kind === 'deck') {
      b.innerHTML = `<h2>${t('deck.title')}</h2><p class="muted">${t('deck.count', { n: G.deck.length })}</p>
        <div class="row-c">${G.deck.slice().sort((x, y) => (x.color || 'z').localeCompare(y.color || 'z') || x.value - y.value).map((c) => cardHtml(c, { cls: 'static', note: true })).join('')}</div>
        <div class="btn-row">${btn('back', t('common.close'))}</div>`;
    } else if (kind === 'lost') {
      const typed = $('board-name') ? $('board-name').value : store.get('nome', '');
      const form = G.boardSent
        ? `<p class="k-c">${t('lost.sent')}${boardOnline ? '' : t('lost.local')}</p>`
        : `<div class="board-form">${t('lost.name')} <input id="board-name" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(typed)}" />
           ${btn('board-send', board.sending ? t('lost.sending') : t('lost.send'), true, board.sending)}</div>`;
      const rec = store.get('record', 0);
      const nextGift = GIFTS.find((g) => g.need > rec);
      b.innerHTML = `${G.newRecord ? `<div class="tag-new">${t('lost.record')}</div>` : ''}<h2>${t('lost.title')}</h2>
        <p>${t('lost.text', { s: G.seduta, m: G.target - G.score, r: rec })}<br>
        ${(G.newGifts || []).map((g) => `<span class="k-a">${t('lost.gift', { name: g.name, desc: g.desc })}</span><br>`).join('')}
        ${G.newEye ? `<span class="k-v">${t('eyes.unlocked', { n: esc(EYES[G.newEye].name) })} :: ${esc(EYES[G.newEye].desc)}</span><br>` : ''}
        ${G.newLevel ? `<span class="k-r">${t('lvl.unlocked', { n: G.newLevel })} :: ${t('lvl.' + G.newLevel)}</span><br>` : ''}
        ${nextGift ? `<span class="muted">${t('lost.nextGift', { n: nextGift.need, name: nextGift.name })}</span><br>` : ''}
        </p>${runSummaryHtml()}
        ${form}
        ${board.error ? `<p class="k-r">${esc(board.error)}</p>` : ''}
        ${G.boardSent ? boardTable() : ''}
        <div class="btn-row">${btn('again', t('lost.again'), true)}${btn('share-img', t('sum.share'))}${btn('restart', t('lost.menu'))}</div>`;
    } else if (kind === 'gift') {
      const rec = store.get('record', 0);
      const open = GIFTS.filter((g) => g.need <= rec);
      const next = GIFTS.find((g) => g.need > rec);
      b.innerHTML = `<h2>${t('gift.title')}</h2><p class="muted">${t('gift.sub')}</p>
        <div class="row-c">${open.map((g) => `<button class="gift af" type="button" data-gift="${g.id}"><b>${g.name}</b><br><span>${g.desc}</span></button>`).join('')}</div>
        ${next ? `<p class="muted">${t('gift.next', { n: next.need, name: next.name })}</p>` : ''}
        <div class="btn-row">${btn('gift-none', t('gift.none'))}</div>`;
    } else if (kind === 'board') {
      b.innerHTML = `<h2>${t('board.title')}</h2>
        <p class="muted">${boardOnline ? t('board.online') : t('board.localNote')}</p>
        ${board.error ? `<p class="k-r">${esc(board.error)}</p>` : ''}
        <div class="btn-row board-tabs">
          <button class="ab ${board.view === 'seduta' ? 'primary' : ''}" type="button" data-act="board-view-seduta">${board.view === 'seduta' ? '(o)' : '( )'} ${t('board.tabSeduta')}</button>
          <button class="ab ${board.view === 'colpo' ? 'primary' : ''}" type="button" data-act="board-view-colpo">${board.view === 'colpo' ? '(o)' : '( )'} ${t('board.tabColpo')}</button>
        </div>
        ${board.view === 'colpo' && boardOnline && !boardHasColpo ? `<p class="muted">${t('board.noColpo')}</p>` : ''}
        ${boardTable()}
        <div class="btn-row">${btn('board-refresh', t('board.refresh'))}${btn('back', t('common.close'), true)}</div>`;
    } else if (kind === 'settings') {
      const opt = (key, list) => list.map(([v, label]) =>
        `<button class="ab ${eyeSet[key] === v ? 'primary' : ''}" type="button" data-set="${key}" data-val="${v}">${eyeSet[key] === v ? '(o)' : '( )'} ${t(`opt.${key}.${v}`, null, label)}</button>`).join(' ');
      const tog = (key, label) => `<button class="ab ${eyeSet[key] ? 'primary' : ''}" type="button" data-set="${key}">${eyeSet[key] ? '[x]' : '[ ]'} ${label}</button>`;
      // tre sezioni: schermo (grafica), occhio (personalizzazione), carte (stile del mazzo)
      const head = (k) => `<h3 class="set-h">${t(k)}</h3>`;
      b.innerHTML = `<h2>${t('set.title')}</h2><div class="set-grid">
        ${head('set.h.screen')}
        <span>${t('set.screen')}</span><div>${tog('crt', t('set.crt'))} ${tog('calm', t('set.calm'))}</div>
        <span>${t('set.detail')}</span><div>${opt('detail', EYE_OPTS.detail)}</div>
        ${head('set.h.eye')}
        <span>${t('set.size')}</span><div><button class="ab" type="button" data-set="zoom" data-val="-0.1">-</button> <b>${eyeSet.zoom.toFixed(1)}x</b> <button class="ab" type="button" data-set="zoom" data-val="0.1">+</button></div>
        <span>${t('set.chars')}</span><div>${opt('charset', EYE_OPTS.charset)}</div>
        <span>${t('set.colors')}</span><div>${opt('theme', EYE_OPTS.theme)}</div>
        <span>${t('set.iris')}</span><div>${opt('iris', EYE_OPTS.iris)}${eyeSet.theme !== 'iride' ? ` <i>${t('set.irisNote')}</i>` : ''}</div>
        <span>${t('set.stroke')}</span><div>${tog('edges', t('set.edges'))} ${tog('dither', t('set.dither'))}</div>
        <span>${t('set.glint')}</span><div>${opt('glint', EYE_OPTS.glint)}</div>
        <span>${t('set.morph')}</span><div>${opt('morph', EYE_OPTS.morph)}${G && G.boss ? ` <i>${t('set.bossNote')}</i>` : ''}</div>
        ${cinema ? `<span>${t('set.pose')}</span><div>${opt('pose', EYE_OPTS.pose)}</div>
        <span>${t('set.gaze')}</span><div>${opt('gaze', EYE_OPTS.gaze)}</div>` : `<span>${t('set.cinema')}</span><div><i>${t('set.cinemaNote')}</i> ${btn('cinema', t('set.openCinema'))}</div>`}
        ${head('set.h.cards')}
        <span>${t('set.cards')}</span><div>${opt('cards', EYE_OPTS.cards)}</div>
      </div>
      <div class="btn-row"><button class="ab" type="button" data-set="reset">${t('set.reset')}</button>${cinema ? btn('snap', t('set.snap')) : ''}${btn('back', t('common.close'), true)}</div>`;
    } else if (kind === 'wallpaper') {
      b.innerHTML = `<h2>${t('wall.title')}</h2><div class="guide"><p>${t('wall.text')}</p>
        <p>${t('wall.link')}</p>
        <p><input class="wall-url" id="wall-url" readonly value="${esc(wallpaperUrl())}" /> ${btn('wall-copy', t('wall.copy'))}</p></div>
        <div class="btn-row">${btn('back', t('common.close'), true)}</div>`;
    } else if (kind === 'ach') {
      const mx = store.get('maxLevel', 1);
      const rows = ACH.map((a) => {
        const on = achDone.has(a.id);
        const reward = a.lens && LENSES[a.lens] ? `<span class="k-a">${t('ach.reward', { l: esc(LENSES[a.lens].name) })}</span>` : '';
        return `<li class="${on ? 'on' : ''}"><b>${on ? '[x]' : '[ ]'} ${esc(t('ach.n.' + a.id))}</b> <span class="muted">:: ${esc(t('ach.d.' + a.id))}</span> ${reward}</li>`;
      }).join('');
      const lv = [];
      for (let k = 1; k <= MAX_LEVEL; k++) lv.push(`<li class="${k <= mx ? 'on' : ''}"><b>${k <= mx ? '(o)' : '( )'} ${t('lvl.label')} ${k}</b> <span class="muted">:: ${t('lvl.' + k)}</span></li>`);
      b.innerHTML = `<h2>${t('ach.title')}</h2>
        <p class="muted">${t('ach.count', { n: achDone.size, t: ACH.length })}</p>
        <div class="catalog"><ul class="ach-list">${rows}</ul>
        <h3>&gt; ${t('lvl.title')}</h3><p class="muted">${t('lvl.how')}</p><ul class="ach-list">${lv.join('')}</ul>
        <h3>&gt; ${t('eyes.title')}</h3><p class="muted">${t('eyes.how')}</p><ul class="ach-list">${EYE_ORDER.map((k, i) =>
          `<li class="${i <= eyeMax() ? 'on' : ''}"><b>${i <= eyeMax() ? '(o)' : '( )'} ${esc(EYES[k].name)}</b> <span class="muted">:: ${i <= eyeMax() ? esc(EYES[k].desc) : '? ? ?'}</span></li>`).join('')}</ul></div>
        <div class="btn-row">${btn('back', t('common.close'), true)}</div>`;
    } else if (kind === 'blind') {
      const [ra, rb] = G.skipRewards || [];
      const prev = (r) => (r && r.card ? cardHtml(r.card, { cls: 'static', note: true })
        : r && r.lens ? `<div class="lens"><pre class="${lensArt(r.lens).cls}">${esc(lensArt(r.lens).art)}</pre><b>${esc(LENSES[r.lens].name)}</b></div>` : '');
      const col = (n, tr, r) => `<div class="blind-col"><div class="blind-h tier-${tr}">${t('tier.' + tr)}</div>
        <div class="muted">${t('skip.target', { n, t: R.targetOf(G, n) })}</div>${prev(r)}
        <div class="k-a">${t('skip.prize', { r: esc(skipRewardText(r)) })}</div></div>`;
      b.innerHTML = `<h2>${t('skip.title')}</h2>
        <p>${t('skip.text2')}</p>
        <div class="blind-cols">${col(G.seduta, 'distratto', ra)}${col(G.seduta + 1, 'attento', rb)}</div>
        <p class="muted">${t('skip.note')}</p>
        <div class="btn-row">${btn('blind-play', t('skip.play0'), true)}${btn('blind-skip1', t('skip.skip1'))}${btn('blind-skip2', t('skip.skip2'))}</div>`;
    } else if (kind === 'phrases') {
      const tiers = [0, 1, 2, 3, 4].map((n) => t('phr.tier' + n));
      const bossNames = Object.keys(BOSSES).map((k) => BOSSES[k].name);
      let got = 0;
      let tot = 0;
      const row = (txt, id, tag) => {
        tot++;
        const on = heard.has(id);
        if (on) got++;
        const shown = on ? esc(txt.replace(/\{c\}/g, t('phr.color'))) : esc(txt.replace(/[^\s.,!?'"]/g, '\u00b7'));
        return `<li class="${on ? '' : 'locked'}">${tag ? `<span class="muted">${esc(tag)} ::</span> ` : ''}${shown}</li>`;
      };
      const groups = GLOSS_KINDS.filter((k) => LINES[k] && LINES[k].length).map((k) => {
        const pool = LINES[k];
        let items;
        if (Array.isArray(pool[0])) items = pool.map((list, lv) => list.map((x, i) => row(x, `${k}.${lv}.${i}`, tiers[lv])).join('')).join('');
        else items = pool.map((x, i) => row(x, `${k}.${i}`, k === 'boss' ? bossNames[i] : '')).join('');
        const head = k.startsWith('eye_') && EYES[k.slice(4)] ? EYES[k.slice(4)].name : t('phr.k.' + k);
        return `<h3>&gt; ${esc(head)}</h3><ul class="phrases">${items}</ul>`;
      }).join('');
      b.innerHTML = `<h2>${t('phr.title')}</h2>
        <p class="muted">${t('phr.count', { n: got, t: tot })}</p>
        <div class="catalog">${groups}</div>
        <div class="btn-row">${btn('back', t('common.close'), true)}</div>`;
    } else if (kind === 'catalog') {
      const ex = (k) => `<div class="cat-ex">${esc(EXAMPLES[k])}</div>${exampleHtml(k, true)}`;
      const fxCards = Object.keys(EFFECTS).map((k, n) => {
        const c = mk(['c', 'a', 'v'][n % 3], 3 + (n % 3), 'normal', k, k === 'bicolore' ? 'a' : null);
        if (k === 'bicolore') c.color = 'c';
        return `<div class="cat-item">${cardHtml(c, { cls: 'static' })}<div class="cat-text"><b>${esc(EFFECTS[k].name)}</b> <span class="muted">(${t('cat.from', { n: EFFECTS[k].from })})</span><br>${esc(EFFECTS[k].desc)}${ex(k)}</div></div>`;
      }).join('');
      const spCards = Object.keys(SPECIALS).map((k) => {
        const c = mk(null, SPECIALS[k].value, k);
        return `<div class="cat-item">${cardHtml(c, { cls: 'static' })}<div class="cat-text"><b>${esc(SPECIALS[k].name)}</b><br>${esc(SPECIALS[k].note)}${ex(k)}</div></div>`;
      }).join('');
      const open = unlockedLenses();
      const lens = Object.keys(LENSES).map((k) => {
        const locked = LENS_LOCK[k] && !open.includes(k);
        if (LENSES[k].curse) return `<div class="cat-lens curse"><b class="k-r">(x) ${esc(LENSES[k].name)}</b> <i class="k-r">${t('curse.tag')}</i> :: ${esc(LENSES[k].desc)}</div>`;
        return `<div class="cat-lens ${locked ? 'locked' : ''}"><b class="${locked ? 'muted' : 'k-c'}">${locked ? '[-]' : '(o)'} ${esc(LENSES[k].name)}</b> :: ${esc(LENSES[k].desc)}${locked ? ` <i class="k-a">${t('cat.lensLock', { a: t('ach.n.' + LENS_LOCK[k]) })}</i>` : ''}</div>`;
      }).join('');
      b.innerHTML = `<h2>${t('cat.title')}</h2><div class="catalog">
        <h3>&gt; ${t('cat.h.base')}</h3>
        <div class="cat-item">${cardHtml(mk('c', 3), { cls: 'static' })}<div class="cat-text">${t('cat.base')}${ex('base')}</div></div>
        <h3>&gt; ${t('cat.h.fx')}</h3>${fxCards}
        <h3>&gt; ${t('cat.h.special')}</h3>${spCards}
        <h3>&gt; ${t('cat.h.lens')}</h3>${lens}
      </div><div class="btn-row">${btn('back', t('common.close'), true)}</div>`;
    } else if (kind === 'guide') {
      const sd = G ? G.seduta : 1;
      const line = (f, html) => (sd >= FEATURES[f] ? `<p>${html}</p>` : `<p class="locked">${t('guide.locked', { n: FEATURES[f] })}</p>`);
      b.innerHTML = `<h2>${t('guide.title')}</h2><div class="guide">
        <h3>&gt; ${t('guide.h.base')}</h3>
        <p>${t('guide.base1')}</p>
        <pre class="example"><span class="k-c">o2 o3 o4</span> -> 2x1 + 3x2 + 4x3 = 20
<span class="k-c">o2</span> <span class="k-a">^3</span> <span class="k-c">o4</span> -> 2 + 3 + 4       = 9</pre>
        <p>${t('guide.base2')}</p>
        <h3>&gt; ${t('guide.h.gaze')}</h3>${line('gaze', t('guide.gaze'))}
        <h3>&gt; ${t('guide.h.shop')}</h3>${line('shop', t('guide.shop'))}
        <h3>&gt; ${t('guide.h.intent')}</h3>${line('intent', t('guide.intent'))}
        <h3>&gt; ${t('guide.h.discard')}</h3><p>${t('guide.discard')}</p>
        <h3>&gt; ${t('guide.h.noia')}</h3>${line('noia', t('guide.noia'))}
        <h3>&gt; ${t('guide.h.lenses')}</h3>${line('lenses', t('guide.lenses'))}
        <h3>&gt; ${t('guide.h.rage')}</h3>${line('rabbia', t('guide.rage'))}
        <h3>&gt; ${t('guide.h.fx')}</h3>${line('shop', Object.values(EFFECTS).map((e) => `<b>${e.name}</b>: ${e.desc}`).join('<br>'))}
        <h3>&gt; ${t('guide.h.special')}</h3>${line('special', t('guide.special'))}
        <h3>&gt; ${t('guide.h.curse')}</h3>${line('curse', t('guide.curse'))}
        <h3>&gt; ${t('guide.h.boss')}</h3>${line('boss', t('guide.boss'))}
        <h3>&gt; ${t('guide.h.eyes')}</h3><p>${t('guide.eyes')}</p>
        <h3>&gt; ${t('guide.h.levels')}</h3><p>${t('guide.levels')}</p>
        <h3>&gt; ${t('guide.h.save')}</h3><p>${t('guide.save')}</p>
        <h3>&gt; ${t('guide.h.endless')}</h3><p>${t('guide.endless')}</p>
        <p class="muted">${t('guide.keys')}</p>
      </div><div class="btn-row">${btn('back', t('common.close'), true)}</div>`;
    }
  }

  /* ---- Guida iniziale passo passo ---- */
  const tut = {
    active: false,
    step: 0,
    steps: [
      { text: 'Questo occhio ti giudica. Devi farlo <b>crollare</b>: riempi questa barra prima che finiscano i <b>4 battiti</b>.', target: '#progress', button: true, say: 'first' },
      { text: 'Scegli una carta: <b>clicca quella evidenziata</b>. Va nella fila, ma <b>non colpisce ancora</b>.', target: '#hand', wait: 'card', cards: (g) => g.hand.filter((c) => c.color === 'c' && c.value === 1).map((c) => c.uid) },
      { text: 'Ora un\'altra carta <b>dello stesso colore</b> (o): la catena sale e il moltiplicatore diventa <b>x2</b>.', target: '#hand', wait: 'card', cards: (g) => g.hand.filter((c) => c.color === 'c').map((c) => c.uid) },
      { text: 'Il numero sopra ogni carta e\' quanto aggiunge <b>se la metti adesso</b>. Continua la catena ciano!', target: '#hand', wait: 'card', cards: (g) => g.hand.filter((c) => c.color === 'c').map((c) => c.uid) },
      { text: 'Vedi il <b>colpo pronto</b> e la parte <b>=====</b> nella barra? Se cambi idea, <b>clicca una carta della fila</b> per riprenderla. Quando sei pronto premi <b>Chiudi lo sguardo</b>: solo allora l\'occhio prende il colpo.', target: '#btn-end', wait: 'beat', unstage: true },
      { text: 'Colpo arrivato. Ogni battito: scegli, sistema la fila, poi colpisci. Ogni seduta aggiunge <b>una regola nuova</b>: te la spiego quando arriva.', target: '#battiti', button: true }
    ],
    start() { this.active = true; this.step = 0; },
    cur() { return this.steps[this.step]; },
    allowed() {
      const s = this.cur();
      if (!s) return null;
      if (s.button) return [];
      return s.cards ? s.cards(G) : null;
    },
    advance() {
      this.step++;
      if (this.step >= this.steps.length) {
        this.active = false;
        store.set('tutDone', true);
      } else if (this.cur().say) say(this.cur().say, null, true);
      update();
    },
    on(evt) {
      if (!this.active) return;
      const s = this.cur();
      if (s && s.wait === evt) this.advance();
    }
  };

  function renderTut() {
    document.querySelectorAll('.tut-hl').forEach((n) => n.classList.remove('tut-hl'));
    if (!tut.active || modal || !G || G.mode !== 'play') { el.tut.classList.add('hidden'); return; }
    const s = tut.cur();
    const target = document.querySelector(s.target);
    el.tutText.innerHTML = t('tut.' + tut.step, null, s.text);
    el.tutNext.classList.toggle('hidden', !s.button);
    el.tut.classList.remove('hidden');
    frameify(el.tut.parentNode);
    if (!target) return;
    if (s.target !== '#hand') target.classList.add('tut-hl');
    const r = target.getBoundingClientRect();
    const tw = el.tut.offsetWidth;
    const th = el.tut.offsetHeight;
    const below = r.top + r.height / 2 < window.innerHeight / 2;
    const x = clamp(r.left + r.width / 2 - tw / 2, 8, window.innerWidth - tw - 8);
    let y = below ? r.bottom + 18 : r.top - th - 18;
    if (s.target === '#eye-stage') y = r.top + r.height * 0.66;
    el.tut.style.left = `${x}px`;
    el.tut.style.top = `${clamp(y, 6, window.innerHeight - th - 6)}px`;
    el.tutArrow.textContent = below ? '^' : 'v';
    el.tutArrow.className = below ? 'up' : 'down';
    el.tutArrow.style.left = `${clamp(r.left + r.width / 2 - x, 14, tw - 14)}px`;
  }

  let paintSfx = null;
  /* ---- Cambio lingua: tabelle del gioco e testi fissi della pagina ---- */
  const IT_DATA = (() => {
    const keep = (tbl, fields) => {
      const o = {};
      for (const k of Object.keys(tbl)) {
        o[k] = {};
        for (const f of fields) if (tbl[k][f] !== undefined) o[k][f] = tbl[k][f];
      }
      return o;
    };
    return {
      COL: keep(COL, ['name']), NEWS: keep(NEWS, ['title', 'text']), INTENTS: keep(INTENTS, ['say', 'desc']), EVENTS: keep(EVENTS, ['title', 'say', 'desc']), BOSSES: keep(BOSSES, ['name', 'desc']), EYES: keep(EYES, ['name', 'desc']),
      LENSES: keep(LENSES, ['name', 'desc']), SPECIALS: keep(SPECIALS, ['name', 'note', 'foot']),
      EFFECTS: keep(EFFECTS, ['label', 'name', 'desc']), EXPR: keep(EXPR, ['label']),
      GIFTS: Object.fromEntries(GIFTS.map((g) => [g.id, { name: g.name, desc: g.desc }])),
      SHORT: Object.assign({}, SHORT), LINES: Object.assign({}, LINES), EXAMPLES: Object.assign({}, EXAMPLES)
    };
  })();
  function applyLangData() {
    const en = LANG === 'en' && I18N.en && I18N.en.data ? I18N.en.data : {};
    const tables = { COL, NEWS, BOSSES, EYES, LENSES, SPECIALS, EFFECTS, EXPR, INTENTS, EVENTS };
    for (const [name, tbl] of Object.entries(tables)) {
      const from = en[name] || IT_DATA[name];
      for (const k of Object.keys(from)) if (tbl[k]) Object.assign(tbl[k], from[k]);
    }
    const gifts = en.GIFTS || IT_DATA.GIFTS;
    GIFTS.forEach((g) => { if (gifts[g.id]) Object.assign(g, gifts[g.id]); });
    Object.assign(SHORT, en.SHORT || IT_DATA.SHORT);
    Object.assign(EXAMPLES, en.EXAMPLES || IT_DATA.EXAMPLES);
    const lines = en.LINES || IT_DATA.LINES;
    for (const k of Object.keys(lines)) LINES[k] = lines[k];
    document.documentElement.lang = LANG;
    document.querySelectorAll('[data-i18n]').forEach((n) => { n.innerHTML = t(n.dataset.i18n); });
  }
  function setLang(l) {
    LANG = l;
    store.set('lang', l);
    applyLangData();
    if (typeof paintSfx === 'function') paintSfx();
    lastExpr = '';
    update();
  }

  /* ---- Effetti delle regole sull'interfaccia ---- */
  const pending = [];
  R.fxHandler = (kind, ...args) => pending.push([kind, args]);

  function floatText(text, cls, x = 50, y = 45) {
    const f = document.createElement('div');
    f.className = 'float ' + (cls || '');
    f.textContent = text;
    f.style.left = `${x + (Math.random() * 10 - 5)}%`;
    f.style.top = `${y + (Math.random() * 8 - 4)}%`;
    el.floatEye.appendChild(f);
    setTimeout(() => f.remove(), 1250);
  }
  // Striscione ASCII per i momenti speciali: si decifra come il logo e poi svanisce
  let lastBanner = { prio: 0, at: -9 };
  function banner(title, sub, cls, prio = 1) {
    // un momento meno importante non copre quello appena mostrato
    if (prio < lastBanner.prio && simTime - lastBanner.at < 2) return;
    lastBanner = { prio, at: simTime };
    const head = `*** ${title} ***`;
    const w = Math.max(head.length, (sub || '').length) + 6;
    const pad = (txt) => { const l = Math.floor((w - txt.length) / 2); return ' '.repeat(l) + txt + ' '.repeat(w - txt.length - l); };
    const lines = ['+' + '='.repeat(w) + '+', '|' + pad(head) + '|'];
    if (sub) lines.push('|' + pad(sub) + '|');
    lines.push('+' + '='.repeat(w) + '+');
    const full = lines.join('\n');
    document.querySelectorAll('.banner').forEach((n) => n.remove());
    const node = document.createElement('pre');
    node.className = 'banner ' + (cls || '');
    document.body.appendChild(node);
    const NOISE = '#@%&*+=-:<>/';
    const t0 = performance.now();
    const step = () => {
      const p = (performance.now() - t0) / 450;
      node.textContent = Array.from(full, (ch, i) => {
        if (ch === '\n' || ch === ' ' || '+=|'.includes(ch)) return ch;
        return p >= (i % (w + 3)) / (w + 3) ? ch : NOISE[Math.floor(Math.random() * NOISE.length)];
      }).join('');
      if (p < 1 && node.isConnected) requestAnimationFrame(step);
      else node.textContent = full;
    };
    requestAnimationFrame(step);
    setTimeout(() => node.classList.add('out'), 2000);
    setTimeout(() => node.remove(), 2700);
  }

  // Sconfitta: l'interfaccia svanisce, la camera si avvicina all'occhio che ti fissa
  function startDefeat() {
    defeat = true;
    reaction = null;
    if (eye) eye.noBlink = true;
    document.body.classList.add('defeat');
    layoutEye(true);
    // Alla fine dello sguardo un solo battito lento, poi la schermata di fine
    setTimeout(() => { if (defeat && eye) { eye.noBlink = false; eye.triggerBlink(false, false, 0.9); } }, 4100);
  }
  // Sguardo fatale: come la sconfitta sparisce l'interfaccia, ma qui la camera
  // si getta sull'occhio, lo schermo si ferma in un lampo e l'occhio si spezza e crolla
  function startFatal() {
    fatal = simTime;
    reaction = null;
    document.body.classList.add('fatal');
    layoutEye(true);
    sfx.hit(1);
    glitch(1);
    setTimeout(() => { if (eye) { eye.addBurst(1); eye.triggerBlink(false, true); } sfx.hit(1); }, 380);
    setTimeout(() => { if (eye) { eye.addBurst(1); eye.triggerTear(); eye.triggerTear(); } }, 700);
    setTimeout(() => { if (eye) { eye.triggerTear(); eye.triggerTear(); } sfx.win(); }, 1300);
    setTimeout(() => sfx.record(), 1500);
  }
  function endFatal() {
    if (!fatal) return;
    fatal = 0;
    document.body.classList.remove('fatal');
    layoutEye(true);
  }

  function endDefeat() {
    if (!defeat) return;
    defeat = false;
    if (eye) eye.noBlink = false;
    document.body.classList.remove('defeat');
    layoutEye(true);
  }

  // Zoom improvviso sull'occhio: l'espressione di dolore si vede da vicino
  function punch() {
    el.eyeOut.classList.remove('punch');
    void el.eyeOut.offsetWidth;
    el.eyeOut.classList.add('punch');
  }
  // Numero dei danni disegnato con le cifre ASCII grandi (le stesse delle carte)
  function bigNumber(n, share) {
    const PLUS = ['   ', ' # ', '###', ' # ', '   '];
    const st = cardStyle();
    const plus = PLUS.map((r) => r.replace(/#/g, st.fill === 'val' ? '+' : st.fill));
    const glyphs = [plus].concat(String(n).split('').map((d) => digitRows(+d, st)));
    const lines = [0, 1, 2, 3, 4].map((r) => glyphs.map((g) => g[r]).join(' '));
    const f = document.createElement('pre');
    const lvl = share >= 0.16 ? 'k-r' : share >= 0.08 ? 'k-o' : share >= 0.04 ? 'k-a' : 'k-c';
    f.className = `big-dmg ${lvl}${share >= 0.16 ? ' crit' : ''}`;
    f.textContent = lines.join('\n');
    el.floatEye.appendChild(f);
    setTimeout(() => f.remove(), 1500);
  }
  function hurt() {
    document.body.classList.remove('hurt');
    void document.body.offsetWidth;
    document.body.classList.add('hurt');
  }
  function flashBar() {
    el.bar.classList.remove('hitflash');
    void el.bar.offsetWidth;
    el.bar.classList.add('hitflash');
  }
  function shake() {
    el.stage.classList.remove('shake');
    void el.stage.offsetWidth;
    el.stage.classList.add('shake');
  }

  let lastRowMax = 5;
  let lastTier = 0;
  function flushFx() {
    while (pending.length) {
      const [kind, args] = pending.shift();
      if (kind === 'hit') {
        const [hit] = args;
        const share = hit.total / G.target;
        bigNumber(hit.total, share);
        if (hit.total >= 200) achieve('colpo200');
        if (share >= 0.33) glitch(share);
        if (eye) eye.addBurst(share * 3);
        flashBar();
        if (share >= 0.16) hurt();
        const r = { mult: Math.max(1, ...R.chains(G.row).map((c) => c.chain)) };
        sfx.hit(share);
        if (share < 0.05 && r.mult <= 1) {
          react('ride', 1.3);
          setTimeout(() => sfx.laugh(), 250);
          say('weak');
        } else if (share >= 0.16) {
          react('furia', 1.1);
          shake();
          punch();
          say('strong', null, true);
          if (eye) eye.triggerBlink(false, true);
          if (eye && R.progress(G) > 0.6) eye.triggerTear();
        } else if (share >= 0.08 || r.mult >= 3) {
          react('arrabbiato', 0.9);
          say('mid');
          if (eye) eye.triggerBlink(false, false);
        }
      } else if (kind === 'oneshot') {
        achieve('oneshot');
        lastBanner = { prio: 9, at: simTime }; // niente altri striscioni sopra la sequenza
        startFatal();
      } else if (kind === 'devastating') {
        banner(t('ban.devast'), '', 'hot', 3);
        if (eye) setTimeout(() => eye.addBurst(0.9), 150);
      } else if (kind === 'perfect') {
        achieve('catena5');
        setTimeout(() => { banner(t('ban.perfect'), '', 'gold', 2); sfx.coin(); }, 350);
      } else if (kind === 'empty') {
        achieve('silenzio');
        react('sbadiglio', 2.6);
        floatText('. . .', 'k-x', 50, 40);
        setTimeout(() => say('empty', null, true), 200);
      } else if (kind === 'event') {
        const ev = EVENTS[args[0].id];
        banner(ev.title, eventDesc(G), 'event');
        sfx.coin();
        setTimeout(() => sayText(ev.say), 300);
      } else if (kind === 'heal') {
        floatText(`~ -${args[0]}`, 'k-c', 50, 30);
        react('piange', 1.2);
        setTimeout(() => say('heal', null, true), 300);
      } else if (kind === 'noia') {
        sfx.noia();
        floatText(`zzz -${args[0]}`, 'k-a', 50, 30);
        react('ride', 1.8);
        say('noia', null, true);
      } else if (kind === 'crollo') {
        track('seduta');
        onWinAch();
        if (eye) { eye.triggerTear(); eye.triggerTear(); eye.triggerBlink(true, true); }
        shake();
        punch();
        reaction = null;
        sfx.win();
        say('win', null, true);
      } else if (kind === 'lost') {
        startDefeat();
        say('lost', null, true);
        track('fine');
        const prevRec = store.get('record', 0);
        G.newRecord = G.seduta > prevRec;
        G.newGifts = GIFTS.filter((g) => g.need > prevRec && g.need <= G.seduta);
        if (G.newRecord) store.set('record', G.seduta);
        sfx.lost();
        if (G.newRecord) sfx.record();
      } else if (kind === 'newBeat') {
        sfx.newBeat();
        if (eye) eye.triggerBlink(false, false);
        if (G.battiti === 1) {
          // ultimo battito: avvisa (e minaccia)
          lastBeatAlert();
          setTimeout(() => say('lastbeat', null, true), 350);
        } else if (G.event) { /* parla l'evento */ } else if (G.intent && G.intent.id !== 'calma') sayText(intentText(G, 'say'));
        else if (Math.random() < 0.7) say('beat');
      } else if (kind === 'battito') {
        if (eye) eye.triggerBlink(true, false);
      }
    }
    // Commenti sui cambi di stato
    if (G && G.mode === 'play') {
      const t = tier();
      if (t > lastTier) say('tier', null, true);
      lastTier = t;
      const rm = R.rowMax(G);
      if (rm < lastRowMax) say('rabbia', null, true);
      lastRowMax = rm;
    }
  }

  // La partita si salva da sola a ogni aggiornamento; finita (o persa) si cancella
  let saveTimer = 0;
  function saveRun() {
    if (DIRECTOR || !G || saveTimer) return;
    saveTimer = setTimeout(() => { saveTimer = 0; saveRunNow(); }, 500);
  }
  function saveRunNow() {
    if (DIRECTOR || !G) return;
    if (G.mode === 'lost') { if (store.get('run', null)) store.set('run', null); return; }
    if (tut.active) return;
    store.set('run', G);
  }
  function savedRun() {
    const r = store.get('run', null);
    return r && Array.isArray(r.deck) && r.seduta >= 1 && r.mode !== 'lost' ? r : null;
  }
  function continueRun() {
    const r = savedRun();
    if (!r) return;
    endDefeat();
    endFatal();
    discardMode = false;
    marked = [];
    busy = false;
    reaction = null;
    modal = null;
    // le carte in mano, in fila e nei mazzetti tornano a essere le stesse del mazzo
    const byUid = new Map(r.deck.map((c) => [c.uid, c]));
    for (const k of ['hand', 'row', 'drawPile', 'discard']) r[k] = (r[k] || []).map((c) => byUid.get(c.uid) || c);
    let top = 0;
    for (const k of ['deck', 'hand', 'row', 'drawPile', 'discard']) for (const c of r[k]) top = Math.max(top, c.uid || 0);
    for (const it of r.shop || []) if (it.card) top = Math.max(top, it.card.uid || 0);
    uid = top + 1;
    G = r;
    tut.active = false;
    applyLook();
    if (G.mode === 'play') onSedutaStart();
    update();
  }

  function update() {
    applyEyeTheme();
    render();
    layoutEye();
    flushFx();
    renderTut();
    checkAch();
    saveRun();
  }

  /* ---- Obiettivi: restano salvati; alcuni sbloccano lenti nuove ---- */
  const ACH = [
    { id: 'catena5', lens: 'contatto' }, { id: 'oneshot', lens: 'caleidoscopio' }, { id: 'boss1', lens: 'appannata' },
    { id: 'nodiscard', lens: 'ciglia' }, { id: 'ricco', lens: 'lacrimale' }, { id: 'colpo200', lens: 'incisa' },
    { id: 'mono' }, { id: 'nolens' }, { id: 'silenzio' }, { id: 'seduta12' }, { id: 'seduta20' },
    { id: 'tuttiboss' }, { id: 'frasi50' }, { id: 'liv3' }, { id: 'liv8' }, { id: 'tuttiocchi' }, { id: 'patto' }
  ];
  const achDone = new Set(store.get('ach', []));
  // Occhi sbloccati: indice in EYE_ORDER dell'ultimo disponibile
  function eyeMax() { return clamp(store.get('eyeMax', 0), 0, EYE_ORDER.length - 1); }
  function selectedEye() { const i = clamp(store.get('eyeSel', 0), 0, eyeMax()); return EYE_ORDER[i]; }
  function unlockedLenses() { return ACH.filter((a) => a.lens && achDone.has(a.id)).map((a) => a.lens); }
  function toast(title, sub) {
    const d = document.createElement('div');
    d.className = 'toast';
    d.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
    const prev = document.querySelectorAll('.toast').length;
    d.style.top = (70 + prev * 64) + 'px';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 4200);
  }
  function achieve(id) {
    if (DIRECTOR || achDone.has(id) || !ACH.some((a) => a.id === id)) return;
    achDone.add(id);
    store.set('ach', [...achDone]);
    const a = ACH.find((x) => x.id === id);
    const reward = a.lens && LENSES[a.lens] ? t('ach.reward', { l: LENSES[a.lens].name }) : t('ach.d.' + id);
    setTimeout(() => { toast(t('ach.got', { n: t('ach.n.' + id) }), reward); sfx.record(); }, 600);
  }
  // Controlli che dipendono dallo stato (chiamati a ogni aggiornamento)
  function checkAch() {
    if (!G) return;
    if (G.lacrime >= 30) achieve('ricco');
    if (G.seduta >= 12) achieve('seduta12');
    if (G.seduta >= 20) achieve('seduta20');
    if (heard.size >= 50) achieve('frasi50');
  }
  // Seduta vinta: obiettivi, occhi speciali battuti, livello successivo
  function onWinAch() {
    if (DIRECTOR) return;
    if (G.seduta >= 3 && G.playedColors.length === 1) achieve('mono');
    if (G.seduta >= 5 && !G.usedDiscard) achieve('nodiscard');
    if (G.seduta >= 8 && !G.lenses.length) achieve('nolens');
    if (G.lenses.filter((l) => LENSES[l] && LENSES[l].curse).length >= 2) achieve('patto');
    if (!G.boss) return;
    achieve('boss1');
    const beaten = new Set(store.get('bossBeaten', []));
    beaten.add(G.boss);
    store.set('bossBeaten', [...beaten]);
    if (Object.keys(BOSSES).every((k) => beaten.has(k))) achieve('tuttiboss');
    if (G.level >= 8) achieve('liv8');
    const ei = EYE_ORDER.indexOf(G.eye);
    if (ei === eyeMax() && ei < EYE_ORDER.length - 1) {
      store.set('eyeMax', ei + 1);
      G.newEye = EYE_ORDER[ei + 1];
      if (ei + 1 === EYE_ORDER.length - 1) achieve('tuttiocchi');
      setTimeout(() => { toast(t('eyes.unlocked', { n: EYES[G.newEye].name }), EYES[G.newEye].desc); sfx.coin(); }, 2600);
    }
    const maxL = store.get('maxLevel', 1);
    if (G.level === maxL && maxL < MAX_LEVEL) {
      store.set('maxLevel', maxL + 1);
      G.newLevel = maxL + 1;
      if (maxL + 1 >= 4) achieve('liv3');
      setTimeout(() => { toast(t('lvl.unlocked', { n: maxL + 1 }), t('lvl.' + (maxL + 1))); sfx.coin(); }, 1400);
    }
  }

  /* ---- Azioni ---- */
  // Le novità dell'Ottico si spiegano quando entri nel negozio, le altre a inizio seduta
  const SHOP_FEATURES = ['shop', 'lenses', 'special', 'curse'];
  function maybeNews() {
    if (!G || DIRECTOR || store.get('noHelp', false)) return;
    const seen = store.get('seen', []);
    const inShop = G.mode === 'shop';
    const at = inShop ? G.seduta + 1 : G.seduta;
    for (const [f, n] of Object.entries(FEATURES)) {
      if (n === at && SHOP_FEATURES.includes(f) === inShop && !seen.includes(f)) {
        modal = { kind: 'news', feature: f };
        return;
      }
    }
    if (!inShop && G.boss) modal = { kind: 'news', feature: 'boss' };
  }

  // L'occhio sfidato colora l'interfaccia: cornici, titoli, pulsanti, passaggi tra le sedute
  // Occhio scelto nella schermata prima della partita (anche se ancora bloccato: se ne vede il colore)
  function setupEye() { return !G && modal && modal.kind === 'setup' ? EYE_ORDER[modal.ei] : null; }
  function applyEyeTheme() {
    const e = G ? G.eye : setupEye() || (eyeMax() > 0 ? selectedEye() : 'occhio');
    // l'intensita' scalda i colori: dal ciano del livello 1 al rosso del livello 8
    const heat = G ? String(G.level || 1) : setupEye() ? String(modal.lv) : '';
    if ((document.body.dataset.heat || '') !== heat) {
      if (heat) document.body.dataset.heat = heat; else delete document.body.dataset.heat;
    }
    const v = e && e !== 'occhio' && !cinema ? e : '';
    if (document.body.dataset.eyetheme !== v) {
      if (v) document.body.dataset.eyetheme = v; else delete document.body.dataset.eyetheme;
      themeCalm = v ? getComputedStyle(document.body).getPropertyValue('--ui-dim').trim() : '';
    }
  }
  let themeCalm = '';

  function applyLook() {
    if (dirLook) {
      eyeConfig.eyeMorph = dirLook.morph || 'human';
      document.documentElement.setAttribute('data-iris', dirLook.iris || 'cyan');
      return;
    }
    const b = G && G.boss ? BOSSES[G.boss] : null;
    eyeConfig.eyeMorph = b ? b.morph : eyeSet.morph;
    const se = setupEye();
    const pe = G && EYES[G.eye] && EYES[G.eye].iris && !cinema ? EYES[G.eye].iris : se && EYES[se].iris ? EYES[se].iris : null;
    document.documentElement.setAttribute('data-iris', b ? b.iris : pe || eyeSet.iris);
    document.documentElement.setAttribute('data-theme', eyeSet.theme);
    document.body.classList.toggle('crt', !!eyeSet.crt);
    document.body.classList.toggle('calm-fx', !!eyeSet.calm);
  }

  function skipRewardText(r) {
    if (!r) return '';
    if (r.kind === 'lacrime') return t('skip.r.lacrime', { n: r.n });
    if (r.kind === 'card') return t('skip.r.card', { c: `${COL[r.card.color].name} ${r.card.value} ${EFFECTS[r.card.fx].name}` });
    if (r.kind === 'lens') return t('skip.r.lens', { l: LENSES[r.lens].name });
    return t('skip.r.discard');
  }
  function onSedutaStart() {
    sessionVeil();
    // seduta saltabile: dopo il passaggio si sceglie se giocarla o saltarla
    if (!DIRECTOR && !tut.active && G.skipRewards && !G.skipOffered && R.canSkip(G)) {
      G.skipOffered = true;
      busy = true;
      const run = G;
      const n = G.seduta;
      setTimeout(() => {
        busy = false;
        if (G !== run || G.seduta !== n || G.mode !== 'play') return;
        modal = { kind: 'blind' };
        update();
      }, 1900);
    }
    chat.last = simTime; // le chiacchiere ripartono dall'inizio della seduta
    lastRowMax = 5;
    lastTier = 0;
    if (G.boss) say('boss', G.boss, true);
    else if (G.eye !== 'occhio' && (G.seduta === 1 || Math.random() < 0.5)) say('eye_' + G.eye, null, true);
    else say('start', null, true);
    // l'intenzione del primo battito arriva dopo il saluto
    if (G.intent && G.intent.id !== 'calma') {
      const run = G;
      setTimeout(() => { if (G === run && G.mode === 'play') sayText(intentText(G, 'say')); }, 2600);
    }
  }

  /* ---- Schermata di scelta prima della partita ---- */
  // "Gioca": la prima volta parte la guida, poi si sceglie intensita' e occhio
  function playPressed() {
    if (!store.get('tutDone', false) && !store.get('noHelp', false)) return startGame(true);
    modal = {
      kind: 'setup',
      lv: clamp(store.get('level', 1), 1, store.get('maxLevel', 1)),
      ei: clamp(store.get('eyeSel', 0), 0, eyeMax())
    };
    say('su_open', null, true);
    applyLook();
    update();
  }
  function setupMove(key, dir) {
    if (!modal || modal.kind !== 'setup') return;
    const max = key === 'lv' ? MAX_LEVEL : EYE_ORDER.length - 1;
    const min = key === 'lv' ? 1 : 0;
    const next = clamp(modal[key] + dir, min, max);
    if (next === modal[key]) return;
    modal[key] = next;
    // l'occhio risponde con una frase e una faccia
    let line;
    let face;
    if (key === 'lv') {
      if (next > store.get('maxLevel', 1)) { line = 'su_lock'; face = 'ride'; }
      else if (next === MAX_LEVEL) { line = 'su_max'; face = 'furia'; }
      else if (next === 1) { line = 'su_min'; face = 'sbadiglio'; }
      else if (dir > 0) { line = 'su_up'; face = next >= 5 ? 'arrabbiato' : 'allegro'; }
      else { line = 'su_down'; face = 'sbadiglio'; }
    } else {
      const id = EYE_ORDER[next];
      const FACE = { occhio: 'fissa', bambino: 'allegro', stanco: 'sbadiglio', geloso: 'nervoso', antico: 'fissa', specchio: 'ride' };
      line = next > eyeMax() ? 'su_eyelock' : 'su_eye_' + id;
      face = next > eyeMax() ? 'nervoso' : FACE[id];
      // cambia occhio: battito di palpebre mentre l'iride cambia colore
      if (eye) eye.triggerBlink(false, false);
      sfx.blink();
    }
    say(line, null, true);
    react(face, 2.4);
    applyLook();
    update();
  }
  function setupPlay() {
    if (!modal || modal.kind !== 'setup') return;
    if (modal.lv > store.get('maxLevel', 1) || modal.ei > eyeMax()) { say(modal.lv > store.get('maxLevel', 1) ? 'su_lock' : 'su_eyelock', null, true); return; }
    store.set('level', modal.lv);
    store.set('eyeSel', modal.ei);
    startGame(false);
  }
  function setupBack() {
    modal = null;
    speech.text = '';
    applyLook();
    update();
  }

  function startGame(withTut) {
    boardAutoSave();
    endDefeat();
    endFatal();
    discardMode = false;
    marked = [];
    busy = false;
    const lvl = withTut ? 1 : clamp(store.get('level', 1), 1, store.get('maxLevel', 1));
    G = R.newRun(lvl, unlockedLenses(), withTut ? 'occhio' : selectedEye());
    track('inizio');
    modal = null;
    reaction = null;
    if (withTut) {
      // Prima mano preparata per la guida
      const want = [['c', 1], ['c', 2], ['a', 3], ['c', 4], ['v', 2]];
      const all = G.drawPile.concat(G.hand);
      const hand = want.map(([c, v]) => all.find((k) => k.color === c && k.value === v));
      G.hand = hand;
      G.drawPile = shuffle(all.filter((k) => !hand.includes(k)));
      tut.start();
    } else {
      tut.active = false;
    }
    applyLook();
    onSedutaStart();
    // Il dono si sceglie quando le palpebre si sono riaperte, dopo l'animazione della prima seduta
    if (!DIRECTOR && !withTut && GIFTS.some((g) => g.need <= store.get('record', 0))) {
      busy = true;
      const run = G;
      setTimeout(() => {
        if (G !== run) return;
        busy = false;
        modal = { kind: 'gift' };
        update();
      }, 1900);
    }
    update();
  }

  function holdFor(ms) {
    holdModal = true;
    busy = true;
    setTimeout(() => { holdModal = false; busy = false; update(); }, ms);
  }

  // Scarto: si segnano fino a 3 carte in mano, poi si conferma
  let discardMode = false;
  let marked = [];
  function renderDiscard() {
    const box = $('discard-box');
    if (!box) return;
    const playing = G && G.mode === 'play';
    if (!playing) { box.innerHTML = ''; return; }
    const can = G.discards > 0 && !busy && !tut.active;
    box.innerHTML = discardMode
      ? `${btn('discard-ok', t('dis.confirm', { n: marked.length }), true, !marked.length)}${btn('discard-cancel', t('dis.cancel'))}`
      : btn('discard', t('dis.button', { n: G.discards }), false, !can);
  }
  function toggleMark(i) {
    const c = G.hand[i];
    if (!c) return;
    if (marked.includes(c.uid)) marked = marked.filter((u) => u !== c.uid);
    else if (marked.length < 3) marked.push(c.uid);
    sfx.hover(c.value);
    update();
  }
  function confirmDiscard() {
    if (R.discardCards(G, marked)) sfx.shuffle();
    discardMode = false;
    marked = [];
    update();
  }

  function play(i) {
    if (discardMode && G && G.mode === 'play' && !busy && !modal) return toggleMark(i);
    if (!G || busy || modal || !R.canPlay(G, i)) return;
    const allowed = tut.active ? tut.allowed() : null;
    if (allowed && !allowed.includes(G.hand[i].uid)) return;
    const res = R.playCard(G, i);
    if (res && res.kind === 'stage') {
      sfx.place(res.mult);
      chatter('place', 0.22);
      // L'occhio intuisce il colpo in arrivo
      const share = R.rowPoints(G).total / G.target;
      if (share >= 0.16) react('nervoso', 0.8);
    } else if (res && res.kind === 'battito') sfx.shuffle();
    update();
    if (res && res.kind === 'stage') tut.on('card');
  }

  function unstage(i) {
    if (!G || busy || modal || G.mode !== 'play') return;
    if (tut.active && !tut.cur().unstage) return;
    if (R.unstage(G, i)) { sfx.unplace(); update(); }
  }

  function closeBeat() {
    if (!G || G.mode !== 'play' || modal || busy) return;
    if (tut.active && tut.cur().wait !== 'beat') return;
    const hit = R.rowPoints(G);
    const step = 190;
    busy = true;
    renderHand();
    // Ogni carta della fila "suona" e mostra i suoi punti, in fila
    const slots = el.row.querySelectorAll('.slot.staged');
    hit.list.forEach((pts, i) => {
      setTimeout(() => {
        const sl = slots[i];
        if (sl) { sl.classList.add('fire'); floatAt(sl, `+${pts}`); trailTo(sl, `+${pts}`); }
        sfx.tick(i, pts);
      }, i * step);
    });
    setTimeout(() => {
      busy = false;
      R.endBattito(G);
      if (G.mode !== 'play') holdFor(G.mode === 'lost' ? 5000 : G.oneShot ? 4300 : 1700);
      update();
      tut.on('beat');
    }, hit.list.length * step + 120);
  }

  // Un numero vola dalla carta alla barra dell'occhio lasciando una scia di caratteri
  function trailTo(node, text) {
    const bar = $('s-bar');
    if (!bar || !node.animate) return;
    const a = node.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    const x0 = a.left + a.width / 2;
    const y0 = a.top + a.height / 3;
    const x1 = b.left + b.width * clamp(R.progress(G), 0.05, 0.95);
    const y1 = b.top + b.height / 2;
    const side = x0 < innerWidth / 2 ? -1 : 1;
    const mx = (x0 + x1) / 2 + side * 140;
    const my = (y0 + y1) / 2;
    const at = (p) => [
      (1 - p) * (1 - p) * x0 + 2 * (1 - p) * p * mx + p * p * x1,
      (1 - p) * (1 - p) * y0 + 2 * (1 - p) * p * my + p * p * y1
    ];
    const color = getComputedStyle(node).color;
    const dur = 620;
    const f = document.createElement('div');
    f.className = 'trail-num';
    f.textContent = text;
    f.style.color = color;
    document.body.appendChild(f);
    const frames = [];
    for (let k = 0; k <= 10; k++) {
      const [x, y] = at((k / 10) * (k / 10));
      frames.push({ transform: `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${1.25 - k * 0.06})`, opacity: k === 10 ? 0.3 : 1 });
    }
    f.animate(frames, { duration: dur, easing: 'linear', fill: 'forwards' });
    setTimeout(() => f.remove(), dur + 30);
    const TR = '*+:\u00b7.';
    for (let k = 1; k < 14; k++) {
      setTimeout(() => {
        const p = (k / 14) * (k / 14);
        const [x, y] = at(p);
        const d = document.createElement('div');
        d.className = 'trail-dot';
        d.textContent = TR[Math.min(TR.length - 1, Math.floor(Math.random() * 3) + Math.floor(k / 5))];
        d.style.color = color;
        d.style.left = x + 'px';
        d.style.top = y + 'px';
        document.body.appendChild(d);
        setTimeout(() => d.remove(), 520);
      }, (k / 14) * dur);
    }
  }

  // Colpo enorme: per un attimo lo schermo "si rompe"
  function glitch(power) {
    if (eyeSet.calm) return; // effetti ridotti: niente schermo che si rompe
    document.body.classList.remove('glitch');
    void document.body.offsetWidth;
    document.body.style.setProperty('--gl', String(clamp(power, 0.4, 1)));
    document.body.classList.add('glitch');
    setTimeout(() => document.body.classList.remove('glitch'), 520);
  }

  // Tra una seduta e l'altra l'occhio si chiude: buio, numero della seduta, si riapre
  function sessionVeil() {
    if (!G) return;
    const v = document.createElement('div');
    v.className = 'veil';
    const digits = String(G.seduta).split('').map((d) => digitRows(+d));
    const big = digits[0].map((_, r) => digits.map((g) => g[r]).join('  ')).join('\n');
    const boss = G.boss ? BOSSES[G.boss].name : '';
    const tr = R.tier(G.seduta);
    v.innerHTML = `<div class="lid top"></div><div class="lid bot"></div>
      <div class="veil-in"><div class="veil-sub">${esc(t('veil.seduta'))}</div><pre class="veil-num">${esc(big)}</pre>
      ${boss ? `<div class="veil-boss">${esc(boss)}</div>` : `<div class="veil-tier tier-${tr}">${esc(t('tier.' + tr))}</div>`}</div>`;
    document.body.appendChild(v);
    setTimeout(() => v.remove(), 2400);
  }

  function floatAt(node, text) {
    const r = node.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'float float-fixed';
    f.textContent = text;
    f.style.left = `${r.left + r.width / 2}px`;
    f.style.top = `${r.top - 6}px`;
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 1250);
  }

  function nextPhase(fn) {
    endFatal();
    fn();
    applyLook();
    maybeNews();
    if (G.mode === 'play') onSedutaStart();
    else if (G.mode === 'shop') say('shop', null, true);
    update();
  }

  /* ---- Trascinamento: riordina la mano e la fila, o sposta una carta dall'una all'altra ---- */
  const drag = { src: null, from: -1, node: null, x0: 0, y0: 0, on: false, ghost: null, mark: null, dx: 0, dy: 0 };
  let dragSuppress = false;
  function dropTarget(x, y) {
    const zones = [['row', el.row, '.slot.staged'], ['hand', el.hand, '[data-hand]']];
    for (const [zone, box, sel] of zones) {
      const r = box.getBoundingClientRect();
      if (x < r.left - 40 || x > r.right + 40 || y < r.top - 30 || y > r.bottom + 30) continue;
      const items = [...box.querySelectorAll(sel)];
      let idx = items.length;
      for (let i = 0; i < items.length; i++) {
        const ir = items[i].getBoundingClientRect();
        if (x < ir.left + ir.width / 2) { idx = i; break; }
      }
      return { zone, idx, items, box };
    }
    return null;
  }
  // Si puo' lasciare la carta li'? (la fila ha un massimo, il battito non ci va)
  function dropOk(tg) {
    if (!tg) return false;
    if (tg.zone === drag.src) return true;
    if (tg.zone === 'row') return R.canPlay(G, drag.from) && G.hand[drag.from].kind !== 'battito';
    return true;
  }
  function endDrag() {
    if (drag.ghost) drag.ghost.remove();
    if (drag.mark) drag.mark.remove();
    if (drag.node) drag.node.classList.remove('dragging');
    document.body.classList.remove('is-dragging');
    Object.assign(drag, { src: null, node: null, on: false, ghost: null, mark: null });
  }
  addEventListener('pointerdown', () => playerActed(), true);
  addEventListener('keydown', () => playerActed(), true);
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !G || G.mode !== 'play' || busy || modal || discardMode || cinema || tut.active) return;
    const n = e.target.closest('[data-hand],[data-row]');
    if (!n) return;
    drag.src = n.dataset.hand !== undefined ? 'hand' : 'row';
    drag.from = +(drag.src === 'hand' ? n.dataset.hand : n.dataset.row);
    drag.node = n;
    drag.x0 = e.clientX;
    drag.y0 = e.clientY;
    drag.on = false;
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag.src) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
      drag.on = true;
      hideTip();
      const r = drag.node.getBoundingClientRect();
      drag.dx = drag.x0 - r.left;
      drag.dy = drag.y0 - r.top;
      drag.ghost = drag.node.cloneNode(true);
      drag.ghost.classList.add('drag-ghost');
      drag.ghost.removeAttribute('data-hand');
      drag.ghost.removeAttribute('data-row');
      drag.ghost.style.width = r.width + 'px';
      document.body.appendChild(drag.ghost);
      drag.mark = document.createElement('div');
      drag.mark.className = 'drop-mark';
      document.body.appendChild(drag.mark);
      drag.node.classList.add('dragging');
      document.body.classList.add('is-dragging');
    }
    drag.ghost.style.left = (e.clientX - drag.dx) + 'px';
    drag.ghost.style.top = (e.clientY - drag.dy) + 'px';
    const tg = dropTarget(e.clientX, e.clientY);
    const ok = dropOk(tg);
    drag.ghost.classList.toggle('no-drop', !!tg && !ok);
    if (!ok) { drag.mark.style.display = 'none'; return; }
    const br = tg.box.getBoundingClientRect();
    let x;
    if (!tg.items.length) x = br.left + 4;
    else if (tg.idx < tg.items.length) x = tg.items[tg.idx].getBoundingClientRect().left - 5;
    else x = tg.items[tg.items.length - 1].getBoundingClientRect().right + 3;
    const ref = tg.items[0] ? tg.items[0].getBoundingClientRect() : br;
    Object.assign(drag.mark.style, { display: 'block', left: x + 'px', top: ref.top + 'px', height: ref.height + 'px' });
  });
  document.addEventListener('pointerup', (e) => {
    if (!drag.src) return;
    if (!drag.on) { endDrag(); return; }
    const tg = dropTarget(e.clientX, e.clientY);
    const ok = dropOk(tg) && G && G.mode === 'play' && !busy;
    const src = drag.src;
    const from = drag.from;
    endDrag();
    dragSuppress = true;
    setTimeout(() => { dragSuppress = false; }, 60);
    if (!ok) return;
    if (tg.zone === src) {
      const arr = src === 'hand' ? G.hand : G.row;
      let to = tg.idx;
      if (to > from) to--;
      if (to === from) return;
      arr.splice(to, 0, arr.splice(from, 1)[0]);
      chatter('drag', 0.3);
      if (src === 'row') sfx.place(R.pointsAt(G, G.row, to).mult);
      else sfx.ui();
    } else if (tg.zone === 'row') {
      const card = G.hand.splice(from, 1)[0];
      G.row.splice(tg.idx, 0, card);
      G.stats.cards++;
      sfx.place(R.pointsAt(G, G.row, tg.idx).mult);
      const share = R.rowPoints(G).total / G.target;
      if (share >= 0.16) react('nervoso', 0.8);
    } else {
      G.hand.splice(tg.idx, 0, G.row.splice(from, 1)[0]);
      G.stats.cards--;
      sfx.unplace();
    }
    update();
  });
  document.addEventListener('pointercancel', endDrag);

  document.addEventListener('click', (e) => {
    if (dragSuppress) { dragSuppress = false; return; }
    const t = e.target.closest('[data-hand],[data-act],[data-buy],[data-remove],[data-set],[data-gift],[data-row],[data-upgrade]');
    if (!t || t.disabled) return;
    if (t.dataset.act || t.dataset.set || t.dataset.gift) sfx.ui();
    if (t.dataset.gift) { R.applyGift(G, t.dataset.gift); modal = null; return update(); }
    if (t.dataset.hand !== undefined) return play(+t.dataset.hand);
    if (t.dataset.buy !== undefined) {
      const it = G.shop[+t.dataset.buy];
      if (R.buy(G, +t.dataset.buy)) {
        sfx.coin();
        if (it && (it.curse || (it.type === 'lens' && LENSES[it.lens].curse))) { setTimeout(() => say('curse', null, true), 200); sfx.heartbeat(); }
      }
      return update();
    }
    if (t.dataset.row !== undefined) return unstage(+t.dataset.row);
    if (t.dataset.set) {
      const k = t.dataset.set;
      const v = t.dataset.val;
      if (k === 'zoom') eyeSet.zoom = Math.round(clamp(eyeSet.zoom + +v, 1, 2.2) * 10) / 10;
      else if (k === 'edges' || k === 'dither' || k === 'crt' || k === 'calm') eyeSet[k] = !eyeSet[k];
      else if (k === 'reset') Object.assign(eyeSet, EYE_DEFAULTS);
      else eyeSet[k] = v;
      return saveEye();
    }
    if (t.dataset.upgrade !== undefined) { if (R.upgradeCard(G, +t.dataset.upgrade)) sfx.coin(); modal = null; return update(); }
    if (t.dataset.remove !== undefined) {
      if (R.removeCard(G, +t.dataset.remove)) modal = null;
      else sfx.noia();
      return update();
    }
    const a = t.dataset.act;
    if (a === 'start') playPressed();
    else if (a === 'start-tut') startGame(true);
    else if (a === 'continue') nextPhase(() => R.afterWin(G));
    else if (a === 'leave') { track('ottico', { comprati: (G.shopLog || []).slice(0, 30), lacrime: G.lacrime }); nextPhase(() => R.leaveShop(G)); }
    else if (a === 'close-news') {
      const seen = store.get('seen', []);
      if (!seen.includes(modal.feature)) { seen.push(modal.feature); store.set('seen', seen); }
      const wasBoss = modal.feature === 'boss';
      modal = null;
      if (!wasBoss && G.boss) modal = { kind: 'news', feature: 'boss' };
      update();
    } else if (a === 'remove') { modal = { kind: 'remove' }; update(); }
    else if (a === 'back') { modal = null; update(); }
    else if (a === 'again') startGame(false);
    else if (a === 'catalog') { modal = { kind: 'catalog' }; update(); }
    else if (a === 'phrases') { modal = { kind: 'phrases' }; update(); }
    else if (a === 'ach') { modal = { kind: 'ach' }; update(); }
    else if (a === 'continue-run') continueRun();
    else if (a === 'blind-play') { modal = null; update(); }
    else if (a === 'blind-skip1' || a === 'blind-skip2') { modal = null; sfx.coin(); const n = a === 'blind-skip2' ? 2 : 1; track('salto', { saltate: n, premi: (G.skipRewards || []).slice(0, n).map((r) => r.kind) }); nextPhase(() => R.skipSeduta(G, n)); }
    else if (a === 'share-img') shareImage();
    else if (a === 'su-lv-up' || a === 'su-lv-dn') setupMove('lv', a === 'su-lv-up' ? 1 : -1);
    else if (a === 'su-eye-up' || a === 'su-eye-dn') setupMove('ei', a === 'su-eye-up' ? 1 : -1);
    else if (a === 'su-play') setupPlay();
    else if (a === 'su-back') setupBack();
    else if (a === 'discard') { discardMode = true; marked = []; update(); }
    else if (a === 'discard-cancel') { discardMode = false; marked = []; update(); }
    else if (a === 'discard-ok') confirmDiscard();
    else if (a === 'reroll') { if (R.rerollShop(G)) sfx.shuffle(); update(); }
    else if (a === 'lens-slot') { if (R.buySlot(G)) sfx.coin(); update(); }
    else if (a === 'upgrade') { modal = { kind: 'upgrade' }; update(); }
    else if (a === 'sfx-toggle') { sfx.toggle(); renderAudio(); }
    else if (a === 'sfx-vol') { sfx.setVolume(Math.round((sfx.volume + +t.dataset.val) * 6) / 6); renderAudio(); }
    else if (a === 'music-toggle') toggleAudio();
    else if (a === 'music-vol') {
      musicVol = clamp(Math.round((musicVol + +t.dataset.val) * 6) / 6, 0, 1);
      store.set('musicVol', musicVol);
      if (music) music.setVolume(musicVol);
      renderAudio();
    } else if (a === 'lang-it') setLang('it');
    else if (a === 'lang-en') setLang('en');
    else if (a === 'help-toggle') { store.set('noHelp', !store.get('noHelp', false)); update(); }
    else if (a === 'help-off') {
      store.set('noHelp', true);
      const seen = store.get('seen', []);
      if (modal && modal.feature && !seen.includes(modal.feature)) { seen.push(modal.feature); store.set('seen', seen); }
      modal = null;
      update();
    } else if (a === 'board-open') { modal = { kind: 'board' }; update(); boardFetch(); }
    else if (a === 'board-view-seduta' || a === 'board-view-colpo') { board.view = a.slice(11); board.list = null; update(); boardFetch(); }
    else if (a === 'tut-hide') { tut.active = false; store.set('tutDone', true); store.set('noHelp', true); update(); }
    else if (a === 'gift-none') { modal = null; update(); }
    else if (a === 'cinema') toggleCinema();
    else if (a === 'cine-exit') toggleCinema(false);
    else if (a === 'cine-set') { modal = modal && modal.kind === 'settings' ? null : { kind: 'settings' }; update(); }
    else if (a === 'snap') snapCountdown();
    else if (a === 'gif') countdown(recordGif);
    else if (a === 'wallpaper') exportWallpaper();
    else if (a === 'wall-copy') {
      const inp = $('wall-url');
      if (inp) { inp.select(); (navigator.clipboard ? navigator.clipboard.writeText(inp.value) : Promise.resolve()).catch(() => document.execCommand('copy')); }
      t.textContent = 'ok';
    }
    else if (a === 'board-send') boardSubmit();
    else if (a === 'board-refresh') boardFetch();
    else if (a === 'restart') {
      boardAutoSave();
      endDefeat();
      endFatal();
      titleIntro = true; G = null; modal = null; tut.active = false; speech.text = ''; applyLook(); update(); }
  });

  el.end.addEventListener('click', () => closeBeat());
  let hoverIdx = -1;
  // Spiegazione delle lenti: usa la stessa scheda fissa delle carte, a destra della colonna
  // (la colonna laterale scorre e taglierebbe un riquadro disegnato al suo interno)
  function showLensTip(node) {
    const tip = $('card-tip');
    if (!tip) return;
    tip.innerHTML = `<div class="tip-fx">${esc(node.dataset.tip)}</div>`;
    tip.classList.remove('hidden');
    const r = node.getBoundingClientRect();
    const th = tip.offsetHeight;
    tip.style.left = `${Math.round(r.right + 12)}px`;
    tip.style.top = `${clamp(r.top - 4, 8, window.innerHeight - th - 8)}px`;
  }
  document.addEventListener('focusin', (e) => {
    const lens = e.target.closest && e.target.closest('.lens-slot[data-tip]');
    if (lens) showLensTip(lens);
  });
  document.addEventListener('mouseover', (e) => {
    if (DIRECTOR) return; // nel trailer il mouse non conta
    const lens = e.target.closest('.lens-slot[data-tip]');
    if (lens) { showLensTip(lens); return; }
    const node = e.target.closest('.card[data-cid]');
    if (!node) { hideTip(); return; }
    if (node.closest('.catalog')) { hideTip(); return; } // nel catalogo la spiegazione e' gia' accanto
    const inHand = node.dataset.hand !== undefined;
    const c = inHand && G ? G.hand[+node.dataset.hand] : cardRegistry.get(+node.dataset.cid);
    showTip(node, c, inHand);
    if (inHand) {
      const i = +node.dataset.hand;
      if (i !== hoverIdx && c) { hoverIdx = i; sfx.hover(c.value); }
    }
  });
  el.hand.addEventListener('mouseleave', () => { hoverIdx = -1; hideTip(); });
  document.addEventListener('mousedown', hideTip);
  el.hand.addEventListener('mouseleave', () => cardInfo(-1));
  el.tutNext.addEventListener('click', () => tut.advance());
  $('btn-deck').addEventListener('click', () => { if (G) { modal = { kind: 'deck' }; update(); } });
  $('btn-guide').addEventListener('click', () => { modal = { kind: 'guide' }; update(); });
  $('btn-board').addEventListener('click', () => { modal = { kind: 'board' }; update(); boardFetch(); });
  $('btn-eye').addEventListener('click', () => { modal = modal && modal.kind === 'settings' ? null : { kind: 'settings' }; update(); });

  // Audio: effetti e musica (il drone), ognuno acceso/spento e con il suo volume
  let musicVol = store.get('musicVol', 0.5);
  // Musica del gioco (game-music.js): segue la partita, battuta per battuta
  const music = window.SguardoMusic ? window.SguardoMusic.create(musicSection) : null;
  function musicSection() {
    if (defeat || fatal) return 'outro';
    if (!G || cinema) return 'intro';
    if (G.mode === 'lost') return 'outro';
    if (G.mode === 'shop' || G.mode === 'won') return 'build';
    if (G.mode !== 'play') return 'intro';
    const p = R.progress(G) + (G.row.length ? R.rowPoints(G).total / Math.max(1, G.target) : 0);
    if (fearOn || p >= 0.75) return 'drop';
    if (p >= 0.35 || G.boss) return 'main';
    return 'build';
  }
  if (music) music.setVolume(musicVol);
  // parte al primo clic o tasto (i browser non lasciano suonare prima), se non l'hai spenta
  if (music && !DIRECTOR && store.get('musicOn', true)) {
    const kick = (e) => {
      removeEventListener('pointerdown', kick, true);
      removeEventListener('keydown', kick, true);
      // se il primo gesto e' proprio il pulsante musica (o M), ci pensa lui ad accenderla
      const onToggle = (e.type === 'keydown' && String(e.key).toLowerCase() === 'm')
        || (e.target && e.target.closest && e.target.closest('[data-act="music-toggle"]'));
      if (!onToggle) music.start().then(() => renderAudio());
    };
    addEventListener('pointerdown', kick, true);
    addEventListener('keydown', kick, true);
  }
  function volBar(v, on) {
    const n = Math.round(v * 6);
    return `<span class="vbar ${on ? '' : 'off'}">${'#'.repeat(n)}${'.'.repeat(6 - n)}</span>`;
  }
  function renderAudio() {
    const box = $('s-audio');
    if (!box) return;
    const musicOn = !!(music && music.enabled);
    box.innerHTML = `
      <div class="vol"><button class="ab ${sfx.on ? 'primary' : ''}" type="button" data-act="sfx-toggle">${t('side.sfx')}</button></div>
      <div class="vol"><button class="vb" type="button" data-act="sfx-vol" data-val="-0.17">-</button>${volBar(sfx.volume, sfx.on)}<button class="vb" type="button" data-act="sfx-vol" data-val="0.17">+</button></div>
      <div class="vol"><button class="ab ${musicOn ? 'primary' : ''}" type="button" data-act="music-toggle">${t('side.music')} [m]</button></div>
      <div class="vol"><button class="vb" type="button" data-act="music-vol" data-val="-0.17">-</button>${volBar(musicVol, musicOn)}<button class="vb" type="button" data-act="music-vol" data-val="0.17">+</button></div>`;
  }
  async function toggleAudio() {
    if (!music) return;
    await music.toggle();
    music.setVolume(musicVol);
    store.set('musicOn', music.enabled);
    renderAudio();
  }
  paintSfx = renderAudio;
  renderAudio();

  /* ---- Modalita' cinema: solo l'occhio, personalizzabile, con foto JPG ---- */
  const cineBar = $('cine-bar');
  let cineIdle = 0;
  function toggleCinema(on) {
    cinema = typeof on === 'boolean' ? on : !cinema;
    document.body.classList.toggle('cinema', cinema);
    if (modal && modal.kind !== 'settings') modal = null;
    cineIdle = simTime;
    layoutEye(true);
    update();
  }

  // Disegna i caratteri dell'occhio (con i loro colori) su una tela e la scarica come JPG
  // Disegna i caratteri dell'occhio (con i loro colori) su una tela larga circa widthPx
  // Riepilogo della partita finita
  function runRows() {
    const lens = G.lenses.length ? G.lenses.map((l) => (LENSES[l].curse ? '(x) ' : '') + LENSES[l].name).join(', ') : t('sum.none');
    return [
      [t('sum.eye'), `${EYES[G.eye] ? EYES[G.eye].name : ''}${G.level > 1 ? ` :: ${t('lvl.label')} ${G.level}` : ''}`],
      [t('sum.session'), String(G.seduta)],
      [t('sum.total'), String(G.stats.total)],
      [t('sum.best'), '+' + (G.stats.bestHit || 0)],
      [t('sum.cards'), String(G.stats.cards)],
      [t('sum.bosses'), String(G.stats.bosses || 0)],
      [t('sum.skipped'), String(G.stats.skipped || 0)],
      [t('sum.lenses'), lens]
    ];
  }
  function runSummaryHtml() {
    return `<div class="run-sum">${runRows().map(([k, v]) => `<span>${esc(k)}</span><b>${esc(v)}</b>`).join('')}</div>`;
  }
  // Immagine da condividere: l'occhio com'e' adesso e il riepilogo (PNG 1080 x 1350)
  function shareImage() {
    if (!G) return;
    const W = 1080;
    const H = 1350;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#05060a';
    g.fillRect(0, 0, W, H);
    const eyeCv = drawEyeCanvas(W - 80, false);
    const eh = Math.min(560, eyeCv.height * ((W - 80) / eyeCv.width));
    g.drawImage(eyeCv, 40, 120, W - 80, eh);
    const mono = "'JetBrains Mono', Consolas, monospace";
    g.textAlign = 'center';
    g.fillStyle = '#5fd4ef';
    g.shadowColor = '#5fd4ef';
    g.shadowBlur = 18;
    g.font = `800 64px ${mono}`;
    g.fillText('LO SGUARDO', W / 2, 92);
    g.shadowBlur = 0;
    g.textAlign = 'left';
    let y = 120 + eh + 70;
    for (const [k, v] of runRows()) {
      g.fillStyle = '#7a8798';
      g.font = `500 28px ${mono}`;
      g.fillText(k, 80, y);
      g.fillStyle = '#ffffff';
      g.font = `700 34px ${mono}`;
      const words = v.split(' ');
      let line = '';
      let yy = y;
      for (const w of words) {
        if (g.measureText(line + w).width > W - 560 && line) { g.fillText(line, 480, yy); line = ''; yy += 42; }
        line += w + ' ';
      }
      g.fillText(line, 480, yy);
      y = yy + 62;
    }
    g.textAlign = 'center';
    g.fillStyle = '#f2b84b';
    g.font = `600 28px ${mono}`;
    g.fillText(t('sum.tag'), W / 2, H - 50);
    cv.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'lo-sguardo-partita.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, 'image/png');
  }

  function drawEyeCanvas(widthPx, signature, canvas) {
    const cols = engine.cols;
    const rows = engine.rows;
    const lines = engine.lastPlainText.split('\n');
    const fsPx = clamp(widthPx / (cols * metrics.charW), 4, 30);
    const cw = fsPx * metrics.charW;
    const lh = fsPx * metrics.lineH;
    const pad = signature ? Math.round(fsPx * 2) : Math.round(fsPx);
    canvas = canvas || document.createElement('canvas');
    const W = Math.ceil(cols * cw + pad * 2);
    const H = Math.ceil(rows * lh + pad * (signature ? 3 : 2));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext('2d', { willReadFrequently: !signature });
    const css = getComputedStyle(document.documentElement);
    const bg = css.getPropertyValue('--bg-primary').trim() || '#05060a';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.font = `500 ${fsPx}px 'JetBrains Mono', 'Cascadia Mono', Consolas, monospace`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const colored = eyeSet.theme === 'iride';
    const palette = [];
    for (let k = 0; k < 16; k++) palette.push(css.getPropertyValue('--p' + k).trim() || '#ddd');
    for (const k of ['c', 'a', 'v']) palette.push(css.getPropertyValue('--k-' + k).trim() || '#ddd');
    const mono = css.getPropertyValue('--ascii-color').trim() || '#dde5f0';
    for (let r = 0; r < rows; r++) {
      const line = lines[r] || '';
      for (let c = 0; c < cols; c++) {
        const ch = line[c];
        if (!ch || ch === ' ') continue;
        ctx.fillStyle = colored ? palette[engine.pal[r * cols + c] & 31] || palette[14] : mono;
        ctx.fillText(ch, pad + c * cw, pad + r * lh);
      }
    }
    if (signature) {
      ctx.font = `500 ${Math.round(fsPx * 0.9)}px 'JetBrains Mono', Consolas, monospace`;
      ctx.fillStyle = '#5d6779';
      ctx.textAlign = 'right';
      ctx.fillText('LO SGUARDO :: chreevs.github.io/lo-sguardo', W - pad, H - pad * 0.9);
    }
    return canvas;
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  }
  const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  // Disegna i caratteri dell'occhio (con i loro colori) su una tela e la scarica come JPG
  function snapshot() {
    if (!engine || !engine.lastPlainText) return;
    const canvas = drawEyeCanvas(2600, true);
    canvas.toBlob((blob) => { if (blob) download(blob, `lo-sguardo-occhio-${stamp()}.jpg`); }, 'image/jpeg', 0.92);
    sfx.snap();
    // Lampo da macchina fotografica
    document.body.classList.remove('flash');
    void document.body.offsetWidth;
    document.body.classList.add('flash');
    if (eye) eye.triggerBlink(false, true);
  }

  // Conto alla rovescia prima della foto: la barra e le finestre spariscono e c'e'
  // il tempo di spostare il mouse (l'occhio lo segue) prima dello scatto.
  let counting = false;
  function snapCountdown() { countdown(snapshot); }
  function countdown(done) {
    if (counting) return;
    counting = true;
    modal = null;
    update();
    document.body.classList.add('counting');
    const box = document.createElement('pre');
    box.className = 'countdown';
    document.body.appendChild(box);
    const show = (n) => {
      box.textContent = digitRows(n).join('\n');
      box.classList.remove('beat');
      void box.offsetWidth;
      box.classList.add('beat');
      sfx.tick(3 - n);
    };
    show(3);
    setTimeout(() => show(2), 1000);
    setTimeout(() => show(1), 2000);
    setTimeout(() => {
      box.remove();
      done(() => {
        document.body.classList.remove('counting');
        counting = false;
      });
      if (done.length === 0) setTimeout(() => { document.body.classList.remove('counting'); counting = false; }, 500);
    }, 3000);
  }

  // GIF: 4 secondi di occhio vivo, 12,5 fotogrammi al secondo
  function statusBox(text) {
    let box = $('rec-status');
    if (!box) {
      box = document.createElement('div');
      box.id = 'rec-status';
      document.body.appendChild(box);
    }
    box.innerHTML = text;
    return box;
  }
  function recordGif(finish) {
    const X = window.SguardoExport;
    if (!X || !engine.lastPlainText) { finish(); return; }
    const css = getComputedStyle(document.documentElement);
    const bgHex = (css.getPropertyValue('--bg-primary').trim() || '#05060a').replace('#', '');
    const bg = [0, 2, 4].map((k) => parseInt(bgHex.slice(k, k + 2), 16) || 5);
    const q = X.makeQuantizer(bg);
    const frames = [];
    const canvas = document.createElement('canvas');
    const TOTAL = 50;
    const STEP = 80;
    let w = 0;
    let h = 0;
    sfx.snap();
    const grab = () => {
      drawEyeCanvas(720, false, canvas);
      w = canvas.width;
      h = canvas.height;
      frames.push(q.frame(canvas.getContext('2d').getImageData(0, 0, w, h)));
      statusBox(`<b class="k-r">( o ) ${t('gif.rec', { s: ((TOTAL - frames.length) * STEP / 1000).toFixed(1) })}</b>`);
      if (frames.length < TOTAL) setTimeout(grab, STEP);
      else encode();
    };
    const encode = async () => {
      const box = statusBox(t('gif.encoding', { p: 0 }));
      const blob = await X.encodeGIF(w, h, frames, q.pal, STEP / 10, (p) => { box.innerHTML = t('gif.encoding', { p: Math.round(p * 100) }); });
      box.remove();
      download(blob, `lo-sguardo-${stamp()}.gif`);
      sfx.coin();
      finish();
    };
    grab();
  }

  // Sfondo animato: pacchetto per Wallpaper Engine (index.html autonomo + project.json + anteprima)
  function wallpaperSettings() {
    const keys = ['zoom', 'detail', 'charset', 'theme', 'iris', 'edges', 'dither', 'morph', 'pose', 'gaze', 'glint'];
    const o = {};
    for (const k of keys) o[k] = eyeSet[k];
    return o;
  }
  function wallpaperUrl() {
    const base = location.href.replace(/[^/]*([?#].*)?$/, '') + 'wallpaper.html';
    const st = wallpaperSettings();
    return base + '#' + Object.keys(st).map((k) => `${k}=${encodeURIComponent(st[k])}`).join('&');
  }
  async function exportWallpaper() {
    const X = window.SguardoExport;
    if (!X) return;
    statusBox(t('wall.building'));
    try {
      const get = async (f) => { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(f); return r.text(); };
      const [css, ascii, scenesJs, expr, wall] = await Promise.all(['style.css', 'ascii-engine.js', 'scenes.js', 'eye-expressive.js', 'wallpaper.js'].map(get));
      const st = wallpaperSettings();
      const html = `<!DOCTYPE html>
<html lang="${LANG}" data-theme="${st.theme}" data-iris="${st.iris}">
<head>
<meta charset="UTF-8" />
<title>Lo Sguardo</title>
<style>
${css}
html, body { margin: 0; height: 100%; overflow: hidden; background: var(--bg-primary, #05060a); cursor: none; }
.wall { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
#font-probe { position: fixed; left: -9999px; top: -9999px; font-size: 20px; visibility: hidden; }
</style>
</head>
<body>
<div class="wall"><pre id="eye-out" class="ascii-art"></pre></div>
<pre id="font-probe" class="ascii-art" aria-hidden="true">MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM</pre>
<script>window.WALLPAPER_SETTINGS = ${JSON.stringify(st)};</script>
<script>${ascii}</script>
<script>${scenesJs}</script>
<script>${expr}</script>
<script>${wall}</script>
</body>
</html>`;
      const combo = (key, list, labelFor) => list.map(([v, label]) => ({ label: labelFor ? labelFor(v, label) : t(`opt.${key}.${v}`, null, label), value: v }));
      const project = {
        file: 'index.html',
        preview: 'preview.jpg',
        title: 'Lo Sguardo',
        description: t('wall.desc'),
        type: 'web',
        general: {
          properties: {
            pose: { order: 0, text: t('set.pose'), type: 'combo', value: st.pose, options: combo('pose', EYE_OPTS.pose, (v, l) => (v === 'auto' ? t('wall.cycle') : t(`opt.pose.${v}`, null, l))) },
            gaze: { order: 1, text: t('set.gaze'), type: 'combo', value: st.gaze, options: combo('gaze', EYE_OPTS.gaze) },
            iris: { order: 2, text: t('set.iris'), type: 'combo', value: st.iris, options: combo('iris', EYE_OPTS.iris) },
            theme: { order: 3, text: t('set.colors'), type: 'combo', value: st.theme, options: combo('theme', EYE_OPTS.theme) },
            charset: { order: 4, text: t('set.chars'), type: 'combo', value: st.charset, options: combo('charset', EYE_OPTS.charset) },
            morph: { order: 5, text: t('set.morph'), type: 'combo', value: st.morph, options: combo('morph', EYE_OPTS.morph) },
            zoom: { order: 6, text: t('set.size'), type: 'slider', value: st.zoom, min: 1, max: 2.2, fraction: true, precision: 1 }
          }
        }
      };
      const preview = await new Promise((res) => drawEyeCanvas(640, false).toBlob((b) => res(b), 'image/jpeg', 0.85));
      const previewBytes = new Uint8Array(await preview.arrayBuffer());
      const dir = 'lo-sguardo-wallpaper/';
      const zip = X.makeZip([
        { name: dir + 'index.html', data: html },
        { name: dir + 'project.json', data: JSON.stringify(project, null, 2) },
        { name: dir + 'preview.jpg', data: previewBytes }
      ]);
      download(zip, 'lo-sguardo-wallpaper.zip');
      sfx.coin();
      $('rec-status').remove();
      modal = { kind: 'wallpaper' };
      update();
    } catch (e) {
      statusBox(`<span class="k-r">${t('wall.error')}</span>`);
      setTimeout(() => { const b = $('rec-status'); if (b) b.remove(); }, 3000);
    }
  }

  window.addEventListener('pointermove', () => {
    cineIdle = simTime;
    if (cineBar) cineBar.classList.remove('idle');
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (cinema && !(e.target && e.target.tagName === 'INPUT')) {
      const ck = e.key.toLowerCase();
      if (ck === 'escape') { if (modal) { modal = null; update(); } else toggleCinema(false); }
      else if (ck === 'c') toggleCinema(false);
      else if (ck === 'j' || ck === 'f') snapCountdown();
      else if (ck === 'g') countdown(recordGif);
      else if (ck === 'w') exportWallpaper();
      else if (ck === 'o') { modal = modal ? null : { kind: 'settings' }; update(); }
      else if (ck === 'm') toggleAudio();
      return;
    }
    if (!modal && e.key.toLowerCase() === 'c' && !(e.target && e.target.tagName === 'INPUT')) return toggleCinema(true);
    if (G && G.mode === 'lost' && !holdModal && e.key.toLowerCase() === 'r' && !(e.target && e.target.tagName === 'INPUT')) return startGame(false);
    if (!G && !modal && !cinema && e.key === 'Enter') return playPressed();
    // Schermata di scelta: frecce per intensita' e occhio, invio gioca, esc torna al menu
    if (modal && modal.kind === 'setup' && !G) {
      const sk = e.key;
      if (sk === 'ArrowLeft' || sk === 'ArrowRight') { e.preventDefault(); return setupMove('lv', sk === 'ArrowRight' ? 1 : -1); }
      if (sk === 'ArrowUp' || sk === 'ArrowDown') { e.preventDefault(); return setupMove('ei', sk === 'ArrowDown' ? 1 : -1); }
      if (sk === 'Enter') { e.preventDefault(); return setupPlay(); }
      if (sk === 'Escape') return setupBack();
    }
    // Mentre scrivi il nome i tasti del gioco non devono scattare
    if (e.target && e.target.tagName === 'INPUT') {
      if (e.key === 'Enter') boardSubmit();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'm') return toggleAudio();
    if (k === 'escape' && modal && ['deck', 'guide', 'remove', 'settings', 'board', 'catalog', 'wallpaper'].includes(modal.kind)) { modal = null; return update(); }
    if (modal) return;
    if (k === ' ') { e.preventDefault(); if (!discardMode) closeBeat(); }
    else if (k === 'd' && G && G.mode === 'play' && !tut.active) {
      if (discardMode) { if (marked.length) confirmDiscard(); else { discardMode = false; update(); } }
      else if (G.discards > 0) { discardMode = true; marked = []; update(); }
    }
    else if (/^[1-9]$/.test(k)) play(+k - 1);
  });
  window.addEventListener('resize', () => renderTut());

  /* ---- Occhio: impaginazione e ciclo ---- */
  const metrics = { charW: 0.6, lineH: 1.06, cellAspect: 0.566 };
  // Area libera dove centrare l'occhio: tra colonna laterale, barra in alto e fila di carte.
  // L'occhio riempie tutto lo schermo e passa sotto i pannelli semitrasparenti.
  const freeRect = { cx: 0, cy: 0, w: 0, h: 0 };
  const DETAIL = { normale: 13, alto: 9.5, massimo: 7 }; // grandezza dei caratteri cercata (px)
  let lastLayoutKey = '';
  function layoutEye(force) {
    if (!engine) return;
    const r = el.probe.getBoundingClientRect();
    const len = el.probe.textContent.length || 40;
    if (r.width > 0 && r.height > 0) {
      metrics.charW = r.width / len / 20;
      metrics.lineH = r.height / 20;
      metrics.cellAspect = metrics.charW / metrics.lineH;
    }
    const side = document.querySelector('.s-side').getBoundingClientRect();
    const prog = $('progress').getBoundingClientRect();
    const rowTop = document.querySelector('.s-bottom').getBoundingClientRect().top;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const setup = document.body.classList.contains('setup-screen');
    const full = cinema || defeat || !!fatal || setup || document.body.classList.contains('title-screen');
    // schermata di scelta: l'occhio sta a destra (sotto, sugli schermi stretti) e le scelte a sinistra
    const narrow = vw < 760;
    const padL = setup ? (narrow ? 0 : vw * 0.46) : full ? 0 : side.right;
    const padT = setup && narrow ? vh * 0.52 : full ? 0 : prog.bottom;
    const padB = full ? 0 : Math.max(0, vh - rowTop);
    const key = [vw, vh, padL, padT, padB, eyeSet.zoom * 10].map((v) => Math.round(+v || 0)).join('|') + eyeSet.detail + cinema + defeat + !!fatal + setup + document.body.classList.contains('title-screen');
    if (key === lastLayoutKey && !force) return;
    lastLayoutKey = key;
    el.eyeWrap.style.padding = `${padT}px 0 ${padB}px ${padL}px`;
    const W = Math.max(200, vw - padL);
    const H = Math.max(120, vh - padT - padB);
    Object.assign(freeRect, { cx: padL + W / 2, cy: padT + H / 2, w: W, h: H });
    const z = clamp(eyeSet.zoom, 1, 2.2);
    const aspect = clamp(W / H, 0.72, 3.4);
    // Dettaglio: piu' colonne = caratteri piu' piccoli = occhio piu' definito
    const target = DETAIL[eyeSet.detail] || DETAIL.alto;
    const cols = clamp(Math.round((z * W) / (metrics.charW * target)), 70, 240);
    const rows = clamp(Math.round((cols * metrics.cellAspect) / aspect), 18, 150);
    const fs = Math.max(3, Math.min(W / (cols * metrics.charW), H / (rows * metrics.lineH)) * z);
    el.eyeOut.style.fontSize = fs.toFixed(2) + 'px';
    engine.resize(cols, rows, metrics.cellAspect);
    renderTut();
  }

  window.addEventListener('pointermove', (e) => {
    mouse.nx = clamp((e.clientX - freeRect.cx) / (window.innerWidth * 0.45), -1, 1);
    mouse.ny = clamp((e.clientY - freeRect.cy) / (window.innerHeight * 0.5), -1, 1);
  }, { passive: true });

  const GAZE_DIR = { c: [-0.95, 0], a: [0, -0.95], v: [0.95, 0] };
  function steerGaze(exprName) {
    let nx = mouse.nx;
    let ny = mouse.ny;
    // Trailer: lo sguardo segue il copione, mai il mouse
    if (DIRECTOR) {
      const g = typeof dirGaze === 'function' ? dirGaze(simTime) : dirGaze;
      if (g) [nx, ny] = g;
      // nel gioco accenna appena al colore guardato, cosi' l'iride resta ben visibile
      else if (!cinema && G && G.mode === 'play' && G.gaze) { nx = GAZE_DIR[G.gaze][0] * 0.3; ny = GAZE_DIR[G.gaze][1] * 0.3 + 0.08 * Math.sin(simTime * 0.6); }
      else { nx = 0.22 * Math.sin(simTime * 0.55); ny = 0.08 * Math.sin(simTime * 0.37); }
      eyeConfig.gazeMode = 'cursor';
      if (exprName === 'ride') ny += 0.12 * Math.sin(simTime * 22);
      if (exprName === 'crollo') { nx = 0; ny = 0.6; }
      pointer.nx = nx;
      pointer.ny = ny;
      pointer.active = true;
      pointer.lastMove = simTime;
      return;
    }
    // In cinema lo sguardo segue il mouse o vaga da solo (saccadi dell'occhio)
    eyeConfig.gazeMode = cinema && eyeSet.gaze === 'auto' ? 'auto' : 'cursor';
    if (!cinema && G && G.mode === 'play' && G.gaze) [nx, ny] = GAZE_DIR[G.gaze];
    if (exprName === 'minaccia') { nx = 0; ny = 0; } // dritto verso di te
    if (cinema && eyeSet.gaze === 'center') { nx = 0; ny = 0; }
    if (exprName === 'ride') ny += 0.12 * Math.sin(simTime * 22);
    if (exprName === 'crollo') { nx = 0; ny = 0.6; }
    if (defeat || (fatal && simTime - fatal < 1.1)) { nx = 0; ny = 0; } // guarda dritto verso di te
    pointer.nx = nx;
    pointer.ny = ny;
    pointer.active = true;
    pointer.lastMove = simTime;
  }

  /* ---- Sfondo d'umore: caratteri che scorrono dietro l'occhio; ai lati la scena del boss ---- */
  // Disegnato su canvas: solo i caratteri visibili, sfumati verso il centro dove sta l'occhio
  const moodBg = document.createElement('canvas');
  moodBg.id = 'mood-bg';
  moodBg.setAttribute('aria-hidden', 'true');
  document.body.prepend(moodBg);
  const mctx = moodBg.getContext('2d');
  const bgCell = { w: 8.4, h: 15, ok: false };
  function measureBg() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    moodBg.width = Math.round(innerWidth * dpr);
    moodBg.height = Math.round(innerHeight * dpr);
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mctx.font = `14px ${getComputedStyle(document.body).fontFamily}`;
    mctx.textBaseline = 'top';
    bgCell.w = mctx.measureText('MMMMMMMMMM').width / 10 || 8.4;
    bgCell.h = 15;
    bgCell.ok = true;
  }
  window.addEventListener('resize', () => { bgCell.ok = false; });
  const hash2 = (a, b) => {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // vy: righe al secondo (positivo = cade), jitter: tremolio in colonne
  const MOODS = {
    calm: { chars: '.\u00b7:', dens: 0.03, vy: -0.5 },
    happy: { chars: '+*.\u00b7', dens: 0.045, vy: -1.4, twinkle: true },
    nervous: { chars: '.,:;', dens: 0.055, vy: 0.3, jitter: 1 },
    angry: { chars: '#%x*!', dens: 0.1, vy: -3, jitter: 2 },
    cry: { chars: "|'!,.", dens: 0.06, vy: 9 },
    fear: { chars: '!?.:', dens: 0.06, vy: 0, jitter: 3 },
    bored: { chars: 'zZ.', dens: 0.018, vy: -0.6 },
    broken: { chars: '/\\_.', dens: 0.05, vy: 3 }
  };
  const EXPR_MOOD = {
    neutro: 'calm', fissa: 'calm', allegro: 'happy', ride: 'happy', nervoso: 'nervous', arrabbiato: 'angry',
    furia: 'angry', piange: 'cry', crollo: 'broken', paura: 'fear', sbadiglio: 'bored'
  };
  const BIONIC = ['+--+--', '|  |  ', '+--o--', '   |  '];
  function bossChar(boss, c, r, edge) {
    if (edge > 4 && hash2(c, r) < (edge - 4) / 4) return ' ';
    if (boss === 'rettile') {
      const ch = (c + r + Math.floor(simTime * 0.7)) % 2 ? '\\' : '/';
      return hash2(c * 3, r) < 0.06 ? '<' : ch;
    }
    if (boss === 'ciclope') return ['  .-.  ', ' ( o ) ', "  '-'  "][r % 3][c % 7];
    if (boss === 'cieco') return (c * 7 + r * 3) % 11 === 0 ? (Math.sin(simTime + c) > 0 ? ':' : '.') : ' ';
    if (boss === 'bendato') { const k = (c + r) % 9; return k < 2 ? '#' : k === 2 ? '=' : ' '; }
    // bionico: circuito con un impulso che corre
    if ((c * 3 + r * 7 + Math.floor(simTime * 14)) % 47 === 0) return '@';
    return BIONIC[r % 4][c % 6];
  }
  const MOOD_COLOR = { calm: '#3c4a5c', happy: '#e3b04a', nervous: '#9a8a5a', angry: '#e0485e', cry: '#5d8fd8', fear: '#a77bf0', bored: '#4a5464', broken: '#5d8fd8' };
  const MOOD_ALPHA = { calm: 0.55, happy: 0.5, nervous: 0.55, angry: 0.65, cry: 0.7, fear: 0.65, bored: 0.45, broken: 0.7 };
  const BOSS_COLOR = { rettile: '#7a9a3c', bionico: '#3cc8a0', ciclope: '#a77bf0', cieco: '#8fa3b8', bendato: '#d8c8a0' };
  let bgNext = 0;
  let bgShown = true;
  function renderMoodBg(ex) {
    if (simTime < bgNext) return;
    bgNext = simTime + 0.085;
    const hidden = cinema || !eye;
    if (hidden) {
      if (bgShown) { mctx.clearRect(0, 0, innerWidth, innerHeight); bgShown = false; }
      return;
    }
    bgShown = true;
    if (!bgCell.ok) measureBg();
    const W = innerWidth;
    const H = innerHeight;
    mctx.clearRect(0, 0, W, H);
    const cols = Math.ceil(W / bgCell.w);
    const rows = Math.ceil(H / bgCell.h);
    const mood = EXPR_MOOD[ex] || 'calm';
    const m = MOODS[mood];
    const tick = Math.floor(simTime * 12);
    const cx = W / 2;
    const cy = H * 0.4;
    const base = MOOD_ALPHA[mood];
    mctx.fillStyle = mood === 'calm' && themeCalm ? themeCalm : MOOD_COLOR[mood];
    for (let r = 0; r < rows; r++) {
      const yy = Math.floor(r - simTime * m.vy);
      const jit = m.jitter ? Math.round((hash2(r, tick) - 0.5) * m.jitter * 2) : 0;
      const py = r * bgCell.h;
      const dy = (py - cy) / (H * 0.42);
      for (let c = 0; c < cols; c++) {
        const cc = c + jit;
        let h = hash2(cc, yy);
        if (h >= m.dens) continue;
        if (m.twinkle && Math.sin(simTime * 3 + cc * 1.7 + yy) < -0.3) continue;
        const px = c * bgCell.w;
        const dx = (px - cx) / (W * 0.48);
        const d = Math.hypot(dx, dy);
        const a = clamp((d - 0.35) / 0.65, 0, 1) * base;
        if (a < 0.03) continue;
        mctx.globalAlpha = a;
        mctx.fillText(m.chars[Math.floor(hash2(yy, cc + 7) * m.chars.length)], px, py);
      }
    }
    // scena del boss ai lati dello schermo
    const boss = G && G.boss && G.mode === 'play' ? G.boss : '';
    if (boss) {
      mctx.fillStyle = BOSS_COLOR[boss];
      mctx.globalAlpha = 0.5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const edge = Math.min(c, cols - 1 - c);
          if (edge >= 9) { c = cols - 10; continue; }
          const ch = bossChar(boss, c, r, edge);
          if (ch !== ' ') mctx.fillText(ch, c * bgCell.w, r * bgCell.h);
        }
      }
    }
    mctx.globalAlpha = 1;
  }

  let last = performance.now();
  let lastExpr = '';
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    simTime += dt;
    if (speech.text && speech.shown < speech.text.length) speech.shown += dt * 38;
    if (cinema && cineBar && !modal && simTime - cineIdle > 3) cineBar.classList.add('idle');
    renderSpeech();
    // se il giocatore esita, l'occhio dice la sua (una volta ogni tanto, mai sopra altre frasi)
    if (canChat() && simTime - chat.last > chat.next) {
      say('idle', null, true);
      chat.last = simTime;
      chat.cool = simTime + 9;
      chat.next = 12 + Math.random() * 10;
      if (Math.random() < 0.5) react('ride', 1.2);
    }
    if (eye) {
      // entra (o esce) dalla paura: trema, batte il cuore, supplica una volta
      const fear = lethalNow();
      if (fear !== fearOn) {
        fearOn = fear;
        el.eyeOut.classList.toggle('fear', fear);
        if (fear) {
          sfx.heartbeat();
          say('fear', null, true);
        }
      }
      const ex = currentExpr();
      const e = EXPR[ex];
      eye.expr = ex;
      eye.glint = eyeSet.glint;
      el.eyeOut.classList.toggle('glow', ex === 'allegro' || ex === 'ride');
      eyeConfig.eyeMood = e.mood;
      eyeConfig.pupilSize = e.pupil;
      steerGaze(ex);
      eye.update(dt, simTime, pointer, eyeConfig);
      if (ex === 'piange' && Math.random() < dt * 0.5) eye.triggerTear();
      engine.clearOverrides();
      eye.render(engine, simTime, pointer, eyeConfig);
      const colored = eyeSet.theme === 'iride';
      const out = engine.render({ charset: eyeSet.charset, contrast: 1.05, edges: eyeSet.edges, dither: eyeSet.dither, ditherStrength: 9, invert: false, colored });
      if (colored) el.eyeOut.innerHTML = out.html; else el.eyeOut.textContent = out.plain;
      if (synth && synth.enabled) synth.updateFromEye(eye.getAudioState(eyeConfig));
      eye.damage = !G || cinema ? 0 : G.mode === 'won' ? 1 : G.mode === 'play' || G.mode === 'lost' ? R.progress(G) : 0;
      eye.crackSeed = G ? G.seduta * 7 + 3 : 1;
      if (G && !G.scarSeed) G.scarSeed = 1 + Math.floor(Math.random() * 997);
      eye.scars = G && !cinema ? G.seduta - 1 + (G.mode === 'won' ? 1 : 0) : 0;
      eye.scarSeed = G ? G.scarSeed : 1;
      eye.reflect = G && !cinema && G.mode === 'play' ? G.row.map((c) => (R.isTear(c) ? 'x' : c.color)) : [];
      renderMoodBg(ex);
      if (ex !== lastExpr) { lastExpr = ex; renderProgress(); }
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', layoutEye);
  if (window.ResizeObserver) new ResizeObserver(() => layoutEye()).observe(el.eyeWrap);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutEye);
  applyLangData();
  applyLook();
  layoutEye();
  update();
  requestAnimationFrame(frame);

  window.Sguardo = { R, TARGETS, targetFor, simulate, store, react, say, speech, achieve, get G() { return G; } };
  // Comandi per il regista del trailer (trailer-director.js)
  if (DIRECTOR) {
    document.body.classList.add('director');
    window.Sguardo.dir = {
      startGame, play, closeBeat, toggleCinema, update, nextPhase, endFatal, applyLook, onSedutaStart, sayText, react, setLang,
      setPose(p) { dirPose = p; },
      setGaze(g) { dirGaze = g; },
      setLook(l) { dirLook = l; applyLook(); },
      async music(on) { if (music && !!music.enabled !== on) await toggleAudio(); },
      get busy() { return busy; },
      get eye() { return eye; },
      get LANG() { return LANG; }
    };
  }
})();
