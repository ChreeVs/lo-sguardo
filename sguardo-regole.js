/* ==========================================================================
   LO SGUARDO — Regole: NUMERI ED EMOZIONI
   Regole pure su G, senza interfaccia (le usa sguardo.js e la simulazione in node).

   - Tu hai la Lucidita'. L'occhio ha Tristezza, Rabbia e Paura.
   - Le carte numero (da 2 a 9) hanno il colore di una famiglia e fanno punti di Tristezza:
     Ricordi = punti sicuri; Ferite = x1,5 ma alzano la Rabbia; Ombre = alzano la Paura;
     Conforti = meta' punti ma calmano la Rabbia.
   - Le carte dello stesso colore giocate nello stesso turno fanno un GRUPPO, in qualsiasi ordine:
     un gruppo vale la somma dei numeri x quante carte ha.
   - Le carte emozione non hanno numero: sono jolly che cambiano numeri, gruppi e barre.
     Non rubano posto in mano (peschi finche' hai 5 numeri) e se ne gioca una per turno
     (due se sono legate dal filo dorato).
   - Ogni turno giochi fino a 3 numeri + 1 emozione. L'occhio blocca il numero piu' alto della mano.
   - Finito il turno l'occhio ti attacca: piu' e' arrabbiato, piu' Lucidita' perdi.
   - Barre piene: Tristezza = piange e vinci; Rabbia = esplode e ti colpisce forte;
     Paura = si nasconde: non attacca e ti copre una carta nel turno dopo.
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
  const HAND = 5; // numeri in mano (le emozioni si aggiungono)
  const HAND_CAP = 8; // carte in mano al massimo
  const OCCHIATE = 3; // numeri giocabili per turno
  const EMO_SLOTS = 1;
  const EMO_MAX = 3; // emozioni in mano al massimo // emozioni giocabili per turno (piu' una legata)
  const LUC_MAX = 10; // la tua Lucidita'
  const RAGE_MAX = 6;
  const FEAR_MAX = 5;
  const EXPLODE_DMG = 4; // il colpo forte della Rabbia piena
  const MAX_LEVEL = 1;
  // Manopole del bilanciamento (provate con strumenti/bilanciamento.js)
  const TUNE = {
    rageTick: 1, // la Rabbia sale da sola di tanto a ogni fine turno: e' il conto alla rovescia del colpo
    keepRage: true, // la Rabbia resta da una seduta all'altra
    impatient: 5, // ogni 5 turni della seduta la Rabbia sale di 1 in piu' a turno (non si puo' tirarla per le lunghe)
    boom: 4, // il colpo quando la Rabbia e' piena
    winHeal: 1, // Lucidita' che recuperi quando l'occhio piange
    t0: 75, // Tristezza da riempire alla prima seduta
    tGrow: 1.21, // +21% a ogni seduta
    tAdd: 6,
    redMul: 1.5, redMulHalf: 2, // Ferite: x1,5 (x2 se la Rabbia era oltre meta' a inizio turno)
    ambMul: 0.5 // Conforti: meta' punti
  };

  // Punti di Tristezza per farlo piangere: crescono a ogni seduta
  function targetFor(n) { return Math.round(TUNE.t0 * Math.pow(TUNE.tGrow, n - 1) + TUNE.tAdd * (n - 1)); }

  const EMO = {
    t: { name: 'Tristezza', sym: '~', k: 't' },
    r: { name: 'Rabbia', sym: '!', k: 'r' },
    p: { name: 'Paura', sym: '?', k: 'v' }
  };

  // Famiglie di carte (colore e simbolo sulla carta)
  const FAM = {
    ricordi: { name: 'Ricordi', one: 'Ricordo', sym: 'o', k: 'c', desc: 'Punti sicuri, senza rischi.', rule: 'punti pieni' },
    ferite: { name: 'Ferite', one: 'Ferita', sym: 'x', k: 'r', desc: 'Valgono x1,5 (x2 se la Rabbia e\' oltre meta\'), ma ognuna alza la Rabbia.', rule: 'x1,5  +Rabbia' },
    conforti: { name: 'Conforti', one: 'Conforto', sym: '^', k: 'a', desc: 'Valgono meta\', ma ognuno calma la Rabbia.', rule: 'x0,5  -Rabbia' },
    ombre: { name: 'Ombre', one: 'Ombra', sym: '*', k: 'v', desc: 'Ognuna alza la Paura: piena, l\'occhio si nasconde e non ti attacca.', rule: '+Paura' }
  };
  const FAM_KEYS = ['ricordi', 'ferite', 'conforti', 'ombre'];

  // Legami: due carte precise giocate nello stesso turno, in qualsiasi ordine
  // (per l'interfaccia si chiamano ancora COMBOS)
  const COMBOS = {
    ritrovarsi: { name: 'Ritrovarsi', cards: ['foto', 'album'], back: 'foto', desc: 'La foto torna in cima al mazzo: la ripeschi il turno dopo.' },
    cameretta: { name: 'Cameretta', cards: ['infanzia', 'ninna'], cnt: { ricordi: 2 }, pZero: true, desc: 'Il gruppo dei Ricordi conta due carte in piu\' e la Paura sparisce.' },
    scuse: { name: 'Scuse', cards: ['insulto', 'carezza'], rZero: true, need: ['ferite', 'conforti'], desc: 'Se tra i numeri giocati ci sono almeno una Ferita e un Conforto, la Rabbia sparisce del tutto.' },
    malignita: { name: 'Malignita\'', cards: ['frecciata', 'sussurro'], r: -2, p: 2, desc: 'Non capisce da dove arriva: la Rabbia diventa Paura.' },
    smascherato: { name: 'Smascherato', cards: ['bugia', 'verita'], fill: 'p', desc: 'La Paura si riempie di colpo: l\'occhio si nasconde.' }
  };
  const COMBO_KEYS = Object.keys(COMBOS);
  // Segni: restano sull'occhio fino a fine seduta, uno solo alla volta
  const MARKS = {
    crepa: { name: 'Crepa', desc: 'Per tutta la seduta le Ferite valgono +3.' },
    calma: { name: 'Calma', desc: 'Ogni carta che alza la Rabbia la alza di 1 in meno.' },
    fiducia: { name: 'Fiducia', desc: 'I colpi dell\'occhio fanno 2 in meno.' }
  };

  // Attacco dell'occhio a fine turno: dipende dalla Rabbia
  const ATTACKS = {
    nascosto: { name: 'Si nasconde', desc: 'Ha troppa paura: questo turno non ti attacca.' },
    osserva: { name: 'Ti osserva', desc: 'Uno sguardo freddo.' },
    fissa: { name: 'Ti fissa', desc: 'Uno sguardo che pesa.' },
    fulmina: { name: 'Ti fulmina', desc: 'E\' furioso: fa male.' },
    colpo: { name: 'Esplode', desc: 'La Rabbia e\' piena: ti colpisce forte.' }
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

  /* ---- Le carte emozione diventano jolly: niente numero, un effetto su numeri, gruppi o barre ----
     cnt: carte in piu' nel gruppo di una famiglia; add: punti in piu' a ogni numero di una famiglia;
     dr/dp: Rabbia e Paura; luc: Lucidita' */
  const JOLLY = {
    foto: { hint: 'Il Ricordo piu\' alto vale doppio', desc: 'Il numero dei Ricordi piu\' alto del turno vale il doppio.', price: 3 },
    infanzia: { hint: 'Ricordi: gruppo +2 · Paura +1', desc: 'Il gruppo dei Ricordi conta due carte in piu\' (lei compresa). Mette un po\' di Paura.', cnt: { ricordi: 1 }, dp: 1, price: 3 },
    album: { hint: 'Ogni numero blu +3 · Rabbia +1', desc: 'Ogni Ricordo del turno vale 3 in piu\'. Lo irrita un po\'.', add: { ricordi: 3 }, dr: 1, price: 4 },
    diario: { hint: 'Aura: Ricordi +2', desc: 'Finche\' resta in mano, ogni Ricordo vale 2 in piu\'.', aura: { fam: 'ricordi', add: 2 }, price: 4 },
    lettera: { hint: 'Resta in mano e cresce', desc: 'Resta in mano a fine turno. Quando la giochi, il gruppo dei Ricordi conta una carta in piu\' per ogni turno che ha aspettato (fino a tre). L\'attesa si azzera a fine seduta.', keep: true, price: 4 },
    frecciata: { hint: 'Il Ricordo piu\' alto ferisce', desc: 'Il numero dei Ricordi piu\' alto del turno conta anche nel gruppo delle Ferite. Lo fa arrabbiare un po\'.', dr: 1, price: 3 },
    insulto: { hint: 'Il gruppo migliore x2', desc: 'Il gruppo che fa piu\' punti nel turno vale il doppio. Lo fa arrabbiare molto.', dr: 2, price: 4 },
    verita: { hint: 'Segno: Crepa', desc: 'Lascia il segno Crepa: per tutta la seduta le Ferite valgono 3 in piu\'. Lo fa arrabbiare un po\'.', mark: 'crepa', dr: 1, price: 4 },
    urlo: { hint: 'Aura: Ferite x2', desc: 'Finche\' resta in mano, il gruppo delle Ferite vale il doppio, ma ogni Ferita da +1 Rabbia in piu\'. Giocato: gruppo delle Ferite +3 e Rabbia +2.', aura: { fam: 'ferite', mul: 2, dr: 1 }, cnt: { ferite: 2 }, dr: 2, price: 4 },
    pacca: { hint: 'Aura: colpo -2', desc: 'Finche\' resta in mano, il colpo dell\'occhio fa 2 in meno (non si somma con Fiducia). Giocata: gruppo dei Conforti +2 e Rabbia -2.', aura: { attack: -2 }, cnt: { conforti: 1 }, dr: -2, price: 3 },
    carezza: { hint: 'Conforti: gruppo +2 · Rabbia -3', desc: 'Lo calma molto (Rabbia -3) e ti ridà 1 di Lucidita\'. Il gruppo dei Conforti conta due carte in piu\' (lei compresa).', cnt: { conforti: 1 }, dr: -3, luc: 1, price: 4 },
    ninna: { hint: 'Conforti pieni · gruppo +2', desc: 'In questo turno i Conforti valgono a punti pieni e il loro gruppo conta due carte in piu\' (lei compresa). Toglie tutta la Paura.', cnt: { conforti: 1 }, full: 'conforti', pZero: true, price: 3 },
    respiro: { hint: 'Segno: Calma', desc: 'Ti ridà un po\' di Lucidita\'. Lascia il segno Calma: ogni carta che alza la Rabbia la alza di 1 in meno.', mark: 'calma', luc: 1, price: 4 },
    promessa: { hint: 'Segno: Fiducia', desc: 'Rabbia -1. Lascia il segno Fiducia: per tutta la seduta i colpi dell\'occhio fanno 2 in meno (non si somma con la Pacca).', mark: 'fiducia', dr: -1, price: 4 },
    silenzio: { hint: 'Non occupa posto', desc: 'Si gioca in piu\', senza occupare il posto dell\'emozione (uno solo per turno): svuota Rabbia e Paura e ti ridà 1 di Lucidita\'.', free: true, rZero: true, pZero: true, luc: 1, price: 4 },
    ombra: { hint: 'Aura: protegge le vicine', desc: 'Finche\' resta in mano, l\'occhio non puo\' bloccare le carte accanto a lei. Giocata, lo spaventa un po\'.', aura: { shield: true }, dp: 1, price: 3 },
    sussurro: { hint: 'Ombre: gruppo +2 · Paura +2', desc: 'Il gruppo delle Ombre conta due carte in piu\' (lei compresa). Lo spaventa molto (Paura +2).', cnt: { ombre: 1 }, dp: 2, price: 3 },
    bugia: { hint: 'Rabbia -> Paura', desc: 'Tutta la sua Rabbia diventa Paura.', special: 'bugia', price: 3 },
    distrazione: { hint: 'Sposta lo sguardo', desc: 'L\'occhio smette di bloccare la sua carta e ne blocca un\'altra.', special: 'gaze', dp: 1, price: 3 },
    specchio: { hint: 'Copia la carta bloccata', desc: 'Copia il numero bloccato dall\'occhio: conta nel suo gruppo come se l\'avessi giocato.', special: 'specchio', price: 4 },
    eco: { hint: 'Ripete il numero piu\' alto', desc: 'Ripete il numero piu\' alto giocato in questo turno, nel suo gruppo.', special: 'eco', price: 4 }
  };
  for (const id of Object.keys(JOLLY)) {
    const d = CARDS[id];
    for (const k of ['t', 'r', 'p', 'luc', 'bonus', 'rule', 'draw', 'special', 'mark', 'aura', 'keep', 'starter']) delete d[k];
    Object.assign(d, JOLLY[id], { emo: true });
  }

  // Le carte numero: da 2 a 9, una per famiglia. id = lettera della famiglia + numero (c5, r7, a2, v9)
  const NUM_NAMES = ['', '', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Otto', 'Nove'];
  const NUM_FAM = { c: 'ricordi', r: 'ferite', a: 'conforti', v: 'ombre' };
  for (const [k, fam] of Object.entries(NUM_FAM)) {
    for (let n = 2; n <= 9; n++) {
      CARDS[k + n] = { num: n, fam, name: NUM_NAMES[n], hint: FAM[fam].rule, price: n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 5,
        desc: `Vale ${n}. ${FAM[fam].desc}` };
    }
  }

  // Mazzo iniziale: solo numeri. Le emozioni arrivano dal negozio, dalla seconda seduta
  // Si parte con due colori; gli altri arrivano in regalo nelle sedute dopo
  const STARTER = ['c2', 'c3', 'c4', 'c5', 'r3', 'r4', 'r5', 'r6'];
  const UNLOCKS = [
    { fam: 'conforti', at: 2, gift: ['a2', 'a4'] },
    { fam: 'ombre', at: 3, gift: ['v3', 'v4'] }
  ];
  const START_FAMS = ['ricordi', 'ferite'];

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
  const famCnt = () => ({ ricordi: 0, ferite: 0, conforti: 0, ombre: 0 });

  // Il legame tra due emozioni (se c'e')
  function bondOf(a, b) {
    for (const k of Object.keys(COMBOS)) {
      const cs = COMBOS[k].cards;
      if ((cs[0] === a.id && cs[1] === b.id) || (cs[1] === a.id && cs[0] === b.id)) return k;
    }
    return null;
  }

  /* Punti di un turno: le carte giocate formano gruppi per famiglia (l'ordine non conta).
     Un gruppo vale (somma dei numeri) x (quante carte ha) x (moltiplicatore della famiglia).
     start = Rabbia e Paura a inizio turno; held = carte rimaste in mano (per le aure) */
  function turnScore(G, cards, held) {
    const sum = famCnt();
    const cnt = famCnt();
    const ids = new Set(cards.filter(isEmo).map((c) => c.id));
    const add = famCnt();
    for (const c of held) { const a = def(c).aura; if (a && a.add) add[a.fam] += a.add; }
    for (const c of cards) { const j = def(c); if (j.add) for (const f of Object.keys(j.add)) add[f] += j.add[f]; }
    if (G.mark === 'crepa') add.ferite += 3;
    const nums = cards.filter(isNum);
    const val = (c) => def(c).num + add[def(c).fam];
    // numeri e carte emozione nel loro gruppo
    for (const c of cards) {
      const d = def(c);
      if (d.num) { sum[d.fam] += val(c); cnt[d.fam]++; } else if (!d.free) cnt[d.fam]++;
      if (d.cnt) for (const f of Object.keys(d.cnt)) cnt[f] += d.cnt[f];
    }
    const top = (fam) => nums.filter((c) => !fam || def(c).fam === fam).reduce((m, c) => (val(c) > (m ? val(m) : -1) ? c : m), null);
    const topR = top('ricordi');
    for (const c of cards) {
      const d = def(c);
      if (c.id === 'foto' && topR) sum.ricordi += val(topR);
      if (c.id === 'lettera') cnt.ricordi += Math.min(3, c.grow || 0);
      if (c.id === 'frecciata' && topR) { sum.ferite += val(topR); cnt.ferite++; }
      if (d.special === 'eco') { const tc = top(); if (tc) { sum[def(tc).fam] += val(tc); cnt[def(tc).fam]++; } }
      if (d.special === 'specchio') {
        const g = G.hand.concat(G.played).find((x) => x.uid === G.gaze);
        if (g && isNum(g)) { sum[def(g).fam] += val(g); cnt[def(g).fam]++; }
      }
    }
    // legami tra le emozioni giocate
    for (const k of G.combosDone || []) { const cb = COMBOS[k]; if (cb.cnt) for (const f of Object.keys(cb.cnt)) cnt[f] += cb.cnt[f]; }
    const st = G.turnStart || { r: G.emo.r, p: G.emo.p };
    const mul = { ricordi: 1, ferite: st.r >= RAGE_MAX / 2 ? TUNE.redMulHalf : TUNE.redMul, conforti: ids.has('ninna') ? 1 : TUNE.ambMul, ombre: 1 };
    if (held.some((c) => def(c).aura && def(c).aura.mul)) mul.ferite *= 2;
    const pts = famCnt();
    for (const f of FAM_KEYS) {
      if (!cnt[f]) continue;
      const s0 = sum[f] + (f === 'ombre' && st.p >= FEAR_MAX / 2 ? cnt[f] : 0);
      pts[f] = s0 * cnt[f] * mul[f];
    }
    if (ids.has('insulto')) { const best = FAM_KEYS.reduce((a, b) => (pts[b] > pts[a] ? b : a)); pts[best] *= 2; }
    let total = 0;
    for (const f of FAM_KEYS) total += pts[f];
    return { total: Math.floor(total), pts, cnt, sum };
  }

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
    turnScore,

    newRun() {
      const G = {
        seduta: 0, target: 0, deck: STARTER.map(mk), drawPile: [], hand: [], discard: [], played: [],
        emo: { t: 0, r: 0, p: 0 }, luc: LUC_MAX, lacrime: 0, mode: 'play', shop: null, removedThisShop: false,
        stats: { cards: 0, combos: 0, explosions: 0, hides: 0, turns: 0, damage: 0 },
        level: 1, eye: 'occhio', lenses: [], v: 4, log: [], fams: START_FAMS.slice(), news: null
      };
      R.startSeduta(G, 1);
      return G;
    },

    startSeduta(G, n) {
      G.seduta = n;
      // un colore nuovo: arriva in regalo nel mazzo
      if (R.unlockFor(G, n) === null) G.news = null;
      for (const c of G.deck) c.grow = 0; // l'attesa della Lettera si azzera a ogni seduta
      G.target = R.targetOf(G, n);
      G.emo = { t: 0, r: TUNE.keepRage ? Math.min((G.emo && G.emo.r) || 0, RAGE_MAX - 1) : 0, p: 0 };
      G.turno = 0;
      G.drawPile = shuffle(G.deck.slice());
      G.hand = [];
      G.discard = [];
      G.played = [];
      G.mark = null;
      G.coverNext = false;
      G.hideUsed = false;
      G.mode = 'play';
      R.startTurn(G);
    },

    // un colore nuovo entra nel mazzo (in regalo): prima dell'Ottico, cosi' il negozio lo offre subito
    unlockFor(G, n) {
      let got = null;
      for (const u of UNLOCKS) {
        if (n >= u.at && !G.fams.includes(u.fam)) { G.fams.push(u.fam); G.deck.push(...u.gift.map(mk)); G.news = u.fam; got = u.fam; }
      }
      return got;
    },

    startTurn(G) {
      G.turno++;
      G.freeUsed = false;
      G.turnBoom = 0;
      G.hidden = false;
      G.played = [];
      G.combosDone = [];
      G.lastCombos = [];
      G.turnStart = { t: G.emo.t, r: G.emo.r, p: G.emo.p };
      R.drawHand(G);
      G.occhiate = OCCHIATE;
      G.emoLeft = EMO_SLOTS;
      R.rollGaze(G);
      // Paura piena nel turno prima: una carta della mano e' coperta (la giochi senza vederla)
      G.covered = null;
      if (G.coverNext) {
        const pool = G.hand.filter((c) => c.uid !== G.gaze);
        if (pool.length) G.covered = pick(pool).uid;
        G.coverNext = false;
      }
      G.trust = 0;
      R.snapTurn(G);
    },
    // fotografia dell'inizio turno: serve a riprendere in mano una carta gia' giocata
    snapTurn(G) {
      G.snap = {
        hand: G.hand.map((c) => c.uid), drawPile: G.drawPile.map((c) => c.uid), emo: Object.assign({}, G.emo), luc: G.luc,
        mark: G.mark, gaze: G.gaze, covered: G.covered, grow: G.hand.map((c) => c.grow || 0), cards: G.stats.cards, combos: G.stats.combos
      };
    },

    // Peschi finche' hai 5 numeri in mano (le emozioni si aggiungono, fino a 8 carte)
    // (al massimo 3 emozioni: la quarta si mette da parte e poi si scarta)
    drawHand(G) {
      let guard = 0;
      const aside = [];
      while (G.hand.filter(isNum).length < HAND && G.hand.length < HAND_CAP && guard++ < 60) {
        if (!G.drawPile.length) {
          if (!G.discard.length) break;
          G.drawPile = shuffle(G.discard);
          G.discard = [];
        }
        const c = G.drawPile.pop();
        if (isEmo(c) && G.hand.filter(isEmo).length >= EMO_MAX) aside.push(c);
        else G.hand.push(c);
      }
      G.discard.push(...aside);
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

    // L'occhio blocca il numero piu' alto della mano (l'Ombra sul muro protegge le carte accanto a lei)
    rollGaze(G, notUid) {
      const pool = G.hand.filter((c) => c.uid !== notUid);
      const safe = pool.filter((c) => !R.shielded(G, c));
      const from = safe.length ? safe : pool;
      const nums = from.filter(isNum);
      if (!nums.length) { G.gaze = from.length ? pick(from).uid : null; return; }
      const hi = Math.max(...nums.map((c) => def(c).num));
      G.gaze = pick(nums.filter((c) => def(c).num === hi)).uid;
    },
    shielded(G, card) {
      const i = G.hand.indexOf(card);
      if (i < 0) return false;
      return [G.hand[i - 1], G.hand[i + 1]].some((n) => n && def(n).aura && def(n).aura.shield);
    },

    // Puo' giocare questa carta? Numeri: fino a 3 a turno. Emozioni: una a turno, piu' quella legata a una gia' giocata
    canPlay(G, idx) {
      const c = G.hand[idx];
      if (!c || G.mode !== 'play' || c.uid === G.gaze) return false;
      const d = def(c);
      if (d.num) return G.occhiate > 0;
      if (d.free) return !G.freeUsed;
      return G.emoLeft > 0 || R.combosOf(G, c).length > 0;
    },

    // Il legame che farebbe scattare questa carta, se giocata adesso (l'altra carta e' gia' stata giocata)
    combosOf(G, card) {
      if (!isEmo(card)) return [];
      const out = [];
      for (const p of G.played) {
        if (!isEmo(p)) continue;
        const k = bondOf(card, p);
        if (k && !G.combosDone.includes(k)) out.push(k);
      }
      return out;
    },
    // Le carte in mano che fanno da partner a questa (per i fili tra le carte)
    partnersOf(G, card) {
      if (!isEmo(card)) return [];
      return G.hand.filter((c) => c !== card && isEmo(c) && bondOf(card, c) && !G.combosDone.includes(bondOf(card, c)));
    },
    // Le carte in mano con un'aura che tocca questa
    auraOn(G, card) {
      const fam = def(card).fam;
      const out = { t: 0, r: 0, from: [] };
      if (!isNum(card)) return out;
      for (const h of G.hand) {
        if (h === card) continue;
        const a = def(h).aura;
        if (a && a.fam === fam) out.from.push(h);
      }
      return out;
    },
    // La carta che Specchio ed Eco copierebbero
    copyOf(G, card) {
      const d = def(card);
      if (d.special === 'specchio') { const g = G.hand.find((c) => c.uid === G.gaze && c !== card); return g && isNum(g) ? g : null; }
      if (d.special === 'eco') {
        let best = null;
        for (const c of G.played) if (isNum(c) && (!best || def(c).num > def(best).num)) best = c;
        return best;
      }
      return null;
    },

    // Rabbia e Paura che una carta sposta, subito
    barDelta(G, card) {
      const d = def(card);
      let dr = d.dr || 0;
      let dp = d.dp || 0;
      if (d.num) {
        if (d.fam === 'ferite') dr += 1;
        if (d.fam === 'conforti') dr -= 1;
        if (d.fam === 'ombre') dp += 1;
        if (d.fam === 'ferite' && G.hand.some((c) => c !== card && def(c).aura && def(c).aura.dr)) dr += 1;
      }
      if (d.special === 'specchio') { const g = R.copyOf(G, card); if (g) return R.barDelta(G, g); }
      if (G.mark === 'calma' && dr > 0) dr -= 1;
      return { dr, dp };
    },

    // Cosa succederebbe giocando questa carta (non cambia niente)
    resolve(G, card) {
      const d = def(card);
      const e = { t: G.emo.t, r: G.emo.r, p: G.emo.p, luc: G.luc };
      const combos = R.combosOf(G, card);
      const done = G.combosDone;
      const played = G.played.concat([card]);
      const held = G.hand.filter((c) => c !== card);
      G.combosDone = done.concat(combos);
      const before = turnScore(G, G.played, G.hand);
      const after = turnScore(G, played, held);
      G.combosDone = done;
      e.pts = after.total - before.total;
      e.t = G.turnStart.t + after.total;
      const bd = R.barDelta(G, card);
      e.r += bd.dr;
      e.p += bd.dp;
      e.luc += d.luc || 0;
      if (d.special === 'bugia') { e.p += e.r; e.r = 0; }
      if (d.rZero) e.r = 0;
      if (d.pZero) e.p = 0;
      for (const k of combos) {
        const cb = COMBOS[k];
        e.r += cb.r || 0;
        e.p += cb.p || 0;
        if (cb.rZero && !cb.need) e.r = 0;
        if (cb.pZero) e.p = 0;
        if (cb.fill === 'p') e.p = Math.max(e.p, FEAR_MAX);
      }
      e.r = Math.max(0, e.r);
      e.p = Math.max(0, e.p);
      e.luc = clamp(e.luc, 0, LUC_MAX);
      e.combos = combos;
      e.copy = R.copyOf(G, card);
      e.aura = R.auraOn(G, card).from;
      e.mark = d.mark || G.mark;
      e.groups = after;
      // cosa succederebbe chiudendo lo sguardo subito dopo
      const after2 = R.finalBars(G, played, e.r, e.p, G.combosDone.concat(combos));
      e.hide = after2.p >= FEAR_MAX && !G.hideUsed;
      e.explode = !e.hide && after2.r >= RAGE_MAX;
      e.win = e.t >= G.target;
      return e;
    },

    // Le carte si scelgono e si possono riprendere: tutto si risolve quando chiudi lo sguardo
    playCard(G, idx) {
      if (!R.canPlay(G, idx)) return null;
      const card = G.hand[idx];
      const d = def(card);
      const e = R.resolve(G, card);
      G.hand.splice(idx, 1);
      G.played.push(card);
      if (d.num) G.occhiate--;
      else if (d.free) G.freeUsed = true;
      else if (!e.combos.length) G.emoLeft--;
      if (G.covered === card.uid) G.covered = null;
      G.stats.cards++;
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
      if (d.special === 'gaze') R.rollGaze(G, G.gaze);
      card.grow = 0;
      R.fx('play', card, { before, after: e, combos: e.combos, mark: G.mark !== oldMark ? G.mark || 'none' : null });
      return e;
    },

    // Riprendi in mano una carta gia' giocata in questo turno: si riparte dall'inizio del turno e si rigiocano le altre
    unplay(G, uid) {
      if (G.mode !== 'play' || !G.snap || !G.played.some((c) => c.uid === uid)) return false;
      const all = new Map(G.hand.concat(G.played, G.drawPile, G.discard).map((c) => [c.uid, c]));
      const again = G.played.filter((c) => c.uid !== uid).map((c) => c.uid);
      const sn = G.snap;
      const saved = R.fxHandler;
      R.fxHandler = null;
      G.hand = sn.hand.map((u) => all.get(u)).filter(Boolean);
      G.hand.forEach((c, i) => { c.grow = sn.grow[i] || 0; });
      G.drawPile = sn.drawPile.map((u) => all.get(u)).filter(Boolean);
      G.emo = Object.assign({}, sn.emo);
      G.luc = sn.luc;
      G.mark = sn.mark;
      G.gaze = sn.gaze;
      G.covered = sn.covered;
      G.stats.cards = sn.cards;
      G.stats.combos = sn.combos;
      G.played = [];
      G.combosDone = [];
      G.lastCombos = [];
      G.occhiate = OCCHIATE;
      G.emoLeft = EMO_SLOTS;
      G.freeUsed = false;
      for (const u of again) {
        const i = G.hand.findIndex((c) => c.uid === u);
        if (i >= 0 && R.canPlay(G, i)) R.playCard(G, i);
      }
      R.fxHandler = saved;
      R.fx('unplay');
      return true;
    },

    // Rabbia e Paura alla conferma (alcuni legami agiscono solo se le carte giocate lo permettono)
    finalBars(G, played, r, p, combos) {
      let rr = r, pp = p;
      const fams = new Set((played || []).filter(isNum).map((c) => def(c).fam));
      for (const k of combos || []) {
        const cb = COMBOS[k];
        if (cb.need && cb.need.every((f) => fams.has(f)) && cb.rZero) rr = 0;
      }
      return { r: rr, p: pp };
    },
    // i legami con una condizione: e' soddisfatta dalle carte giocate?
    needMet(G, k, played) {
      const cb = COMBOS[k];
      if (!cb || !cb.need) return true;
      const fams = new Set((played || G.played).filter(isNum).map((c) => def(c).fam));
      return cb.need.every((f) => fams.has(f));
    },

    // Rabbia piena: esplode, ti colpisce forte e si sfoga
    explode(G) {
      const dmg = R.boomDmg(G);
      G.turnBoom = (G.turnBoom || 0) + dmg;
      G.luc = Math.max(0, G.luc - dmg);
      G.emo.r = 0;
      G.stats.explosions++;
      G.stats.damage += dmg;
      R.fx('explode', dmg);
    },
    // il colpo forte (la Pacca sulla spalla in mano lo attutisce)
    boomDmg(G) {
      const soft = (G.hand || []).reduce((m, c) => Math.max(m, def(c).aura && def(c).aura.attack ? -def(c).aura.attack : 0), 0);
      return Math.max(1, TUNE.boom - Math.max(soft, G.mark === 'fiducia' ? 2 : 0));
    },
    // turni che mancano al colpo (contando questo)
    tickOf(G, tu) { return TUNE.rageTick + Math.floor(((tu || G.turno || 1) - 1) / TUNE.impatient); },
    turnsToBoom(G) {
      let r = G.emo.r, n = 0, tu = G.turno || 1;
      while (r < RAGE_MAX && n < 20) { r += R.tickOf(G, tu); tu++; n++; }
      return Math.max(1, n);
    },
    // Paura piena: si nasconde, questo turno non attacca e nel turno dopo ti copre una carta
    hide(G) {
      G.hidden = true;
      G.hideUsed = true; // una volta per seduta
      G.coverNext = true;
      G.emo.p = 0;
      G.emo.r = 0; // si nasconde e la carica riparte da zero
      G.stats.hides++;
      R.fx('hide');
    },

    // Cosa succede chiudendo lo sguardo adesso: si nasconde, ti colpisce, piange o la Rabbia sale
    attackOf(G) {
      const fb = R.finalBars(G, G.played, G.emo.r, G.emo.p, G.combosDone);
      if (fb.p >= FEAR_MAX && !G.hideUsed) return { id: 'nascosto', dmg: 0 };
      if (fb.r >= RAGE_MAX) return { id: 'colpo', dmg: R.boomDmg(G), boom: true, now: true };
      if (G.emo.t >= G.target) return { id: 'osserva', dmg: 0, tick: 0 };
      const tick = R.tickOf(G);
      if (fb.r + tick >= RAGE_MAX) return { id: 'colpo', dmg: R.boomDmg(G), boom: true };
      return { id: 'osserva', dmg: 0, tick };
    },

    // cronologia: una riga per turno (carte giocate, punti fatti, cosa ha fatto l'occhio)
    logTurn(G, ev, dmg) {
      if (!G.log) G.log = [];
      G.log.push({ s: G.seduta, n: G.turno, ids: G.played.map((c) => c.id), pts: G.emo.t - ((G.turnStart && G.turnStart.t) || 0), combos: (G.combosDone || []).slice(), ev: ev || null, dmg: dmg || 0, mid: G.turnBoom || 0 });
      if (G.log.length > 40) G.log.splice(0, G.log.length - 40);
    },

    // Chiudi lo sguardo: tutto si risolve in un ordine fisso, al massimo un colpo per turno
    // 1) Paura piena (una volta per seduta): si nasconde, Rabbia e Paura a zero, niente colpo
    // 2) Rabbia piena: il colpo; se la Lucidita' finisce hai perso, anche con la Tristezza piena
    // 3) Tristezza piena: piange e vinci la seduta
    // 4) altrimenti la Rabbia sale da sola (e se si riempie, il colpo)
    endTurn(G) {
      if (G.mode !== 'play') return;
      const fb = R.finalBars(G, G.played, G.emo.r, G.emo.p, G.combosDone);
      G.emo.r = fb.r;
      let ev = null, dmg = 0;
      if (G.emo.p >= FEAR_MAX && !G.hideUsed) { R.hide(G); ev = 'hide'; }
      else if (G.emo.r >= RAGE_MAX) { dmg = R.boomDmg(G); R.explode(G); ev = 'boom'; }
      if (G.luc <= 0) { R.logTurn(G, ev, dmg); R.lose(G); return; }
      if (G.emo.t >= G.target) { R.win(G); return; }
      if (!ev) {
        G.emo.r = Math.min(RAGE_MAX, G.emo.r + R.tickOf(G));
        if (G.emo.r >= RAGE_MAX) { dmg = R.boomDmg(G); R.explode(G); ev = 'boom'; }
        else R.fx('attack', { id: 'osserva', dmg: 0, tick: R.tickOf(G) });
      }
      R.logTurn(G, ev, dmg);
      G.stats.turns++;
      if (G.luc <= 0) { R.lose(G); return; }
      // restano in mano i numeri non giocati (non quello fissato dall'occhio), le aure e la Lettera
      const keep = G.hand.filter((c) => c.uid !== G.gaze && (isNum(c) || def(c).keep || def(c).aura));
      for (const c of keep) if (def(c).keep) c.grow = (c.grow || 0) + 1;
      // Ritrovarsi: la foto torna in cima al mazzo, la ripeschi subito
      const back = [];
      for (const k of G.combosDone) { const id = COMBOS[k].back; const c = id && G.played.find((x) => x.id === id); if (c) back.push(c); }
      G.discard.push(...G.played.filter((c) => !back.includes(c)), ...G.hand.filter((c) => !keep.includes(c)));
      G.drawPile.push(...back);
      G.hand = keep;
      G.played = [];
      R.startTurn(G);
      R.fx('newTurn');
    },

    lose(G) {
      G.mode = 'lost';
      R.fx('lost');
    },

    win(G) {
      R.logTurn(G, 'win');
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
      R.unlockFor(G, G.seduta + 1);
      if (G.seduta + 1 >= FEATURES.shop) { G.mode = 'shop'; R.openShop(G); } else R.startSeduta(G, G.seduta + 1);
    },

    /* ---- Il negozio: due numeri (sempre piu' alti) e due emozioni ---- */
    makeShop(G) {
      const fams = G.fams || FAM_KEYS;
      const emos = shuffle(Object.keys(JOLLY).filter((id) => fams.includes(CARDS[id].fam))).slice(0, 2);
      const nums = [];
      const lo = Math.min(7, 3 + Math.floor(G.seduta / 3));
      const keys = Object.keys(NUM_FAM).filter((k) => fams.includes(NUM_FAM[k]));
      while (nums.length < 2) {
        const id = pick(keys) + Math.min(9, lo + Math.floor(rnd() * 4));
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
     GIOCATORE AUTOMATICO (per bilanciare: node strumenti/bilanciamento.js)
     Prova tutte le combinazioni di carte giocabili e sceglie la migliore.
     ======================================================================== */
  function clone(G) { return JSON.parse(JSON.stringify(G)); }
  function botScore(G0, G) {
    if (G.mode === 'won') return 1e6 + G.luc * 100;
    if (G.mode === 'lost') return -1e6;
    const need = Math.max(1, G0.target - G0.emo.t);
    const prog = Math.min(G.emo.t - G0.emo.t, need) / need;
    const a = R.attackOf(G);
    const lucAfter = G.luc - a.dmg;
    if (lucAfter <= 0) return -1e5;
    return prog * 100 - (G0.luc - lucAfter) * 9 * (LUC_MAX / (lucAfter + 2)) - G.emo.r * 3 + (G.hidden ? 4 : 0);
  }
  // tutte le sequenze di carte giocabili (al massimo 3 numeri + emozioni)
  function botTurn(G, naive) {
    const saved = R.fxHandler;
    R.fxHandler = null;
    let bestSeq = [];
    if (naive) {
      // gioca i numeri piu' alti e la prima emozione
      const order = G.hand.map((c, i) => i).sort((a, b) => (def(G.hand[b]).num || 0) - (def(G.hand[a]).num || 0));
      bestSeq = order.map((i) => G.hand[i].uid);
    } else {
      let bestS = -Infinity;
      const ids = G.hand.map((c) => c.uid);
      const n = ids.length;
      for (let m = 0; m < 1 << n; m++) {
        const seq = ids.filter((_, i) => m & (1 << i));
        if (seq.filter((u) => isNum(G.hand.find((c) => c.uid === u))).length > OCCHIATE) continue;
        const T = clone(G);
        let ok = true;
        for (const u of seq) {
          const i = T.hand.findIndex((c) => c.uid === u);
          if (i < 0 || T.mode !== 'play' || !R.canPlay(T, i)) { ok = false; break; }
          R.playCard(T, i);
        }
        if (!ok) continue;
        const s = botScore(G, T);
        if (s > bestS) { bestS = s; bestSeq = seq; }
      }
    }
    for (const u of bestSeq) {
      if (G.mode !== 'play') break;
      const i = G.hand.findIndex((c) => c.uid === u);
      if (i >= 0 && R.canPlay(G, i)) R.playCard(G, i);
    }
    R.fxHandler = saved;
    if (G.mode === 'play') R.endTurn(G);
  }
  const EMO_WANT = ['eco', 'lettera', 'carezza', 'promessa', 'silenzio', 'specchio', 'album', 'frecciata', 'sussurro', 'infanzia', 'foto', 'insulto', 'verita', 'diario', 'urlo', 'pacca', 'distrazione', 'ombra', 'respiro', 'ninna', 'bugia'];
  function cardWorth(id) {
    const d = CARDS[id];
    if (d.num) return d.num * { ricordi: 1, ferite: 1.2, ombre: 0.9, conforti: 0.6 }[d.fam];
    return 9 - EMO_WANT.indexOf(id) * 0.2;
  }
  function botShop(G, mode) {
    if (mode === 'none') return;
    if (G.luc <= 5) { const r = G.shop.findIndex((it) => it.type === 'rest'); if (r >= 0) R.buy(G, r); }
    const order = G.shop.map((_, i) => i).filter((i) => G.shop[i].type === 'card');
    if (mode === 'random') shuffle(order); else order.sort((a, b) => cardWorth(G.shop[b].card.id) - cardWorth(G.shop[a].card.id));
    for (const i of order) R.buy(G, i);
    if (mode !== 'random') {
      const weak = G.deck.slice().sort((a, b) => cardWorth(a.id) - cardWorth(b.id))[0];
      if (weak && cardWorth(weak.id) < 3) R.removeCard(G, weak.uid);
    }
  }
  function simulate(runs = 300, maxSed = 40, opts = {}) {
    const reached = [];
    const st = { explosions: 0, hides: 0, combos: 0, turns: 0 };
    const saved = R.fxHandler;
    R.fxHandler = null;
    for (let k = 0; k < runs; k++) {
      const G = R.newRun();
      if (opts.extra) for (const id of opts.extra) G.deck.push(mk(id));
      if (opts.extra) G.drawPile = shuffle(G.deck.slice()), G.hand = [], R.startTurn(G);
      let guard = 0;
      while (G.mode !== 'lost' && G.seduta < maxSed && guard++ < 5000) {
        if (G.mode === 'play') botTurn(G, opts.naive);
        else if (G.mode === 'won') { R.afterWin(G); if (G.mode === 'shop') { botShop(G, opts.shop || 'smart'); R.leaveShop(G); } }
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
      reach10: +(reached.filter((x) => x >= 10).length / runs).toFixed(2),
      explosionsPerRun: per(st.explosions), hidesPerRun: per(st.hides), combosPerRun: per(st.combos), turnsPerRun: per(st.turns) };
  }

  const API = {
    R, CARDS, FAM, FAM_KEYS, EMO, COMBOS, COMBO_KEYS, MARKS, ATTACKS, LENSES, LENS_LOCK, EYES, EYE_ORDER, FEATURES,
    HAND, HAND_CAP, OCCHIATE, EMO_SLOTS, EMO_MAX, LUC_MAX, RAGE_MAX, FEAR_MAX, EXPLODE_DMG, MAX_LEVEL, STARTER, TUNE, UNLOCKS, START_FAMS,
    targetFor, mk, def, isNum, isEmo, JOLLY, NUM_FAM, pick, shuffle, clamp, simulate, setRandom(f) { rnd = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.SguardoRegole = API;
})(typeof window !== 'undefined' ? window : this);
