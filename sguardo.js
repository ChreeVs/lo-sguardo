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
     DATI E REGOLE: stanno in sguardo-regole.js (le emozioni dell'occhio)
     ======================================================================== */
  const S = window.SguardoRegole;
  const { R, CARDS, FAM, MARKS, MARK_KEYS, MARK_MAX, LENSES, LENS_LOCK, EYES, EYE_ORDER, BOSSES, INTENTS, EVENTS, GIFTS,
    FEATURES, BATTITI, MAX_LEVEL, LENS_SLOTS, mk, def } = S;

  // Novita': ogni regola si spiega una volta, quando entra in gioco
  const NEWS = {
    shop: {
      title: 'L\'Ottico',
      text: 'Ogni seduta vinta ti da\' <b>lacrime</b> (di piu\' se avanzi battiti). Tra una seduta e l\'altra le spendi dall\'Ottico: carte nuove, e una carta da dimenticare. Passa sopra una carta per leggere cosa fa.'
    },
    intent: {
      title: 'Le intenzioni',
      text: 'Da ora a ogni battito l\'occhio <b>annuncia cosa fara\'</b>: lo leggi sotto le barre. A volte e\' una <b>minaccia</b> (meno occhiate, una famiglia che odia, una carta rubata, niente segni), a volte un\'<b>occasione</b> (piange di piu\', oppure i segni consumati valgono il doppio).'
    },
    noia: {
      title: 'La noia',
      text: 'Se in un battito l\'occhio <b>piange troppo poco</b>, si annoia, ride di te e la Tristezza <b>scende</b> un po\'.'
    },
    lenses: {
      title: 'Le lenti',
      text: 'L\'Ottico ora vende <b>lenti</b>: bonus permanenti che restano con te per tutta la partita. Ne puoi portare 3, e all\'Ottico puoi comprare altri posti con le lacrime, fino a 5.'
    },
    special: {
      title: 'Carte speciali',
      text: 'All\'Ottico compaiono le carte <b>speciali</b>: lo <b>Specchio</b> raddoppia il segno piu\' forte, la <b>Lacrima</b> aggiunge un segno di ogni tipo, il <b>Battito</b> ti da\' una mano nuova senza usare occhiate.'
    },
    skip: {
      title: 'Il ciclo dello sguardo',
      text: 'Le sedute vanno a cicli di 4: <b>distratto</b> (soglia bassa), <b>attento</b>, <b>fisso</b> (soglia alta, e arriva gia\' irritato) e, dalla seduta 8, un <b>occhio speciale</b>. Le sedute distratte e attente si possono <b>saltare</b>: non le giochi, ricevi subito un premio e passi lo stesso dall\'Ottico.'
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
  // Nome della famiglia per le frasi ("i tuoi Ricordi")
  const famName = (f) => (FAM[f] ? FAM[f].name : '');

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
    // l'espressione segue l'emozione che domina
    const sad = R.progress(G);
    const rage = G.emo.r / R.rageMax(G);
    const fear = G.emo.p / R.fearMax(G);
    if (rage >= 0.8) return 'furia';
    if (sad >= 0.75) return 'piange';
    if (rage >= 0.5) return 'arrabbiato';
    if (fear >= 0.5 || R.fragile(G)) return 'paura';
    if (fear >= 0.3 || sad >= 0.45) return 'nervoso';
    if (sad < 0.15 && G.battiti === G.maxBattiti) return 'allegro';
    return 'fissa';
  }
  // Paura: la carta sotto il mouse basterebbe a farlo piangere
  let fearOn = false;
  function lethalNow() {
    if (!G || G.mode !== 'play' || cinema || busy || discardMode || R.hidden(G)) return false;
    const c = hoverIdx >= 0 ? G.hand[hoverIdx] : null;
    if (!c || !R.canPlay(G, hoverIdx) || def(c).reshuffle) return false;
    return G.emo.t + R.effectOf(G, c).t >= G.target;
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
    const color = G && G.intent && G.intent.fam ? famName(G.intent.fam).toLowerCase() : null;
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

  // Colore e simbolo della carta: quelli della sua famiglia
  function cardColor(card) { return FAM[def(card).fam].k; }
  function cardSym(card) { return FAM[def(card).fam].sym; }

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

  /* ---- Le carte: un nome e cosa fa, a simboli. Niente numeri. ----
     ~ tristezza  ! rabbia  ? paura  (un trattino davanti: la calma)
     o Nostalgia  x Ferito  * Inquieto  (un + davanti: il segno che lascia) */
  const CW = 13; // larghezza interna della carta
  function pips(n, ch) { return n > 0 ? ch.repeat(n) : n < 0 ? '-' + ch.repeat(-n) : ''; }
  function wrapWords(text, w) {
    const out = [];
    let line = '';
    for (const word of String(text).split(' ')) {
      if (line && (line + ' ' + word).length > w) { out.push(line); line = word; } else line = line ? line + ' ' + word : word;
    }
    if (line) out.push(line);
    return out;
  }
  // Cosa fa la carta, a simboli, su due righe
  function cardSigns(d) {
    const parts = [pips(d.t || 0, '~'), pips(d.r || 0, '!'), pips(d.p || 0, '?')];
    for (const k of MARK_KEYS) if (d.add && d.add[k]) parts.push('+' + MARKS[k].sym.repeat(d.add[k]));
    if (d.rule) parts.push(d.rule);
    return wrapWords(parts.filter(Boolean).join(' '), CW - 2).slice(0, 2);
  }
  function cardArt(card) {
    const d = def(card);
    const st = cardStyle();
    const e = edges(CW, !!d.curse || d.fam === 'x', st);
    const pad = (s) => (s.length > CW ? s.slice(0, CW) : s + ' '.repeat(CW - s.length));
    const name = wrapWords(d.name.toUpperCase(), CW - 2).slice(0, 2);
    while (name.length < 2) name.push('');
    const signs = cardSigns(d);
    while (signs.length < 2) signs.push('');
    const head = `${FAM[d.fam].sym} ${(d.curse ? t('card.cursed', null, 'maledetta') : FAM[d.fam].name).toUpperCase()}`;
    const rows = [head, '', ...name, '', ...signs];
    return [e.top, ...rows.map((r) => `${e.l}${pad(' ' + r)}${e.r}`), e.bot].join('\n');
  }
  // Dorso della carta (quando la peschi si gira)
  function backArt() {
    const st = cardStyle();
    const e = edges(CW, false, st);
    const mid = ['.-.-.-.-.-.-.', '-.-.-.-.-.-.-', '    .---.    ', '   ( (@) )   ', "    '---'    ", '-.-.-.-.-.-.-', '.-.-.-.-.-.-.'];
    return [e.top, ...mid.map((m) => e.l + m + e.r), e.bot].join('\n');
  }

  function cardDesc(card) { return def(card).desc; }

  const cardRegistry = new Map();
  function cardHtml(card, opts = {}) {
    if (card && card.uid != null) cardRegistry.set(card.uid, card);
    const d = def(card);
    const extra = Array.isArray(opts.cls) ? opts.cls : [opts.cls || ''];
    const cls = ['card', 'k-' + cardColor(card)].concat(d.fam === 'x' ? ['fx'] : [], d.curse ? ['curse'] : [], extra).filter(Boolean).join(' ');
    const note = opts.note === true ? d.name : opts.note;
    const style = opts.style ? ` style="${opts.style}"` : '';
    return `<div class="${cls}"${style} ${opts.data || ''} data-cid="${card.uid}">${opts.preview !== undefined ? `<div class="pv">${esc(opts.preview)}</div>` : ''}<pre>${esc(cardArt(card))}</pre>${note ? `<div class="note">${esc(note)}</div>` : ''}</div>`;
  }

  // Carta giocata in questo battito: piccola, col nome e quanto ha fatto piangere
  function playedArt(card, gain) {
    const d = def(card);
    const e = edges(9, d.fam === 'x' || !!d.curse);
    const words = wrapWords(d.name.toUpperCase(), 9);
    const l1 = (words[0] || '').slice(0, 9).padEnd(9);
    const l2 = (words[1] || '').slice(0, 9).padEnd(9);
    const tears = gain > 0 ? '~'.repeat(Math.min(gain, 9)) : '.';
    return [e.top, `${e.l}${l1}${e.r}`, `${e.l}${l2}${e.r}`, `${e.l}${tears.padEnd(9)}${e.r}`, e.bot].join('\n');
  }

  // Barra di un'emozione: piena, anteprima (=) o quello che la carta toglierebbe (barrato)
  function barHtml(val, max, ghost, cls, w = 30, half = false) {
    const cell = (x) => Math.round(clamp(x / max, 0, 1) * w);
    const now = cell(val);
    const next = cell(Math.max(0, val + ghost));
    const mid = half ? Math.round(w / 2) : -1;
    let html = '[';
    for (let i = 0; i < w; i++) {
      if (i === mid) html += '<i class="half">|</i>';
      if (i < Math.min(now, next)) html += `<b class="${cls}">#</b>`;
      else if (i < next) html += '<b class="ghost">=</b>';
      else if (i < now) html += '<s class="gone">#</s>';
      else html += '<i>.</i>';
    }
    return html + ']';
  }

  // Ogni lente ha il suo disegno e il suo colore (13 x 5)
  const LENS_ART = {
    lenteC: ['   .-----.   ', "  /  o o  \\  ", ' |  o O o  | ', "  \\  o o  /  ", "   '-----'   ", 'k-c'],
    lenteA: ['   .-----.   ', "  /  ^ ^  \\  ", ' |  ^ A ^  | ', "  \\  ^ ^  /  ", "   '-----'   ", 'k-a'],
    lenteV: ['   .-----.   ', "  /  * *  \\  ", ' |  * V *  | ', "  \\  * *  /  ", "   '-----'   ", 'k-v'],
    monocolo: ['    .---.    ', '   ( ~ ~ )   ', "    '---'\\   ", '          \\  ', '           o ', 'k-x'],
    spessa: ['  .=======.  ', ' ((  o->~  )) ', ' ((  ( )  )) ', ' ((       )) ', "  '======='  ", 'k-o'],
    prisma: ['      ^      ', '     / \\     ', '    /   \\ -o-', '   /     \\-x-', '  /_______\\-*', 'k-v'],
    sole: [' ____   ____ ', '|####|-|####|', '|####| |####|', " '--'   '--' ", '   ~ zzz ~   ', 'k-a'],
    bifocale: ['   .-----.   ', '  /  (o)  \\  ', ' |---------| ', '  \\  (o)  /  ', "   '-----'   ", 'k-c'],
    graffiata: ['   .-----.   ', '  /  \\ |  \\  ', ' |  o-+-x  | ', '  \\  / *  /  ', "   '-----'   ", 'k-r'],
    terzo: ['     .-.     ', '    ( @ )    ', "  .-'-'-'-.  ", ' ( o     o ) ', "  '-------'  ", 'k-v'],
    contatto: ['   _______   ', '  /       \\  ', ' (  o o o  ) ', '  \\_______/  ', '   occhiata  ', 'k-c'],
    caleidoscopio: ['   .-----.   ', '  / o ^ * \\  ', ' | * o ^ x | ', '  \\ ^ * o /  ', "   '-----'   ", 'k-v'],
    appannata: ['   .-----.   ', '  /:::::::\\  ', ' |:: ? ? ::| ', '  \\:::::::/  ', "   '-----'   ", 'k-x'],
    ciglia: ['  \\ | | | /  ', '   .-----.   ', '  (  ( )  )  ', "   '-----'   ", '    carta    ', 'k-c'],
    lacrimale: ['   .-----.   ', '  /   ~   \\  ', ' |   ~ ~   | ', '  \\  ~~~  /  ', "   '-----'   ", 'k-c'],
    incisa: ['   .-----.   ', '  /  ===  \\  ', ' | = o x = | ', '  \\  ===  /  ', "   '-----'   ", 'k-a'],
    vetro: ['   .-----.   ', '  /  ~ !  \\  ', ' |  ( @ )  | ', '  \\  /.\\  /  ', "   '-----'   ", 'k-r'],
    insanguinata: ['   .-----.   ', '  / ~/~\\~ \\  ', ' |~( + )~ | ', '  \\ ~\\~/~ /  ', "   '--,--'   ", 'k-r'],
    crepata: ['   .--.--.   ', '  /  /|\\  \\  ', ' | -+-+-+- | ', '  \\  \\|/  /  ', "   '--'--'   ", 'k-r'],
    nero: ['    .---.    ', '   (#~~~#)   ', "    '---'\\   ", '          \\  ', '          .  ', 'k-r'],
    pesante: ['   .=====.   ', '  ((  ( )  ))', ' ((  ( )  ))', '  ((  ( )  ))', "   '====='   ", 'k-r']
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
    renderMarks();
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
    let looks = '';
    for (let i = 0; i < G.occhiate; i++) looks += '<b>o</b>';
    box.className = 'beats-big' + (last ? ' last' : '');
    box.innerHTML = `<span class="bb-label">${t(last ? 'beats.last' : 'beats.left', { n: G.battiti })}</span><span class="bb-pips${max >= 5 ? ' many' : ''}">${pips}</span>
      <span class="bb-label">${t('looks.left', null, 'occhiate')}</span><span class="bb-looks">${looks || '<i>-</i>'}</span>`;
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
    return it[field].replace(/\{f\}/g, G.intent.fam ? famName(G.intent.fam) : '').replace(/\{card\}/g, card ? def(card).name : '');
  }
  function eventDesc(G) {
    const ev = G && G.event ? EVENTS[G.event.id] : null;
    return ev ? ev.desc : '';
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

  // Anteprima: cosa farebbe la carta sotto il mouse (le barre la mostrano con =)
  function previewEff() {
    if (!G || G.mode !== 'play' || hoverIdx < 0 || busy || discardMode || R.hidden(G)) return null;
    const c = G.hand[hoverIdx];
    if (!c || !R.canPlay(G, hoverIdx) || def(c).reshuffle) return null;
    return R.effectOf(G, c);
  }

  // Le tre emozioni dell'occhio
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
    const pv = previewEff();
    const g = (k) => (pv ? pv[k] : 0);
    const hide = R.hidden(G);
    const rm = R.rageMax(G);
    const fm = R.fearMax(G);
    const state = (k) => {
      if (k === 'r') return G.emo.r + g('r') >= rm ? `<b class="k-r warn">${t('emo.r.boom', null, 'esplode!')}</b>` : R.closed(G) ? `<span class="k-r">${t('emo.r.closed', null, 'si chiude a riccio')}</span>` : `<i>${t('emo.r.note', null, 'piena: esplode')}</i>`;
      return G.emo.p + g('p') >= fm && G.boss !== 'rettile' ? `<b class="k-v warn">${t('emo.p.boom', null, 'chiude l\'occhio!')}</b>` : R.fragile(G) ? `<span class="k-v">${t('emo.p.fragile', null, 'e\' fragile')}</span>` : `<i>${t('emo.p.note', null, 'piena: chiude l\'occhio')}</i>`;
    };
    const tLine = hide ? `[${'?'.repeat(30)}]` : barHtml(G.emo.t, G.target, g('t'), 'k-t');
    el.bar.innerHTML = `
      <div class="emo emo-t"><span class="emo-n k-t">${esc(EMO_NAME.t())}</span><pre>${tLine}</pre><span class="emo-s">${t('emo.t.note', null, 'piena: piange')}</span></div>
      <div class="emo emo-r"><span class="emo-n k-r">${esc(EMO_NAME.r())}</span><pre>${hide ? `[${'?'.repeat(30)}]` : barHtml(G.emo.r, rm, g('r'), 'k-r', 30, true)}</pre><span class="emo-s">${state('r')}</span></div>
      <div class="emo emo-p"><span class="emo-n k-v">${esc(EMO_NAME.p())}</span><pre>${hide ? `[${'?'.repeat(30)}]` : barHtml(G.emo.p, fm, g('p'), 'k-v', 30, true)}</pre><span class="emo-s">${state('p')}</span></div>`;
    const chips = [cycleHtml()];
    if (G.boss) chips.push(`<span class="k-o">[${esc(BOSSES[G.boss].desc)}${G.boss === 'ciclope' && G.bossFam ? ` (${esc(famName(G.bossFam))})` : ''}]</span>`);
    if (G.eye === 'geloso' && G.jealousOf) chips.push(`<span class="k-v">${t('eyes.jealous', { f: esc(famName(G.jealousOf)) }, 'geloso dei tuoi ' + famName(G.jealousOf))}</span>`);
    el.rules.innerHTML = chips.join(' ');
  }
  const EMO_NAME = { t: () => t('emo.t', null, 'Tristezza'), r: () => t('emo.r', null, 'Rabbia'), p: () => t('emo.p', null, 'Paura') };

  // I segni sull'occhio (al posto dello sguardo sui colori)
  function renderMarks() {
    const box = $('s-marks');
    if (!box) return;
    if (!G || G.mode !== 'play') { box.innerHTML = ''; return; }
    const pv = previewEff();
    box.innerHTML = MARK_KEYS.map((k) => {
      const m = MARKS[k];
      const now = G.marks[k];
      let after = now;
      if (pv) after = clamp((pv.set[k] != null ? pv.set[k] : now) + (pv.add[k] || 0), 0, MARK_MAX);
      let p = '';
      for (let i = 0; i < Math.max(now, after); i++) {
        if (i < Math.min(now, after)) p += `<b>${m.sym}</b>`;
        else if (i < after) p += `<b class="ghost">${m.sym}</b>`;
        else p += `<s class="gone">${m.sym}</s>`;
      }
      const hide = R.hidden(G);
      return `<div class="mark mark-${k} ${now || after ? 'on' : ''}" data-tip="${esc(m.name)}: ${esc(m.desc)}" tabindex="0"><span class="mark-n">${esc(m.name)}</span> <span class="mark-p">${hide ? '?' : p || '<i>-</i>'}</span></div>`;
    }).join('');
  }

  // Le carte gia' giocate in questo battito
  function renderRow() {
    if (!G || G.mode !== 'play') { el.row.innerHTML = ''; el.rowInfo.textContent = ''; return; }
    const gains = G.playedGains || [];
    el.row.innerHTML = G.played.map((c, i) => `<div class="slot k-${cardColor(c)} staged" data-cid="${c.uid}"><pre>${esc(playedArt(c, R.hidden(G) ? 0 : gains[i] || 0))}</pre></div>`).join('');
    el.rowInfo.innerHTML = G.played.length
      ? t('row.played', { n: G.played.length }, 'giocate in questo battito')
      : t('row.none', null, 'Gioca fino a tre carte: agiscono subito. Poi chiudi lo sguardo.');
  }

  // Scheda della carta: compare subito accanto alla carta sotto il mouse
  function cardTipHtml(c, inHand) {
    const d = def(c);
    let html = `<div class="tip-name k-${cardColor(c)}">${esc(d.name)}${d.curse ? ` <span class="k-r">${t('curse.tag')}</span>` : ''}</div>`;
    html += `<div class="tip-fx">${esc(d.desc)}</div>`;
    html += `<div class="tip-ex muted">${esc(FAM[d.fam].name)} :: ${esc(FAM[d.fam].desc)}</div>`;
    if (inHand && G && G.mode === 'play' && !R.hidden(G)) {
      const parts = [];
      if (d.reshuffle) parts.push(esc(t('hand.newhand')));
      else {
        const e = R.effectOf(G, c);
        if (e.t > 0) parts.push(`<b class="k-t">${'~'.repeat(Math.min(e.t, 40))}</b>`);
        if (e.r) parts.push(`<b class="k-r">${pips(e.r, '!')}</b>`);
        if (e.p) parts.push(`<b class="k-v">${pips(e.p, '?')}</b>`);
        for (const k of MARK_KEYS) {
          if (e.set[k] != null && G.marks[k] > 0) parts.push(`<span class="muted">${esc(MARKS[k].name)}:</span> <s>${MARKS[k].sym.repeat(G.marks[k])}</s>`);
          if (e.add[k] > 0) parts.push(`+${MARKS[k].sym.repeat(e.add[k])}`);
        }
        if (!parts.length) parts.push(`<span class="muted">${esc(t('tip.nothing', null, 'adesso non fa niente'))}</span>`);
        for (const n of e.notes) parts.push(`<span class="muted">${esc(t(n, null, n))}</span>`);
      }
      html += `<div class="tip-pts"><i>${esc(t('tip.now'))}</i> ${parts.join(' &middot; ')}</div>`;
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
    const x = r.left + r.width / 2 - tw / 2;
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

  let prevHand = new Set();
  function renderHand() {
    const playing = G && G.mode === 'play';
    el.end.disabled = !playing || busy || discardMode;
    renderDiscard();
    if (!playing) { el.hand.innerHTML = ''; el.piles.textContent = ''; return; }
    const tutCards = tut.active ? tut.allowed() : null;
    let fresh = 0;
    el.hand.innerHTML = G.hand.map((c, i) => {
      const d = def(c);
      const drawn = !prevHand.has(c.uid);
      const ok = R.canPlay(G, i) && !busy && (!tutCards || tutCards.includes(c.uid));
      const cls = [ok ? '' : 'dim', tutCards && tutCards.includes(c.uid) ? 'tut-target' : ''];
      let preview = '';
      if (d.reshuffle) preview = t('hand.newhand');
      else if (!R.hidden(G)) {
        const e = R.effectOf(G, c);
        preview = e.t > 0 ? '~'.repeat(Math.min(e.t, 12)) + (e.t > 12 ? '+' : '') : '';
        if (e.uses > 0) cls.push('chain');
        if (G.emo.t + e.t >= G.target) cls.push('gazed');
      }
      if (discardMode) { cls.length = 0; cls.push(marked.includes(c.uid) ? 'marked' : 'markable'); }
      const half = Math.max(1, (G.hand.length - 1) / 2);
      const off = i - (G.hand.length - 1) / 2;
      const rot = off * Math.min(4, 9 / half);
      const dy = off * off * Math.min(3, 12 / (half * half));
      let fan = `--rot:${rot.toFixed(1)}deg;--dy:${dy.toFixed(1)}px`;
      if (drawn) { cls.push('drawn'); fan += `;--fd:${(fresh++ * 0.07).toFixed(2)}s`; }
      return cardHtml(c, { cls, style: fan, data: `data-hand="${i}"`, preview: `${i + 1}: ${preview}` });
    }).join('');
    prevHand = new Set(G.hand.map((c) => c.uid));
    // la carta mostra il dorso, si gira a meta' animazione
    const back = backArt();
    el.hand.querySelectorAll('.card.drawn').forEach((n) => {
      const pre = n.querySelector('pre');
      if (!pre) return;
      const front = pre.textContent;
      const delay = parseFloat(n.style.getPropertyValue('--fd')) * 1000 || 0;
      pre.textContent = back;
      pre.classList.add('back');
      setTimeout(() => { pre.textContent = front; pre.classList.remove('back'); }, delay + 210);
    });
    const first = el.hand.firstElementChild;
    if (first) {
      const n = G.hand.length;
      const need = n * (first.offsetWidth + 8);
      const avail = (el.hand.parentElement || el.hand).clientWidth - 24;
      el.hand.style.setProperty('--ov', need > avail && n > 1 ? `${((avail - need) / (n - 1) / 2).toFixed(1)}px` : '0px');
    }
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
  const BUILD = '2026-12-11-emozioni';
  function deckInfo() {
    const ids = {};
    for (const c of G.deck) ids[c.id] = (ids[c.id] || 0) + 1;
    return { carte: G.deck.length, carte_per_tipo: ids };
  }
  function sedutaInfo() {
    return {
      tier: R.tier(G.seduta), boss: G.boss || null, soglia: G.target,
      tristezza: G.emo.t, rabbia: G.emo.r, paura: G.emo.p, segni: Object.assign({}, G.marks),
      pianti: (G.sedHits || []).slice(0, 12), battiti: G.maxBattiti, scarti_rimasti: G.discards,
      oneshot: !!G.oneShot, lenti: G.lenses.slice(), lacrime: G.lacrime, mazzo: deckInfo(),
      saltate: G.stats.skipped || 0, miglior_pianto: G.stats.bestHit || 0,
      esplosioni: G.stats.explosions || 0, palpebre: G.stats.closes || 0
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
          ? cardHtml(it.card, { cls: 'static', note: def(it.card).desc })
          : `<div class="lens"><pre class="${lensArt(it.lens).cls}">${esc(lensArt(it.lens).art)}</pre><b>${LENSES[it.lens].name}</b><div class="note">${LENSES[it.lens].desc}</div></div>`;
        const cursed = it.curse || (it.type === 'lens' && LENSES[it.lens].curse);
        return `<div class="shop-item ${it.sold ? 'sold' : ''} ${cursed ? 'curse' : ''}">${cursed ? `<div class="curse-tag">${t('curse.tag')}</div>` : ''}${body}
          <button class="ab" type="button" data-buy="${i}" ${can ? '' : 'disabled'}>${it.sold ? t('shop.sold') : `~${it.price}`}</button></div>`;
      }).join('');
      const canRemove = !G.removedThisShop && G.lacrime >= 2 && G.deck.length > 6;
      b.innerHTML = `<h2>${t('shop.title')}</h2>
        <p>${t('shop.text2', { l: G.lacrime }, `Hai <b class="k-c">~${G.lacrime}</b> lacrime da spendere.`)}</p>
        <div class="row-c">${items}</div>
        <div class="btn-row">${R.slotPrice(G) != null && G.seduta + 1 >= FEATURES.lenses ? btn('lens-slot', t('shop.slot', { n: R.slotPrice(G), a: G.lensSlots || LENS_SLOTS, b: (G.lensSlots || LENS_SLOTS) + 1 }), false, G.lacrime < R.slotPrice(G)) : ''}${btn('reroll', t('shop.reroll', { n: G.rerollCost }), false, G.lacrime < G.rerollCost)}${btn('remove', t('shop.remove'), false, !canRemove)}${btn('leave', t('common.next'), true)}</div>`;
    } else if (kind === 'remove') {
      const order = (c) => ['ricordi', 'ferite', 'conforti', 'ombre', 'x'].indexOf(def(c).fam);
      b.innerHTML = `<h2>${t('remove.title')}</h2><p class="muted">${t('remove.text')}</p>
        <div class="row-c">${G.deck.slice().sort((x, y) => order(x) - order(y)).map((c) => {
          const cost = R.removeCost(c);
          return cardHtml(c, { cls: 'static pick' + (G.lacrime < cost ? ' dim' : ''), note: cost > 2 ? `~${cost}` : '', data: `data-remove="${c.uid}"` });
        }).join('')}</div>
        <div class="btn-row">${btn('back', t('common.back'))}</div>`;
    } else if (kind === 'deck') {
      const order = (c) => ['ricordi', 'ferite', 'conforti', 'ombre', 'x'].indexOf(def(c).fam);
      b.innerHTML = `<h2>${t('deck.title')}</h2><p class="muted">${t('deck.count', { n: G.deck.length })}</p>
        <div class="row-c">${G.deck.slice().sort((x, y) => order(x) - order(y)).map((c) => cardHtml(c, { cls: 'static' })).join('')}</div>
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
        <p>${t('lost.text', { s: G.seduta, m: Math.max(0, G.target - G.emo.t), r: rec })}<br>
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
      const fams = ['ricordi', 'ferite', 'conforti', 'ombre', 'x'];
      const cards = fams.map((f) => {
        const ids = Object.keys(CARDS).filter((id) => CARDS[id].fam === f && !CARDS[id].curse);
        return `<h3>&gt; ${esc(FAM[f].sym)} ${esc(FAM[f].name)} <span class="muted">:: ${esc(FAM[f].desc)}</span></h3>` + ids.map((id) => {
          const d = CARDS[id];
          const when = d.from >= 99 ? t('cat.starter', null, 'nel mazzo iniziale') : t('cat.from', { n: Math.max(d.from, FEATURES.shop) });
          return `<div class="cat-item">${cardHtml(mk(id), { cls: 'static' })}<div class="cat-text"><b>${esc(d.name)}</b> <span class="muted">(${when})</span><br>${esc(d.desc)}</div></div>`;
        }).join('');
      }).join('');
      const curses = Object.keys(CARDS).filter((id) => CARDS[id].curse).map((id) =>
        `<div class="cat-item">${cardHtml(mk(id), { cls: 'static' })}<div class="cat-text"><b class="k-r">${esc(CARDS[id].name)}</b> <i class="k-r">${t('curse.tag')}</i><br>${esc(CARDS[id].desc)}</div></div>`).join('');
      const marks = MARK_KEYS.map((k) => `<div class="cat-lens"><b class="mark-${k}">${MARKS[k].sym} ${esc(MARKS[k].name)}</b> :: ${esc(MARKS[k].desc)}</div>`).join('');
      const open = unlockedLenses();
      const lens = Object.keys(LENSES).map((k) => {
        const locked = LENS_LOCK[k] && !open.includes(k);
        if (LENSES[k].curse) return `<div class="cat-lens curse"><b class="k-r">(x) ${esc(LENSES[k].name)}</b> <i class="k-r">${t('curse.tag')}</i> :: ${esc(LENSES[k].desc)}</div>`;
        return `<div class="cat-lens ${locked ? 'locked' : ''}"><b class="${locked ? 'muted' : 'k-c'}">${locked ? '[-]' : '(o)'} ${esc(LENSES[k].name)}</b> :: ${esc(LENSES[k].desc)}${locked ? ` <i class="k-a">${t('cat.lensLock', { a: t('ach.n.' + LENS_LOCK[k]) })}</i>` : ''}</div>`;
      }).join('');
      b.innerHTML = `<h2>${t('cat.title')}</h2><div class="catalog">
        <p>${t('cat.signs', null, 'Sulle carte: <b class="k-t">~</b> tristezza, <b class="k-r">!</b> rabbia, <b class="k-v">?</b> paura (un trattino davanti vuol dire che la calma). <b>+o</b> <b>+x</b> <b>+*</b> sono i segni che la carta lascia sull\'occhio. La freccia vuol dire che la carta trasforma qualcosa: <b>o -&gt; ~~</b> consuma la Nostalgia e ogni segno diventa due lacrime.')}</p>
        <h3>&gt; ${t('cat.h.marks', null, 'I segni sull\'occhio')}</h3>${marks}
        ${cards}
        <h3>&gt; ${t('cat.h.curse', null, 'Carte maledette')}</h3>${curses}
        <h3>&gt; ${t('cat.h.lens')}</h3>${lens}
      </div><div class="btn-row">${btn('back', t('common.close'), true)}</div>`;
    } else if (kind === 'guide') {
      const sd = G ? G.seduta : 1;
      const line = (f, html) => (sd >= FEATURES[f] ? `<p>${html}</p>` : `<p class="locked">${t('guide.locked', { n: FEATURES[f] })}</p>`);
      b.innerHTML = `<h2>${t('guide.title')}</h2><div class="guide">
        <h3>&gt; ${t('g2.h.goal', null, 'Lo scopo')}</h3>
        <p>${t('g2.goal', null, 'L\'occhio non ha una barra della vita: ha tre emozioni. Devi <b class="k-t">farlo piangere</b>: riempi la Tristezza prima che finiscano i battiti.')}</p>
        <h3>&gt; ${t('g2.h.beat', null, 'Il battito')}</h3>
        <p>${t('g2.beat', null, 'A ogni battito hai <b>tre occhiate</b>: giochi fino a tre carte, e ognuna agisce subito. Poi <b>chiudi lo sguardo</b> (spazio) e arriva il battito dopo. L\'ordine delle carte non conta: conta come prepari l\'occhio.')}</p>
        <h3>&gt; ${t('g2.h.emo', null, 'Rabbia e Paura')}</h3>
        <p>${t('g2.emo', null, '<b class="k-r">Rabbia</b>: oltre meta\' barra l\'occhio <b>si chiude a riccio</b> e piange meno. Piena, <b>esplode</b>: butta via la tua mano, smette un po\' di piangere e perde i segni Ferito.<br><b class="k-v">Paura</b>: oltre meta\' barra l\'occhio e\' <b>fragile</b> e piange di piu\'. Piena, <b>chiude la palpebra</b>: perdi un battito e i segni Inquieto.<br>A ogni battito la Rabbia scende di poco e la Paura di piu\'.')}</p>
        <h3>&gt; ${t('g2.h.marks', null, 'I segni e le combo')}</h3>
        <p>${t('g2.marks', null, 'Le carte lasciano <b>segni</b> sull\'occhio che restano per tutta la seduta: <b class="k-c">o Nostalgia</b>, <b class="k-r">x Ferito</b>, <b class="k-v">* Inquieto</b>. Altre carte li <b>sfruttano</b> (piangono di piu\' per ogni segno), li <b>consumano</b> (ogni segno diventa lacrime) o li <b>trasformano</b>. Esempi: Vecchia foto e poi Album di famiglia; Insulto e poi Verita\' scomoda; Carezza trasforma le ferite in nostalgia; Bugia trasforma la rabbia in paura. Le ferite bruciano: a fine battito ogni due segni Ferito fanno salire la Rabbia.')}</p>
        <h3>&gt; ${t('g2.h.read', null, 'Leggere le carte')}</h3>
        <p>${t('cat.signs', null, 'Sulle carte: ~ tristezza, ! rabbia, ? paura.')} ${t('g2.read', null, 'Passa sopra una carta: la scheda dice cosa farebbe <b>adesso</b>, e le barre lo mostrano con <b>=</b>.')}</p>
        <h3>&gt; ${t('guide.h.shop')}</h3>${line('shop', NEWS.shop.text)}
        <h3>&gt; ${t('guide.h.intent')}</h3>${line('intent', NEWS.intent.text)}
        <h3>&gt; ${t('guide.h.discard')}</h3><p>${t('guide.discard')}</p>
        <h3>&gt; ${t('guide.h.noia')}</h3>${line('noia', NEWS.noia.text)}
        <h3>&gt; ${t('guide.h.lenses')}</h3>${line('lenses', NEWS.lenses.text)}
        <h3>&gt; ${t('guide.h.special')}</h3>${line('special', NEWS.special.text)}
        <h3>&gt; ${t('guide.h.curse')}</h3>${line('curse', NEWS.curse.text)}
        <h3>&gt; ${t('guide.h.boss')}</h3>${line('boss', NEWS.boss.text)}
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
      { text: 'Questo occhio ti giudica. Non ha una barra della vita: ha <b>tre emozioni</b>. Devi <b>farlo piangere</b>: riempi la Tristezza prima che finiscano i <b>4 battiti</b>.', target: '#progress', button: true, say: 'first' },
      { text: 'Gioca il <b>Ricordo sbiadito</b> evidenziato: fa piangere un po\' e lascia un segno di <b>Nostalgia</b> (o) sull\'occhio. Le carte agiscono subito.', target: '#hand', wait: 'card', cards: (g) => g.hand.filter((c) => c.id === 'sbiadito').map((c) => c.uid) },
      { text: 'I segni restano per tutta la seduta. Ora il <b>Ricordo d\'infanzia</b>: piange di piu\' per ogni Nostalgia. Le combo nascono cosi\'.', target: '#hand', wait: 'card', cards: (g) => g.hand.filter((c) => c.id === 'infanzia').map((c) => c.uid) },
      { text: 'Ultima occhiata di questo battito. Passa sopra le carte: la scheda dice cosa farebbero <b>adesso</b> e le barre lo mostrano con <b>=</b>. La <b>Frecciata</b> fa piangere ma fa salire la <b>Rabbia</b>: piena, l\'occhio esplode.', target: '#hand', wait: 'card', cards: (g) => g.hand.map((c) => c.uid) },
      { text: 'Occhiate finite. Premi <b>Chiudi lo sguardo</b>: arriva il battito dopo, la Rabbia scende un po\' e peschi nuove carte.', target: '#btn-end', wait: 'beat' },
      { text: 'Ogni seduta aggiunge <b>una regola nuova</b>: te la spiego quando arriva. La <b>guida</b> a sinistra spiega tutto, anche le combo.', target: '#battiti', button: true }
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
  // Le tabelle del nuovo gameplay sono per ora solo in italiano: dall'inglese si prendono
  // soltanto le etichette delle espressioni e le frasi dell'occhio
  const IT_DATA = { EXPR: Object.fromEntries(Object.keys(EXPR).map((k) => [k, { label: EXPR[k].label }])), LINES: Object.assign({}, LINES) };
  function applyLangData() {
    const en = LANG === 'en' && I18N.en && I18N.en.data ? I18N.en.data : {};
    const expr = en.EXPR || IT_DATA.EXPR;
    for (const k of Object.keys(expr)) if (EXPR[k]) Object.assign(EXPR[k], expr[k]);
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

  let lastTier = 0;
  let lastClosed = false;
  let lastFragile = false;
  function flushFx() {
    while (pending.length) {
      const [kind, args] = pending.shift();
      if (kind === 'play') {
        const [res] = args;
        const e = res.eff;
        const share = e.t / G.target;
        const hidden = R.hidden(G);
        if (e.t > 0) {
          if (!hidden) tearsAt(e.t, share);
          if (eye) eye.addBurst(clamp(share * 3, 0.1, 1));
          flashBar();
          sfx.hit(share);
          if (share >= 0.25) { glitch(share); hurt(); }
          if (eye && (share >= 0.2 || R.progress(G) > 0.6)) eye.triggerTear();
          if (e.t >= 15) achieve('catena5');
          if (e.uses >= 8) achieve('colpo200');
        }
        // l'occhio reagisce all'emozione che la carta ha mosso di piu'
        if (share >= 0.2) { react('piange', 1.4); say('strong', null, true); if (eye) eye.triggerBlink(false, true); }
        else if (e.r >= 3) { react('arrabbiato', 1.1); say('mid'); }
        else if (e.p >= 3) { react('paura', 1.1); }
        else if (e.r < 0 && e.t <= 1) { react('allegro', 1.2); }
        else if (e.t > 0 && share < 0.06 && !MARK_KEYS.some((k) => (e.add[k] || 0) > 0 || e.set[k] != null)) { react('ride', 1.1); setTimeout(() => sfx.laugh(), 200); say('weak'); }
        else if (e.t > 0) { react('nervoso', 0.8); chatter('place', 0.25); }
        if (e.uses > 0) banner(t('ban.consume', null, 'SEGNI IN LACRIME'), '', 'gold', 2);
        if (MARK_KEYS.some((k) => G.marks[k] !== res.before[k])) setTimeout(() => sfx.coin(), 120);
      } else if (kind === 'explode') {
        banner(t('ban.explode', null, 'ESPLODE'), t('ban.explodeSub', null, 'perdi la mano e i segni Ferito'), 'hot', 3);
        react('furia', 2);
        shake();
        punch();
        glitch(0.8);
        sfx.hit(1);
        say('rabbia', null, true);
        if (eye) eye.addBurst(1);
      } else if (kind === 'closeLid') {
        banner(t('ban.lid', null, 'CHIUDE L\'OCCHIO'), t('ban.lidSub', null, 'perdi un battito e i segni Inquieto'), 'event', 3);
        if (eye) eye.triggerBlink(true, true);
        react('crollo', 1.6);
        sfx.heartbeat();
        say('fear', null, true);
      } else if (kind === 'burn') {
        floatText(`${t('fx.burn', null, 'le ferite bruciano')} ${'!'.repeat(args[0])}`, 'k-r', 50, 30);
      } else if (kind === 'oneshot') {
        achieve('oneshot');
        lastBanner = { prio: 9, at: simTime };
        startFatal();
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
        floatText('~ ' + t('fx.heal', null, 'si consola'), 'k-c', 50, 30);
        react('allegro', 1.2);
        setTimeout(() => say('heal', null, true), 300);
      } else if (kind === 'noia') {
        sfx.noia();
        floatText('zzz', 'k-a', 50, 30);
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
      const tr = tier();
      if (tr > lastTier) say('tier', null, true);
      lastTier = tr;
      const cl = R.closed(G);
      if (cl && !lastClosed) say('rabbia', null, true);
      lastClosed = cl;
      const fr = R.fragile(G);
      if (fr && !lastFragile) chatter('fear', 1);
      lastFragile = fr;
    }
  }
  // Le lacrime volano dall'occhio verso la barra della Tristezza
  function tearsAt(n, share) {
    const f = document.createElement('pre');
    const lvl = share >= 0.25 ? 'k-r' : share >= 0.12 ? 'k-o' : share >= 0.06 ? 'k-a' : 'k-c';
    f.className = `big-dmg tears ${lvl}${share >= 0.25 ? ' crit' : ''}`;
    const rows = [];
    for (let left = Math.min(n, 48); left > 0; left -= 12) rows.push('~'.repeat(Math.min(12, left)));
    f.textContent = rows.join('\n');
    el.floatEye.appendChild(f);
    setTimeout(() => f.remove(), 1500);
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
    return r && Array.isArray(r.deck) && r.deck.every((c) => c.id && CARDS[c.id]) && r.emo && r.seduta >= 1 && r.mode !== 'lost' ? r : null;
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
    for (const k of ['hand', 'played', 'drawPile', 'discard']) r[k] = (r[k] || []).map((c) => byUid.get(c.uid) || c);
    let top = 0;
    for (const k of ['deck', 'hand', 'played', 'drawPile', 'discard']) for (const c of r[k] || []) top = Math.max(top, c.uid || 0);
    for (const it of r.shop || []) if (it.card) top = Math.max(top, it.card.uid || 0);
    R.setUid(top + 1);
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
    if (G.seduta >= 3 && G.famsUsed.length === 1) achieve('mono');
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
    if (r.kind === 'card') return t('skip.r.card', { c: def(r.card).name });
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
    lastClosed = false;
    lastFragile = false;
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
      const want = ['sbiadito', 'infanzia', 'frecciata', 'pacca', 'ombra'];
      const all = G.drawPile.concat(G.hand, G.discard);
      const hand = want.map((id) => all.find((k) => k.id === id));
      G.hand = hand;
      G.discard = [];
      G.drawPile = S.shuffle(all.filter((k) => !hand.includes(k)));
      R.rollIntent(G);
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
    sfx.hover(3);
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
    const node = el.hand.querySelector(`[data-hand="${i}"]`);
    const res = R.playCard(G, i);
    hoverIdx = -1;
    hideTip();
    if (res && res.kind === 'play') {
      sfx.place(Math.min(5, 1 + Math.floor(res.eff.t / 3)));
      if (node && res.eff.t > 0 && !R.hidden(G)) trailTo(node, '~'.repeat(Math.min(res.eff.t, 8)));
      // l'occhio ha pianto: breve pausa per vederlo prima della finestra
      if (G.mode === 'won') holdFor(G.oneShot ? 4300 : 1900);
    } else if (res && res.kind === 'battito') sfx.shuffle();
    update();
    if (res && res.kind === 'play') tut.on('card');
  }

  function closeBeat() {
    if (!G || G.mode !== 'play' || modal || busy) return;
    if (tut.active && tut.cur().wait !== 'beat') return;
    R.endBattito(G);
    if (G.mode !== 'play') holdFor(G.mode === 'lost' ? 5000 : 1900);
    update();
    tut.on('beat');
  }

  // Un numero vola dalla carta alla barra dell'occhio lasciando una scia di caratteri
  function trailTo(node, text) {
    const bar = $('s-bar');
    if (!bar || !node.animate) return;
    const a = node.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    const x0 = a.left + a.width / 2;
    const y0 = a.top + a.height / 3;
    const x1 = b.left + b.width * 0.35 * clamp(R.progress(G), 0.05, 0.95) + b.width * 0.1;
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

  // Le carte agiscono subito: niente trascinamento
  let dragSuppress = false;
  addEventListener('pointerdown', () => playerActed(), true);
  addEventListener('keydown', () => playerActed(), true);

  document.addEventListener('click', (e) => {
    if (dragSuppress) { dragSuppress = false; return; }
    const t = e.target.closest('[data-hand],[data-act],[data-buy],[data-remove],[data-set],[data-gift]');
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
    if (t.dataset.set) {
      const k = t.dataset.set;
      const v = t.dataset.val;
      if (k === 'zoom') eyeSet.zoom = Math.round(clamp(eyeSet.zoom + +v, 1, 2.2) * 10) / 10;
      else if (k === 'edges' || k === 'dither' || k === 'crt' || k === 'calm') eyeSet[k] = !eyeSet[k];
      else if (k === 'reset') Object.assign(eyeSet, EYE_DEFAULTS);
      else eyeSet[k] = v;
      return saveEye();
    }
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
    const lens = e.target.closest && e.target.closest('.lens-slot[data-tip],.mark[data-tip]');
    if (lens) showLensTip(lens);
  });
  document.addEventListener('mouseover', (e) => {
    if (DIRECTOR) return; // nel trailer il mouse non conta
    const lens = e.target.closest('.lens-slot[data-tip],.mark[data-tip]');
    if (lens) { showLensTip(lens); return; }
    const node = e.target.closest('.card[data-cid]');
    if (!node) { hideTip(); if (hoverIdx >= 0) { hoverIdx = -1; renderProgress(); renderMarks(); } return; }
    if (node.closest('.catalog')) { hideTip(); return; } // nel catalogo la spiegazione e' gia' accanto
    const inHand = node.dataset.hand !== undefined;
    const c = inHand && G ? G.hand[+node.dataset.hand] : cardRegistry.get(+node.dataset.cid);
    showTip(node, c, inHand);
    if (inHand) {
      const i = +node.dataset.hand;
      if (i !== hoverIdx && c) { hoverIdx = i; sfx.hover(3); renderProgress(); renderMarks(); }
    }
  });
  el.hand.addEventListener('mouseleave', () => { hoverIdx = -1; hideTip(); renderProgress(); renderMarks(); });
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
    const p = R.progress(G);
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
      eye.reflect = G && !cinema && G.mode === 'play' ? G.played.map((c) => ({ c: 'c', a: 'a', v: 'v' })[cardColor(c)] || 'x') : [];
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

  window.Sguardo = { R, regole: S, simulate: S.simulate, store, react, say, speech, achieve, get G() { return G; } };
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
