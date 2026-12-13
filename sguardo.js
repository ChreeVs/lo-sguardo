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
  const { R, CARDS, FAM, FAM_KEYS, COMBOS, COMBO_KEYS, MARKS, ATTACKS, LENSES, LENS_LOCK, EYES, EYE_ORDER, FEATURES,
    LUC_MAX, RAGE_MAX, FEAR_MAX, EXPLODE_DMG, MAX_LEVEL, mk, def, isNum } = S;
  const ROW_MAX = S.ROW_MAX || 5;
  const KINDS = S.KINDS || {};
  // Parti della versione precedente che questa non ha piu' (restano vuote)
  const BOSSES = {};
  const INTENTS = {};
  const EVENTS = {};
  const GIFTS = [];
  const LENS_SLOTS = 0;

  // Novita': ogni regola si spiega una volta, quando entra in gioco
  const NEWS = {
    jolly1: {
      title: 'Arrivano i jolly',
      text: 'Dall\'Ottico adesso trovi i <b class="k-a">jolly</b>: carte senza numero che <b>non rompono la catena</b>. Moltiplicano i punti, calmano la <b class="k-r">Rabbia</b> o ti ridanno Lucidit&agrave;. Questo &egrave; in regalo: la <b>Vecchia foto</b> fa valere doppio il numero subito dopo di lei.<br>Due jolly precisi nella stessa fila fanno un <b class="k-a">legame</b>: un effetto in pi&ugrave;.'
    },
    jolly2: {
      title: 'Nuovi jolly',
      text: 'Arrivano i jolly che cambiano la <b>catena</b> (Lettera, Specchio, Sussurro, Ricordo d\'infanzia) e quelli che ti danno <b>carte</b> (Diario, Ombra, Distrazione). In regalo la <b>Lettera mai spedita</b>: vale 5 e prende il colore del numero prima, cos&igrave; la catena continua.'
    },
    conforti: {
      title: 'Arrivano i Conforti',
      text: 'Nel tuo mazzo entrano due <b class="k-a">Conforti</b> (gialli). Valgono met&agrave; punti, ma ognuno <b>calma la Rabbia</b> di una tacca: allontanano il colpo dell\'occhio.'
    },
    ombre: {
      title: 'Arrivano le Ombre',
      text: 'Nel tuo mazzo entrano due <b class="k-v">Ombre</b> (viola). Valgono punti pieni e ognuna <b>spaventa</b> l\'occhio. Con la Paura piena si nasconde: quel turno non ti colpisce e Rabbia e Paura tornano a zero.'
    },
    shop: {
      title: 'L\'Ottico',
      text: 'Tra una seduta e l\'altra l\'Ottico ti offre <b>tre jolly</b>, uno per famiglia: ne scegli uno. Resta attivo accanto all\'occhio, in alto a destra, e <b>non occupa posti</b> nella fila. Puoi averne fino a tre, tutti diversi. Passa sopra un jolly per leggere cosa fa.'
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
      raw: { tone, noise }, // per le cinematiche (cinematiche.js)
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
      },
      // un solo battito lento (la sconfitta)
      beat(g = 1) { [0, 0.2].forEach((at, k) => tone(k ? 46 : 56, 0.2, { gain: 0.34 * g, at, slide: 0.6, fm: { r: 0.5, d: 0.3 } })); },
      // la palpebra che si chiude: un fruscio umido
      lid() { noise(1.2, { gain: 0.05, freq: 700, to: 160, band: true }); tone(90, 1.1, { type: 'triangle', gain: 0.05, slide: 0.6 }); },
      // un occhietto che si apre nel buio
      peep() { tone(1900 + Math.random() * 900, 0.05, { gain: 0.012, slide: 0.5 }); },
      // il sussurro: soffi di rumore filtrato, irregolari
      whisper(dur = 2.4) {
        const n = Math.round(dur * 7);
        for (let k = 0; k < n; k++) {
          noise(0.1 + Math.random() * 0.14, { gain: 0.035 + Math.random() * 0.04, freq: 1500 + Math.random() * 1800, to: 700 + Math.random() * 900, band: true, at: k / 7 + Math.random() * 0.05 });
        }
      },
      // lo spavento finale
      scare() {
        tone(40, 1.6, { type: 'sawtooth', gain: 0.24, slide: 0.5 });
        tone(1700, 0.6, { type: 'sawtooth', gain: 0.06, slide: 0.3, lfo: { rate: 31, depth: 0.2 } });
        noise(0.9, { gain: 0.36, freq: 7000, to: 120, band: true });
      }
    };
  })();

  let G = null;
  let cine = null; // le cinematiche horror brevi (cinematiche.js)
  let busy = false;
  let modal = null;
  let reaction = null; // { expr, until }
  let holdModal = false; // lascia vedere l'occhio crollare prima della finestra

  const engine = hasEye ? new A.AsciiEngine() : null;
  // Due occhi: lo stesso occhio disegnato due volte, il sinistro a specchio (stesso sguardo, stessi battiti)
  const engineL = hasEye ? new A.AsciiEngine() : null;
  const EYE_GAP = 0.04;
  const EYE_SIDE = 0.03;
  const eye = hasEye ? new ExpressiveEye() : null;
  if (eye) { eye.fitMul = 0.93; eye.browGain = 1.35; }
  const synth = A.EyeSynth ? new A.EyeSynth() : null;
  const eyeConfig = { eyeMorph: 'human', eyeMood: 'alert', gazeMode: 'cursor', pupilSize: 0.4 };
  const pointer = { nx: 0, ny: 0, active: false, lastMove: -10 };
  const mouse = { nx: 0, ny: 0 };
  let simTime = 0;
  // Impostazioni dell'occhio (salvate nel browser)
  const EYE_DEFAULTS = {
    zoom: 1.5, detail: 'alto', charset: 'engraving', theme: 'iride', iris: 'cyan', edges: true, dither: false,
    morph: 'human', pose: 'auto', gaze: 'mouse', glint: 'tenue', cards: 'auto', crt: false, calm: false, scenes: true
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
    // l'espressione segue lo Sguardo che gli resta
    const sad = R.progress(G);
    if (sad >= 0.75) return 'piange';
    if (sad >= 0.45) return 'nervoso';
    // la fila che stai preparando lo preoccupa
    if (G.row && G.row.length && R.attackOf(G).pts >= R.left(G) * 0.5) return 'nervoso';
    if (sad < 0.15 && G.turno === 1) return 'allegro';
    return 'fissa';
  }
  // Paura: la carta sotto il mouse basterebbe a farlo piangere
  let fearOn = false;
  function lethalNow() {
    if (!G || G.mode !== 'play' || cinema || busy) return false;
    const pv = previewEff();
    return !!(pv && pv.win);
  }

  function currentExpr() {
    if (dirPose && EXPR[dirPose]) return dirPose;
    if (defeat) return seenPose || 'fissa';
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
    return !!G && G.mode === 'play' && G.fila === S.FILE && !cinema && !fearOn && R.progress(G) < 0.4;
  }
  function react(expr, secs) { reaction = { expr, until: simTime + secs }; }

  /* ---- Animazioni dell'occhio legate al gioco ---- */
  const anim = { scan: null, look: null, jitterUntil: 0, jitterAmp: 0, idleAt: 0, follow: 0, wink: null, hoverAt: 0, micro: { at: 0, dx: 0, dy: 0 } };
  // occhiolino: un occhio solo si chiude e si riapre
  function eyeWink(side = 'L', dur = 0.5) { anim.wink = { side: twin ? side : 'C', dur, until: simTime + dur }; }
  // direzione dello sguardo verso un elemento dello schermo
  function dirOf(node) {
    if (!node) return null;
    const r = node.getBoundingClientRect();
    const x = (r.left + r.width / 2) / window.innerWidth * 2 - 1;
    const y = (r.top + r.height / 3) / window.innerHeight * 2 - 1;
    return [clamp(x * 1.4, -1, 1), clamp(y, -1, 1)];
  }
  // Ti legge la mano: scorre le carte una per una e si ferma su quella che blocca
  function eyeScan(delay = 0, secs = 1.5) { anim.scan = { start: simTime + delay, end: simTime + delay + secs, locked: false }; }
  function eyeLook(nx, ny, secs) { anim.look = { nx, ny, until: simTime + secs }; }
  function eyeTremble(secs, amp) { anim.jitterUntil = simTime + secs; anim.jitterAmp = amp; }
  function eyeClass(cls, ms) {
    if (eyeSet.calm) return;
    el.eyeOut.classList.remove(cls);
    void el.eyeOut.offsetWidth;
    el.eyeOut.classList.add(cls);
    setTimeout(() => el.eyeOut.classList.remove(cls), ms);
  }
  function tearRain(n, every) { for (let i = 0; i < n; i++) setTimeout(() => { if (eye) eye.triggerTear(); }, i * every); }
  // Dove guarda l'occhio adesso, se un'animazione lo guida (null = sguardo normale)
  function animGaze() {
    if (!G || G.mode !== 'play' || cinema) return null;
    let g = null;
    const sc = anim.scan;
    if (sc && simTime >= sc.start && simTime < sc.end + 0.2) {
      const cards = [...el.hand.querySelectorAll('.card')];
      const p = (simTime - sc.start) / (sc.end - sc.start);
      if (p < 0.72 && cards.length) g = dirOf(cards[Math.min(cards.length - 1, Math.floor(p / 0.72 * cards.length))]);
      else {
        g = gazeDir();
        if (!sc.locked) { sc.locked = true; react('fissa', 0.9); eyeClass('lock', 520); sfx.blink(); }
      }
    } else if (anim.look && simTime < anim.look.until) g = [anim.look.nx, anim.look.ny];
    else if (hoverIdx >= 0 && !busy) {
      // ti legge: guarda la carta che stai per giocare, poi alza lo sguardo su di te, poi torna alla carta
      const n = el.hand.querySelector(`[data-hand="${hoverIdx}"]`);
      const d = dirOf(n);
      const ph = (simTime - anim.hoverAt) % 2.2;
      if (d) g = ph > 1.5 && simTime - anim.hoverAt > 1 ? [0, -0.12] : [d[0], d[1]];
    } else if (G.hidden) {
      // nascosto: ogni tanto sbircia una carta a caso
      const k = Math.floor(simTime / 2.6);
      const cards = el.hand.querySelectorAll('.card');
      if (cards.length && simTime % 2.6 < 0.4) g = dirOf(cards[k % cards.length]);
      else g = [0, 0.5];
    }
    // si annoia se non giochi: alza gli occhi al cielo, sbadiglia, ti rilegge la mano
    if (!busy && !tut.active && simTime - chat.last > 9 && simTime > anim.idleAt) {
      anim.idleAt = simTime + 8;
      const r = Math.random();
      if (r < 0.35) { eyeLook(0.1, -0.95, 1.3); react('sbadiglio', 1.8); setTimeout(() => sfx.noia(), 300); }
      else if (r < 0.7) { eyeScan(0, 2.6); react('nervoso', 2.6); }
      else { react('ride', 1.2); eyeTremble(0.4, 0.08); setTimeout(() => eyeWink(Math.random() < 0.5 ? 'L' : 'R', 0.5), 350); }
    }
    // micro-saccadi: anche quando fissa qualcosa lo sguardo fa piccoli scatti, come un occhio vero
    if (g) {
      const m = anim.micro;
      if (simTime >= m.at) { m.at = simTime + 0.35 + Math.random() * 0.8; m.dx = (Math.random() - 0.5) * 0.09; m.dy = (Math.random() - 0.5) * 0.06; }
      g = [g[0] + m.dx, g[1] + m.dy];
    }
    if (simTime < anim.jitterUntil) {
      const a = anim.jitterAmp;
      const base = g || [mouse.nx, mouse.ny];
      g = [base[0] + (Math.random() - 0.5) * a, base[1] + (Math.random() - 0.5) * a];
    }
    return g;
  }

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
      ['La seconda fila. Fammi vedere cosa ti sei tenuto.', 'Due carte tenute da parte. Pensavi che non le avessi viste?', 'Cinque carte nuove. Le conosco gia\' tutte.', 'Seconda fila. Io non ho fretta.'],
      ['Ultima fila. Ultima occasione di guardarmi bene.', 'Quelle due che hai tenuto... le ho contate anch\'io.', 'Ancora qui. Perche\' resti? Cosa cerchi?'],
      ['Seconda fila. Non ce n\'e\' una terza.', 'Ogni fila pesa di piu\'. Non era cosi\' prima.', 'Mi chiedo da quanto tempo non chiudo gli occhi.'],
      ['Ancora una fila e poi basta. Per tutti e due.', 'Respira, occhio. Ti hanno insegnato a respirare?', 'Se mi chiudo, mi dimentichi?'],
      ['Un\'altra fila. Forse l\'ultima che sopporto.', 'Non riesco a smettere di guardarti. Neanche adesso.', 'Ho sempre avuto paura di essere visto. Eccomi.']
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
    shop: ['L\'Ottico. Scegli pure: ti guardo lo stesso.', 'Ti aspetto. Ho tempo. Ho sempre tempo per aspettare.']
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

  /* ---- Le carte: un disegno animato, il nome e cosa fa, a simboli. Niente numeri. ----
     ~ tristezza  ! rabbia  ? paura  (un trattino davanti: la calma)  <3 lucidita' */
  function pips(n, ch) { return n > 0 ? ch.repeat(n) : n < 0 ? '-' + ch.repeat(-n) : ''; }
  function wrapWords(text, w) {
    const out = [];
    let line = '';
    for (const word of String(text).split(' ')) {
      if (!line) line = word;
      else if ((line + ' ' + word).length <= w) line += ' ' + word;
      else { out.push(line); line = word; }
    }
    if (line) out.push(line);
    return out;
  }
  /* Carta in stile "ASCII a colori": intestazione della famiglia, disegno animato fatto di
     caratteri colorati (carte-arte.js), nome e simboli sotto */
  const FAM_RGB = { c: [95, 212, 239], r: [255, 92, 108], a: [242, 184, 75], v: [180, 140, 255] };
  const ART_COLS = 44;
  const ART_ROWS = 30;
  const ART_STEP = 0.14;
  const ArteC = window.CarteArte;
  function artTime(card) {
    const t = performance.now() / 1000 + ((card && card.uid) || 0) * 0.9;
    return Math.round(t / ART_STEP) * ART_STEP;
  }
  function picHtml(card) {
    const d = def(card);
    if (!ArteC) return '';
    return ArteC.html(card.id, artTime(card), ART_COLS, ART_ROWS, FAM_RGB[FAM[d.fam].k] || [220, 220, 220]);
  }
  function cardArtHtml(card) {
    const d = def(card);
    const k = FAM[d.fam].k;
    // i jolly mostrano in cima il loro tipo (Moltiplica, Rabbia, Catena...)
    const kd = d.kind && KINDS[d.kind];
    const sym = kd ? kd.sym : FAM[d.fam].sym;
    const head = kd ? kd.name : FAM[d.fam].one;
    return `<span class="hd k-${k}">${esc(sym + ' ' + head.toUpperCase() + ' ' + sym)}</span>` +
      `<span class="pic">${picHtml(card)}</span>` +
      `<span class="nm">${esc(d.name.toUpperCase())}</span>` +
      (d.hint ? `<span class="inf">${esc(d.hint)}</span>` : '');
  }
  // Simboli colorati
  function signsHtml(parts) {
    return parts.map((p) => `<b class="${p.c}">${esc(p.s)}</b>`).join('  ') || '&nbsp;';
  }
  function cardSigns(d) {
    const parts = [];
    if (d.t) parts.push({ s: pips(d.t, '~'), c: 'k-t' });
    if (d.r) parts.push({ s: pips(d.r, '!'), c: 'k-r' });
    if (d.p) parts.push({ s: pips(d.p, '?'), c: 'k-v' });
    if (d.luc) parts.push({ s: '+' + '<3'.repeat(d.luc), c: 'k-a' });
    if (d.draw) parts.push({ s: '+[]', c: 'k-x' });
    if (d.rule) parts.push({ s: d.rule, c: 'k-x' });
    return parts;
  }
  function cardArt(card) { const n = document.createElement('div'); n.innerHTML = cardArtHtml(card); return n.textContent; }
  // Carte orizzontali per tutto cio' che non e' una carta da gioco (riposo, dimentica, rimescola)
  const LAND = {
    riposo: { head: '+ CURA +', rgb: [242, 184, 75], k: 'a' },
    dimentica: { head: '- OBLIO -', rgb: [200, 205, 222], k: 'x' },
    rimescola: { head: '@ CASO @', rgb: [200, 205, 222], k: 'x' }
  };
  function landPic(id) {
    return ArteC ? ArteC.html(id, Math.round(performance.now() / 1000 / ART_STEP) * ART_STEP, 30, 20, LAND[id].rgb) : '';
  }
  function landCardHtml(id, name, desc) {
    const L = LAND[id];
    return `<div class="card land k-${L.k}" data-art="${id}"><pre class="tarot land"><span class="pic">${landPic(id)}</span><span class="txt"><span class="hd">${esc(L.head)}</span><span class="nm">${esc(name.toUpperCase())}</span><span class="ds">${desc}</span></span></pre></div>`;
  }
  // Dorso della carta (quando la peschi si gira): un occhio che ti guarda
  function backArtHtml() {
    const pic = ArteC ? ArteC.html('dorso', Math.round(performance.now() / 1000 / ART_STEP) * ART_STEP, ART_COLS, ART_ROWS, [184, 145, 74]) : '';
    return `<span class="hd">o o o</span><span class="pic">${pic}</span><span class="nm">LO SGUARDO</span>`;
  }
  // Anima i disegni delle carte visibili (con molte carte aperte, a turno)
  let artRound = 0;
  setInterval(() => {
    if (document.hidden) return;
    document.querySelectorAll('.card[data-art] > pre.tarot > .pic').forEach((pic) => { pic.innerHTML = landPic(pic.parentNode.parentNode.dataset.art); });
    const pics = Array.from(document.querySelectorAll('.card[data-cid] > pre.tarot:not(.back) > .pic'));
    artRound++;
    const many = pics.length > 8;
    pics.forEach((pic, i) => {
      if (many && (i + artRound) % 3) return;
      const c = cardRegistry.get(+pic.parentNode.parentNode.dataset.cid);
      if (c && CARDS[c.id]) pic.innerHTML = picHtml(c);
    });
  }, ART_STEP * 1000);

  function cardDesc(card) { return def(card).desc; }

  const cardRegistry = new Map();
  function cardHtml(card, opts = {}) {
    if (card && card.uid != null) cardRegistry.set(card.uid, card);
    const d = def(card);
    const extra = Array.isArray(opts.cls) ? opts.cls : [opts.cls || ''];
    const cls = ['card', 'k-' + cardColor(card)].concat(extra).filter(Boolean).join(' ');
    const note = opts.note === true ? d.name : opts.note;
    const style = opts.style ? ` style="${opts.style}"` : '';
    return `<div class="${cls}"${style} ${opts.data || ''} data-cid="${card.uid}">${opts.preview !== undefined ? `<div class="pv">${opts.previewHtml ? opts.preview : esc(opts.preview)}</div>` : ''}<pre class="tarot">${cardArtHtml(card)}</pre>${note ? `<div class="note">${esc(note)}</div>` : ''}</div>`;
  }

  // Carta giocata in questo turno: piccola, col simbolo della famiglia e il nome
  function playedArt(card) {
    const d = def(card);
    const e = edges(9, false);
    const words = wrapWords(d.name.toUpperCase(), 9);
    const l1 = (words[0] || '').slice(0, 9).padEnd(9);
    const l2 = (words[1] || '').slice(0, 9).padEnd(9);
    return [e.top, `${e.l}${FAM[d.fam].sym.padEnd(9)}${e.r}`, `${e.l}${l1}${e.r}`, `${e.l}${l2}${e.r}`, e.bot].join('\n');
  }

  // Barra a tacche: piena, anteprima (=) o quello che la carta toglierebbe (barrato)
  function barHtml(val, max, ghost, cls, w = 30) {
    // barre in punti (la Tristezza): 24 tacche, ognuna vale una parte della soglia
    if (max > 24) {
      const k = 24 / max;
      const v = Math.floor(val * k);
      return barHtml(v, 24, Math.floor(clamp(val + ghost, 0, max) * k) - v, cls, w);
    }
    const cw = Math.max(1, Math.floor((w + 1) / max) - 1);
    const next = clamp(val + ghost, 0, max);
    // a blocchi: pieno, in arrivo (lampeggia), che se ne va, vuoto
    let html = '';
    for (let i = 0; i < max; i++) {
      const ch = (c) => c.repeat(cw);
      if (i < Math.min(val, next)) html += `<b class="${cls}">${ch('\u2588')}</b>`;
      else if (i < next) html += `<b class="ghost">${ch('\u2593')}</b>`;
      else if (i < val) html += `<s class="gone">${ch('\u2592')}</s>`;
      else html += `<i>${ch('\u2591')}</i>`;
    }
    return html;
  }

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

  // Le lenti non ci sono piu': il riquadro resta vuoto
  function renderLenses() {
    const box = $('s-lenses');
    if (box) box.innerHTML = '';
  }

  // In alto al centro: lo Sguardo dell'occhio (la sua vita) e la Rabbia; a destra la tua Lucidita'
  const COL_K = { blu: 'c', rosso: 'r' };
  function sguardoBarHtml(left, cut, max, w) {
    const cells = w;
    const full = Math.ceil((left / max) * cells - 1e-9);
    const after = Math.ceil((Math.max(0, left - cut) / max) * cells - 1e-9);
    let html = '';
    for (let i = 0; i < cells; i++) {
      if (i < after) html += '<b class="k-t">█</b>';
      else if (i < full) html += '<b class="ghost cut">▓</b>';
      else html += '<i>░</i>';
    }
    return html;
  }
  // La Rabbia: 6 tacche separate dentro due parentesi, cosi' si vede dove finisce
  function rageBarHtml(now, next) {
    let html = '<span class="rg-end">[</span>';
    for (let i = 0; i < RAGE_MAX; i++) {
      let cell;
      if (i < Math.min(now, next)) cell = '<b class="k-r">\u2588\u2588</b>';
      else if (i < next) cell = '<b class="ghost">\u2593\u2593</b>';
      else if (i < now) cell = '<s class="gone">\u2592\u2592</s>';
      else cell = '<i>\u2591\u2591</i>';
      html += cell + (i < RAGE_MAX - 1 ? ' ' : '');
    }
    return html + '<span class="rg-end">]</span>';
  }
  function renderBeatsBig() {
    const box = $('beats-big');
    if (!box) return;
    if (!G || G.mode !== 'play') { box.innerHTML = ''; box.className = 'beats-big'; renderJollyBox(); document.body.classList.remove('low-luc'); return; }
    const pv = previewEff();
    const left = R.left(G);
    const cut = pv ? Math.min(pv.pts, left) : 0;
    box.className = 'beats-big sg-box';
    document.body.classList.remove('low-luc');
    const dots = (n, max, cls) => Array.from({ length: max }, (_, i) => `<b class="${i < n ? cls : 'off'}">${i < n ? '\u25CF' : '\u25CB'}</b>`).join(' ');
    let state = '';
    if (pv && G.row.length === ROW_MAX) {
      if (pv.win) state = `<span class="emo-v k-t warn">${t('v3.t.win', null, 'piange!')}</span>`;
      else if (G.fila === S.FILE) state = `<span class="emo-v k-r warn">${t('v8.short', { n: left - pv.pts }, 'mancano ' + (left - pv.pts))}</span>`;
    }
    box.innerHTML = `<div class="sg-line" tabindex="0" data-tip="${esc(t('v8.sg.tip', { n: G.target }, 'Lo Sguardo dell\'occhio: la soglia della seduta (' + G.target + '). I punti delle due file lo fanno scendere: a zero piange e vinci la seduta.'))}">
        <span class="bb-label k-t">${esc(EMO_NAME.t())}</span><pre class="sg-bar">${sguardoBarHtml(left, cut, G.target, 30)}</pre>
        <span class="sg-v k-t">${left}${cut ? ` <b class="ghost">-${cut}</b>` : ''}</span></div>
      <div class="rg-line fl-line" tabindex="0" data-tip="${esc(t('v8.fila.tip', null, 'Due file per seduta: la prima con le carte della mano, la seconda con le due che tieni e le tre in attesa.'))}">
        <span class="bb-label">${t('v8.fila', null, 'fila')}</span><span class="fl-dots">${dots(G.fila, S.FILE, 'k-t')}</span>
        <span class="bb-label">${t('v8.seduta', null, 'seduta')}</span><span class="fl-dots">${dots(G.seduta, S.SEDUTE, 'k-a')}</span>${state}</div>`;
    renderJollyBox();
  }
  // In alto a destra, accanto all'occhio: i jolly attivi (al massimo 3)
  function renderJollyBox() {
    const lb = $('luc-bar');
    if (!lb) return;
    if (!G || (G.mode !== 'play' && G.mode !== 'shop')) { lb.innerHTML = ''; lb.className = 'luc-bar'; return; }
    lb.className = 'luc-bar jolly-box';
    const pv = G.mode === 'play' ? R.attackOf(G).sc : null;
    const on = new Set(pv ? pv.adds.concat(pv.mults).map((x) => x.id) : []);
    const slots = [];
    for (let i = 0; i < S.JOLLY_MAX; i++) {
      const id = G.jolly[i];
      if (!id) { slots.push(`<div class="jb-slot jb-card empty"><span>${t('v8.jfree', null, 'jolly')}</span></div>`); continue; }
      // la carta vera del jolly, in piccolo (passa sopra per leggere cosa fa)
      slots.push(`<div class="jb-slot jb-card${on.has(id) ? ' on' : ''}" tabindex="0" data-jolly="${id}">${cardHtml({ id, uid: 'jolly-' + id }, { cls: 'static' })}</div>`);
    }
    lb.innerHTML = `<span class="lb-label">${t('v8.jolly.h', null, 'jolly attivi')}</span><div class="jb-row">${slots.join('')}</div>`;
  }
  function nextAttack(pv) { return pv || (G ? R.attackOf(G) : { id: 'osserva', dmg: 0 }); }

  // Lucidita' bassa: lampeggio rosso e un battito di cuore
  function lastBeatAlert() {
    const box = $('luc-bar');
    if (box) { box.classList.remove('alert'); void box.offsetWidth; box.classList.add('alert'); }
    sfx.heartbeat();
  }

  function renderStats() {
    renderBeatsBig();
    renderLenses();
    if (!G) { el.stats.innerHTML = ''; return; }
    const rec = store.get('record', 0);
    const parts = [
      `${t('stat.session')} <b>${G.seduta}</b>/${S.SEDUTE}`,
      `${t('v8.soglia', null, 'soglia')} <b>${G.target}</b>`,
      `${t('stat.record')} <b>${Math.max(rec, G.seduta)}</b>`
    ];
    el.stats.innerHTML = parts.map((x) => `<div>${x}</div>`).join('');
  }

  function intentText() { return ''; }
  function eventDesc() { return ''; }
  function renderIntent() {
    const box = $('s-intent');
    if (box) { box.innerHTML = ''; box.className = 's-intent'; }
  }

  // Anteprima: la fila di adesso, piu' la carta sotto il mouse (se c'e' posto)
  function previewEff() {
    if (!G || G.mode !== 'play') return null;
    const c = hoverIdx >= 0 && !busy ? G.hand[hoverIdx] : null;
    const row = c && G.row.length < ROW_MAX ? G.row.concat([c]) : G.row;
    return R.attackOf(G, row);
  }
  const heartsTxt = (n) => '<3'.repeat(Math.max(0, n));
  const LINK_NAME = { passo: () => t('v8.passo', null, 'passo'), coppia: () => t('v8.coppia', null, 'coppia'), bugia: () => CARDS.bugia.name, distrazione: () => CARDS.distrazione.name };
  // Il posto vuoto della fila ha la stessa forma di una carta (invisibile), con il numero del posto
  let slotBackHtml = '';
  function slotBack() {
    if (!slotBackHtml) slotBackHtml = backArtHtml() + '<span class="inf">&nbsp;</span>';
    return slotBackHtml;
  }
  // lo spazio fra due posti: l'incastro (+1 passo, +2 coppia) o 0
  function gapHtml(sp, i, ghost) {
    if (sp === undefined) return `<div class="sl-gap none" data-gap="${i}"><b>&nbsp;</b></div>`;
    if (!sp) return `<div class="sl-gap zero${ghost ? ' ghost' : ''}" data-gap="${i}"><b>0</b></div>`;
    return `<div class="sl-gap k-${sp.k}${ghost ? ' ghost' : ''}" data-gap="${i}"><b>+${sp.v}</b><small>${esc(LINK_NAME[sp.k]())}</small></div>`;
  }
  // il conto della fila: somma x moltiplicatore = punti
  function rowMathHtml(sc, cls) {
    const adds = sc.adds.map((x) => ` <span class="k-a" title="${esc(CARDS[x.id].name)}">+${x.v}</span>`).join('');
    return `<span class="rm ${cls || ''}"><span class="muted">${t('v8.somma', null, 'somma')}</span> <b class="rm-s">${sc.base}</b>${adds} <span class="muted">&times;</span> <b class="rm-m k-a">${sc.mult}</b> <span class="muted">=</span> <b class="k-t rt">${sc.total}</b></span>`;
  }
  const slotH = { w: 0, h: 0, px: 0 };
  // La fila: 5 posti sopra la mano, con l'incastro in ogni spazio e il totale sotto
  function renderProgress() {
    renderIntent();
    const sl = $('slots');
    if (!G || G.mode !== 'play') {
      el.mood.textContent = '';
      el.bar.innerHTML = '';
      el.rules.innerHTML = '';
      if (sl) sl.innerHTML = '';
      return;
    }
    el.mood.textContent = '';
    const a = R.attackOf(G);
    const sc = a.sc;
    const pv = previewEff();
    const hovering = pv && hoverIdx >= 0 && G.row.length < ROW_MAX;
    const sp = hovering ? pv.sc.spaces : sc.spaces;
    const tutCards = tut.active ? tut.allowed() : null;
    let html = '';
    for (let i = 0; i < ROW_MAX; i++) {
      const c = G.row[i];
      if (i > 0) html += gapHtml(sp[i - 1], i - 1, hovering && i === G.row.length);
      if (c) {
        html += `<div class="slot filled" data-slot="${i}">${cardHtml(c, { cls: ['in-row'], data: `data-row="${i}"`, preview: '&nbsp;', previewHtml: true })}</div>`;
      } else {
        const ghost = i === G.row.length && hovering ? `<span class="sl-tag sl-ghost"><b class="sl-p">${pv.pts}</b></span>` : '';
        html += `<div class="slot empty" data-slot="${i}"><div class="card slot-ph"><div class="pv">${ghost || '&nbsp;'}</div><pre class="tarot">${slotBack()}</pre><span class="slot-n">${i + 1}</span></div></div>`;
      }
    }
    if (sl) {
      sl.innerHTML = html;
      // altezza fissa: la fila non deve saltare quando i posti si riempiono
      if (slotH.w !== window.innerWidth || slotH.h !== window.innerHeight) Object.assign(slotH, { w: window.innerWidth, h: window.innerHeight, px: 0 });
      sl.style.minHeight = '';
      slotH.px = Math.max(slotH.px, sl.offsetHeight);
      sl.style.minHeight = slotH.px + 'px';
      sl.classList.toggle('full', G.row.length >= ROW_MAX);
      sl.classList.toggle('tut-off', !!tutCards);
    }
    // sotto la fila: il conto e quanto manca alla soglia
    const parts = [];
    if (G.row.length) {
      parts.push(rowMathHtml(sc));
      for (const m of sc.mults) parts.push(`<span class="k-a">${esc(CARDS[m.id].name)} +${m.v}</span>`);
      if (G.fila === 2) parts.push(`<span class="muted">${t('v8.tot', null, 'seduta')}</span> <b class="k-t">${G.emo.t + sc.total}</b><span class="muted">/${G.target}</span>`);
      if (a.win) parts.push(`<b class="k-t warn">${t('v3.t.win', null, 'piange!')}</b>`);
    } else {
      parts.push(`<span class="muted">${G.fila === 1 ? t('v8.hint1', null, 'fila 1: metti 4 carte della mano') : t('v8.hint2', { n: G.emo.t }, 'fila 2: hai gi&agrave; ' + G.emo.t + ' punti. Usa le due che hai tenuto e le tre in attesa')}</span>`);
    }
    el.bar.innerHTML = `<div class="row-total">${parts.join(' &middot; ')}</div>`;
    el.rules.innerHTML = '';
  }
  const EMO_NAME = { t: () => t('v7.sg', null, 'Sguardo'), r: () => t('emo.r', null, 'Rabbia'), p: () => t('emo.p', null, 'Paura') };

  function renderMarks() {
    const box = $('s-marks');
    if (box) box.innerHTML = '';
  }

  // Cronologia: le file dei turni passati, con i punti fatti e cosa ha fatto l'occhio
  function logCards(ids) {
    return ids.map((id) => {
      const d = CARDS[id];
      if (!d) return '';
      const k = FAM[d.fam] ? FAM[d.fam].k : 'c';
      return d.num ? `<b class="k-${k}">${d.num}</b>` : `<b class="k-${k} lg-emo">${esc(d.name)}</b>`;
    }).join(' ');
  }
  function renderRow() {
    if (!G || G.mode !== 'play') { el.row.innerHTML = ''; el.rowInfo.textContent = ''; return; }
    const lines = [];
    const past = (G.log || []).slice(-6).reverse();
    let lastS = G.seduta;
    for (const e of past) {
      if (e.s !== lastS) { lines.push(`<div class="lg-sep">${t('v5.log.sed', { n: e.s }, 'seduta ' + e.s)}</div>`); lastS = e.s; }
      let ev = '';
      if (e.ev === 'win') ev = ` <span class="k-t">${t('v5.log.win', null, 'piange')}</span>`;
      else if (e.ev === 'lost') ev = ` <span class="k-r">${t('v8.log.lost', null, 'soglia mancata')}</span>`;
      lines.push(`<div class="lg-row"><span class="lg-n">${t('v8.log.fila', { n: e.n }, 'fila ' + e.n)}</span> ${e.ids.length ? logCards(e.ids) : '<i>-</i>'} <span class="muted">${e.sum}&times;${e.mult}</span> <b class="k-t">${e.pts}</b>${ev}</div>`);
    }
    if (!lines.length) lines.push(`<div class="lg-row"><i class="muted">${t('v7.log.none', null, 'ancora niente')}</i></div>`);
    el.row.innerHTML = `<div class="lg">${lines.join('')}</div>`;
    el.rowInfo.innerHTML = `<span class="lg-h">${t('v5.log.title', null, 'cronologia')}</span>`;
  }

  // Scheda della carta: compare subito accanto alla carta sotto il mouse
  function cardTipHtml(c, where) {
    const d = def(c);
    let html = `<div class="tip-name k-${cardColor(c)}">${esc(d.name)}${d.num ? ` <span class="muted">${d.num}</span>` : ''}</div>`;
    if (!d.num) html += `<div class="tip-fx">${esc(d.desc)}</div>`;
    if (d.kind && KINDS[d.kind]) html += `<div class="tip-ex muted">${esc(t('v7.jolly', null, 'Jolly'))} :: ${esc(KINDS[d.kind].name)}</div>`;
    if (!G || G.mode !== 'play' || !d.num) return html;
    if (where === 'wait') {
      html += `<div class="tip-ex muted">${esc(t('v8.waitTip', null, 'In attesa: la puoi usare solo nella seconda fila, insieme alle due carte che tieni.'))}</div>`;
    } else if (where === 'hand') {
      if (G.row.length >= ROW_MAX) {
        html += `<div class="tip-pts muted">${esc(t('v7.full', null, 'La fila e\' piena: trascinala su una carta della fila per scambiarle.'))}</div>`;
      } else {
        const a0 = R.attackOf(G);
        const a1 = R.attackOf(G, G.row.concat([c]));
        const sp = a1.sc.spaces[G.row.length - 1];
        const parts = [`<b class="k-t">${a1.pts - a0.pts >= 0 ? '+' : ''}${a1.pts - a0.pts}</b>`];
        if (sp) parts.push(`<b class="k-a">${esc(LINK_NAME[sp.k]())} +${sp.v}</b>`);
        if (a1.win) parts.push(`<b class="k-t">${esc(t('v3.t.win', null, 'piange!'))}</b>`);
        html += `<div class="tip-pts"><i>${esc(t('v7.atEnd', null, 'in fondo alla fila'))}</i> ${parts.join(' &middot; ')}</div>`;
      }
    } else if (where === 'row') {
      const i = G.row.indexOf(c);
      const sc = R.attackOf(G).sc;
      const near = [sc.spaces[i - 1], sc.spaces[i]].filter(Boolean).map((sp) => `${esc(LINK_NAME[sp.k]())} +${sp.v}`);
      if (near.length) html += `<div class="tip-pts"><i>${esc(t('v7.here', null, 'in questo posto'))}</i> <b class="k-a">${near.join(' &middot; ')}</b></div>`;
      html += `<div class="tip-ex muted">${esc(t('v7.take', null, 'Clic per riprenderla in mano, trascinala per cambiarle posto.'))}</div>`;
    }
    return html;
  }
  function showTip(node, c, where) {
    const tip = $('card-tip');
    if (!tip || !c) return;
    tip.innerHTML = cardTipHtml(c, where);
    tip.classList.remove('hidden');
    // la scheda sta sempre a destra, centrata in verticale
    tip.classList.remove('side');
    tip.classList.add('right-mid');
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    tip.style.left = `${Math.round(window.innerWidth - tw - 24)}px`;
    tip.style.top = `${Math.round(clamp((window.innerHeight - th) / 2, 8, window.innerHeight - th - 8))}px`;
  }
  function hideTip() {
    const tip = $('card-tip');
    if (tip) tip.classList.add('hidden');
  }
  function cardInfo() { /* sostituita dalla scheda accanto alla carta */ }

  let prevHand = new Set();
  function renderHand() {
    const playing = G && G.mode === 'play';
    el.end.disabled = !playing || busy;
    el.end.classList.toggle('ready', !!(playing && !busy && G.row.length >= ROW_MAX));
    const need = el.end.querySelector('.end-need') || el.end.appendChild(Object.assign(document.createElement('span'), { className: 'end-need' }));
    const miss = playing ? ROW_MAX - G.row.length : 0;
    need.textContent = miss > 0 ? t('v8.need', { n: miss }, miss === 1 ? 'manca 1 carta' : `mancano ${miss} carte`) : '';
    el.end.querySelector('kbd').style.display = miss > 0 ? 'none' : '';
    renderDiscard();
    if (!playing) { el.hand.innerHTML = ''; el.piles.textContent = ''; return; }
    const tutCards = tut.active ? tut.allowed() : null;
    const full = G.row.length >= ROW_MAX;
    let fresh = 0;
    el.hand.innerHTML = G.hand.map((c, i) => {
      const drawn = !prevHand.has(c.uid);
      const ok = !busy && (!tutCards || tutCards.includes(c.uid));
      const cls = [ok ? '' : 'dim', full && ok ? 'row-full' : '', tutCards && tutCards.includes(c.uid) ? 'tut-target' : ''];
      let preview = '';
      if (R.partnersOf(G, c).length) { cls.push('bond'); preview = `<span class="k-a">${esc(t('v3.bond', null, 'legame'))}</span>`; }
      let fan = '';
      if (drawn) { cls.push('drawn'); fan += `--fd:${(fresh++ * 0.07).toFixed(2)}s`; }
      return cardHtml(c, { cls, style: fan, data: `data-hand="${i}"`, preview, previewHtml: true });
    }).join('') + (G.wait && G.wait.length ? `<div class="wait-sep"><span>${t('v8.wait', null, 'in attesa')}</span><small>${t('v8.wait2', null, 'per la fila 2')}</small></div>`
      + G.wait.map((c, i) => cardHtml(c, { cls: ['waiting', prevHand.has(c.uid) ? '' : 'drawn'], data: `data-wait="${i}"`, preview: '&nbsp;', previewHtml: true })).join('') : '');
    prevHand = new Set(G.hand.concat(G.wait || []).map((c) => c.uid));
    // la carta mostra il dorso, si gira a meta' animazione
    const back = backArtHtml();
    el.hand.querySelectorAll('.card.drawn').forEach((n) => {
      const pre = n.querySelector('pre');
      if (!pre) return;
      const front = pre.innerHTML;
      const delay = parseFloat(n.style.getPropertyValue('--fd')) * 1000 || 0;
      pre.innerHTML = back;
      pre.classList.add('back');
      setTimeout(() => { pre.innerHTML = front; pre.classList.remove('back'); }, delay + 210);
    });
    const first = el.hand.firstElementChild;
    if (first) {
      // sempre la stessa grandezza: le carte della mano e quelle in attesa, un po' piu' piccole
      const n = S.HAND + S.WAIT * 0.85 + 1.2;
      // niente sovrapposizioni: se non ci stanno, le carte si rimpiccioliscono tutte insieme
      el.hand.style.setProperty('--hz', '1');
      const fr = first.getBoundingClientRect();
      const w = fr.width;
      const gap = 14;
      const need = n * (w + gap);
      const eb = el.end.getBoundingClientRect();
      const avail = Math.min((el.hand.closest('.s-bottom') || document.body).clientWidth - 24, window.innerWidth - 2 * ((eb.width || 110) + 44));
      // e in altezza la mano non prende piu' di un quarto dello schermo (la fila e l'occhio stanno sopra)
      const hz = Math.min(1, need > avail ? avail / need : 1, (window.innerHeight * 0.26) / Math.max(1, fr.height));
      el.hand.style.setProperty('--hz', hz.toFixed(3));
    }
    el.piles.textContent = '';
    requestAnimationFrame(drawBondThreads);
    clearTimeout(threadTimer);
    threadTimer = setTimeout(drawBondThreads, 750);
  }

  // Lo sguardo si posa su una carta: un breve effetto solo sulla carta (anelli rossi e un lampo), poi sparisce
  let lastGazeUid = null;
  function drawGazeBeam() {
    const node = G && G.mode === 'play' && !G.hidden ? el.hand.querySelector('.card.eyed') : null;
    if (!node) { lastGazeUid = null; return; }
    if (lastGazeUid === G.gaze) return;
    lastGazeUid = G.gaze;
    const pre = node.querySelector('pre');
    if (!pre) return;
    const fx = document.createElement('div');
    fx.className = 'gaze-hit';
    fx.innerHTML = '<i></i><i></i><i></i>';
    pre.appendChild(fx);
    node.classList.add('gaze-land');
    setTimeout(() => { fx.remove(); node.classList.remove('gaze-land'); }, 1700);
  }

  // Fili dorati tra le carte legate che hai in mano (es. Insulto e Carezza)
  let threadTimer = 0;
  function drawBondThreads() {
    drawGazeBeam();
    let svg = document.querySelector('svg.bond-threads');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'bond-threads');
      document.body.appendChild(svg);
    }
    if (!G || G.mode !== 'play' || G.occhiate <= 0) { svg.innerHTML = ''; return; }
    svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
    const nodes = [...el.hand.querySelectorAll('.card[data-hand]')];
    let paths = '';
    for (let i = 0; i < G.hand.length; i++) {
      for (let j = i + 1; j < G.hand.length; j++) {
        const a = def(G.hand[i]);
        const b = def(G.hand[j]);
        if (!a.bond || a.bond !== b.bond || G.hand[i].id === G.hand[j].id) continue;
        const na = nodes[i] && nodes[i].querySelector('pre');
        const nb = nodes[j] && nodes[j].querySelector('pre');
        if (!na || !nb) continue;
        const ra = na.getBoundingClientRect();
        const rb = nb.getBoundingClientRect();
        const x1 = ra.left + ra.width / 2;
        const x2 = rb.left + rb.width / 2;
        const y1 = ra.top + 4;
        const y2 = rb.top + 4;
        const lift = 26 + Math.abs(x2 - x1) * 0.12;
        const live = hoverIdx === i || hoverIdx === j;
        const blocked = G.hand[i].uid === G.gaze || G.hand[j].uid === G.gaze;
        paths += `<path class="${live ? 'live' : ''}" style="${blocked ? 'opacity:0.25' : ''}" d="M${x1.toFixed(1)} ${y1.toFixed(1)} C${x1.toFixed(1)} ${(y1 - lift).toFixed(1)} ${x2.toFixed(1)} ${(y2 - lift).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
      }
    }
    svg.innerHTML = paths;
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
  const BUILD = '2026-12-11-sguardo';
  function deckInfo() {
    const ids = {};
    for (const c of G.deck) ids[c.id] = (ids[c.id] || 0) + 1;
    return { carte: G.deck.length, carte_per_tipo: ids };
  }
  function sedutaInfo() {
    return {
      soglia: G.target, turni: G.turno, tristezza: G.emo.t, rabbia: G.emo.r, paura: G.emo.p,
      lucidita: G.luc, lacrime: G.lacrime, mazzo: deckInfo(), combo: G.stats.combos || 0,
      esplosioni: G.stats.explosions || 0, nascosto: G.stats.hides || 0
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
      else if (G.mode === 'victory') kind = 'victory';
    }
    document.body.classList.toggle('title-screen', kind === 'title' && !G);
    document.body.classList.toggle('setup-screen', kind === 'setup' && !G);
    el.modal.classList.toggle('hidden', !kind);
    el.modal.classList.toggle('see', kind === 'settings' && cinema);
    el.modal.classList.toggle('page', kind === 'settings' && !cinema);
    el.modal.classList.toggle('wide', kind === 'guide');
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
      const gift = (S.UNLOCKS || []).find((u) => u.fam === modal.feature);
      b.innerHTML = `<div class="tag-new">${t('news.tag', { n: G.seduta })}</div><h2>${t('v5.news.' + modal.feature + '.t', null, n.title)}</h2><p>${t('v5.news.' + modal.feature, null, n.text)}</p>
        ${gift ? `<div class="news-gift">${gift.gift.map((id) => cardHtml(mk(id), { cls: 'static' })).join('')}</div>` : ''}
        ${G.boss && modal.feature === 'boss' ? `<p><b>${BOSSES[G.boss].name}:</b> ${BOSSES[G.boss].desc}</p>` : ''}
        <div class="btn-row">${btn('close-news', t('news.ok'), true)}${btn('help-off', t('news.hide'))}</div>`;
    } else if (kind === 'won') {
      const last = G.seduta >= S.SEDUTE;
      b.innerHTML = `<h2>${t('won.title')}</h2>
        <p>${t('v8.won', { n: G.seduta, p: G.emo.t, s: G.target }, `L'occhio ha pianto alla seduta <b>${G.seduta}</b>: <b class="k-t">${G.emo.t}</b> punti su ${G.target}.`)}</p>
        <p class="muted">${last ? t('v8.wonLast', null, 'Era l\'ultima seduta.') : G.jolly.length < S.JOLLY_MAX ? t('v8.wonNext', null, 'L\'Ottico ti aspetta con tre jolly: ne scegli uno.') : ''}</p>
        <div class="btn-row">${btn('continue', last ? t('v8.end', null, 'Avanti') : G.jolly.length < S.JOLLY_MAX ? t('won.shop') : t('common.next'), true)}</div>`;
    } else if (kind === 'victory') {
      b.innerHTML = `<div class="tag-new">${t('v8.vic.tag', null, 'quattro lacrime')}</div><h2>${t('v8.vic.t', null, 'Ha chiuso gli occhi.')}</h2>
        <p>${t('v8.vic', null, 'Hai fatto piangere l\'occhio in tutte e quattro le sedute.')}</p>
        <p class="muted">${t('v8.vic.j', null, 'I tuoi jolly')}: ${G.jolly.map((id) => `<b class="k-a">${esc(CARDS[id].name)}</b>`).join(', ') || '-'}</p>
        ${runSummaryHtml()}
        <div class="btn-row">${btn('again', t('lost.again'), true)}${btn('share-img', t('sum.share'))}${btn('restart', t('lost.menu'))}</div>`;
    } else if (kind === 'shop') {
      // tre jolly, uno per famiglia: ne scegli uno
      const items = G.shop.map((it, i) => {
        const d = def(it.card);
        return `<div class="shop-item">${cardHtml(it.card, { cls: 'static' })}<div class="shop-info"><b class="k-a">${esc(KINDS[d.kind].name)}</b></div>
          <button class="ab primary" type="button" data-buy="${i}">${t('v8.pick', null, 'scegli')}</button></div>`;
      }).join('');
      const mine = G.jolly.map((id) => `<b class="k-a">${esc(CARDS[id].name)}</b>`).join(', ');
      b.innerHTML = `<div class="fit"><h2>${t('shop.title')}</h2>
        <p>${t('v8.shop', { n: G.seduta + 1, s: S.targetFor(G.seduta + 1) }, `Scegli un jolly: resta attivo accanto all'occhio e si attiva da solo. Prossima seduta: <b>${G.seduta + 1}</b>, soglia <b class="k-t">${S.targetFor(G.seduta + 1)}</b>.`)}</p>
        ${mine ? `<p class="muted">${t('v8.shop.mine', null, 'Hai gi&agrave;')}: ${mine}</p>` : ''}
        <div class="row-c">${items}</div></div>`;
    } else if (kind === 'remove') {
      const order = (c) => FAM_KEYS.indexOf(def(c).fam);
      b.innerHTML = `<h2>${t('remove.title')}</h2><p class="muted">${t('remove.text')}</p>
        <div class="row-c">${G.deck.slice().sort((x, y) => order(x) - order(y)).map((c) => {
          const cost = R.removeCost(c);
          return cardHtml(c, { cls: 'static pick' + (G.lacrime < cost ? ' dim' : ''), data: `data-remove="${c.uid}"` });
        }).join('')}</div>
        <div class="btn-row">${btn('back', t('common.back'))}</div>`;
    } else if (kind === 'deck') {
      const order = (c) => FAM_KEYS.indexOf(def(c).fam);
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
        <p>${t('v8.lost', { s: G.seduta, p: G.emo.t, m: Math.max(0, G.target - G.emo.t), r: rec }, `Alla seduta <b>${G.seduta}</b> hai fatto <b class="k-t">${G.emo.t}</b> punti: ne mancavano <b>${Math.max(0, G.target - G.emo.t)}</b> alla soglia. Record: <b>${rec}</b>.`)}<br>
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
      const musicOn = !!(music && music.enabled);
      const vol = (act, v, on) => `<button class="vb" type="button" data-act="${act}" data-val="-0.17">-</button>${volBar(v, on)}<button class="vb" type="button" data-act="${act}" data-val="0.17">+</button>`;
      // schermata a se': due colonne (audio, gioco, schermo | occhio, carte), tutto in una pagina senza scroll
      b.innerHTML = `<div class="fit set-page"><h2>${t('set.title')}</h2><div class="set-cols"><div class="set-grid">
        ${head('set.h.audio')}
        <span>${t('side.sfx')}</span><div class="set-vol"><button class="ab ${sfx.on ? 'primary' : ''}" type="button" data-act="sfx-toggle">${sfx.on ? '[x]' : '[ ]'} ${t('set.on', null, 'attivi')}</button> ${vol('sfx-vol', sfx.volume, sfx.on)}</div>
        <span>${t('side.music')}</span><div class="set-vol"><button class="ab ${musicOn ? 'primary' : ''}" type="button" data-act="music-toggle">${musicOn ? '[x]' : '[ ]'} ${t('set.on', null, 'attivi')} [m]</button> ${vol('music-vol', musicVol, musicOn)}</div>
        ${head('set.h.game')}
        <span>${t('start.lang')}</span><div>
          <button class="ab ${LANG === 'it' ? 'primary' : ''}" type="button" data-act="lang-it">${LANG === 'it' ? '(o)' : '( )'} italiano</button>
          <button class="ab ${LANG === 'en' ? 'primary' : ''}" type="button" data-act="lang-en">${LANG === 'en' ? '(o)' : '( )'} english</button></div>
        <span>${t('set.help', null, 'aiuto')}</span><div><button class="ab ${help ? 'primary' : ''}" type="button" data-act="help-toggle">${help ? '[x]' : '[ ]'} ${t('start.help')}</button></div>
        <span>${t('set.scenes', null, 'cinematiche')}</span><div>${tog('scenes', t('set.scenesOn', null, 'scene horror e scena della carta che fa piangere l\'occhio'))}</div>
        ${head('set.h.screen')}
        <span>${t('set.screen')}</span><div>${tog('crt', t('set.crt'))} ${tog('calm', t('set.calm'))}</div>
        <span>${t('set.detail')}</span><div>${opt('detail', EYE_OPTS.detail)}</div>
      </div><div class="set-grid">
        ${head('set.h.eye')}
        <span>${t('set.size')}</span><div><button class="ab" type="button" data-set="zoom" data-val="-0.1">-</button> <b>${eyeSet.zoom.toFixed(1)}x</b> <button class="ab" type="button" data-set="zoom" data-val="0.1">+</button></div>
        <span>${t('set.chars')}</span><div>${opt('charset', EYE_OPTS.charset)}</div>
        <span>${t('set.colors')}</span><div>${opt('theme', EYE_OPTS.theme)}</div>
        <span>${t('set.iris')}</span><div>${opt('iris', EYE_OPTS.iris)}${eyeSet.theme !== 'iride' ? ` <i>${t('set.irisNote')}</i>` : ''}</div>
        <span>${t('set.stroke')}</span><div>${tog('edges', t('set.edges'))} ${tog('dither', t('set.dither'))}</div>
        <span>${t('set.glint')}</span><div>${opt('glint', EYE_OPTS.glint)}</div>
        <span>${t('set.morph')}</span><div>${opt('morph', EYE_OPTS.morph)}${G && G.boss ? ` <i>${t('set.bossNote')}</i>` : ''}</div>
        ${cinema ? `<span>${t('set.pose')}</span><div>${opt('pose', EYE_OPTS.pose)}</div>
        <span>${t('set.gaze')}</span><div>${opt('gaze', EYE_OPTS.gaze)}</div>` : ''}
        ${head('set.h.cards')}
        <span>${t('set.cards')}</span><div>${opt('cards', EYE_OPTS.cards)}</div>
      </div></div>
      <div class="btn-row"><button class="ab" type="button" data-set="reset">${t('set.reset')}</button>${cinema ? btn('snap', t('set.snap')) : ''}${btn('back', t('common.close'), true)}</div></div>`;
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
      const numRow = (ids) => ids.map((id) => cardHtml(mk(id), { cls: 'static' })).join('');
      const nums = `<h3>&gt; ${t('v8.cat.deck', null, 'Il mazzo (sempre le stesse 9 carte)')}</h3>
        <div class="cat-item cat-nums"><div class="cat-row">${numRow(['c3', 'c4', 'c4', 'c5', 'c6'])}</div><div class="cat-text"><b class="k-c">${esc(FAM.blu.name)}</b>: 3 4 4 5 6</div></div>
        <div class="cat-item cat-nums"><div class="cat-row">${numRow(['r4', 'r5', 'r6', 'r7'])}</div><div class="cat-text"><b class="k-r">${esc(FAM.rosso.name)}</b>: 4 5 6 7</div></div>`;
      const openNow = G ? G.open : (store.get('jollyOpen', null) || S.START_JOLLY);
      const jolly = S.KIND_KEYS.map((kd) => {
        const ids = S.JOLLY_KEYS.filter((id) => CARDS[id].kind === kd);
        return `<h3>&gt; ${esc(KINDS[kd].sym)} ${esc(KINDS[kd].name)}</h3><div class="cat-list">` + ids.map((id) => {
          const d = CARDS[id];
          const lock = !openNow.includes(id) && S.QUESTS[id];
          return lock ? `<div class="cat-line locked"><b>${esc(d.name)}</b> <span class="muted">${esc(t('v8.locked', null, 'da sbloccare'))}: ${esc(S.QUESTS[id].text)}</span></div>`
            : `<div class="cat-line"><b class="k-a">${esc(d.name)}</b> <span>${esc(d.desc)}</span></div>`;
        }).join('') + '</div>';
      }).join('');
      b.innerHTML = `<h2>${t('cat.title')}</h2><div class="catalog">
        <p>${t('v8.catIntro', null, 'Le carte fanno la <b>somma</b>; gli incastri fra vicine fanno il <b>moltiplicatore</b>. I jolly li scegli dall\'Ottico: restano accanto all\'occhio e si attivano da soli (al massimo 3, tutti diversi). Quelli grigi si sbloccano con un\'impresa e restano sbloccati per sempre.')}</p>
        ${nums}${jolly}
      </div><div class="btn-row">${btn('back', t('common.close'), true)}</div>`;
    } else if (kind === 'guide') {
      b.innerHTML = `<h2>${t('guide.title')}</h2><div class="guide">
        <h3>&gt; ${t('v4.g.goal.h', null, 'Lo scopo')}</h3>
        <p>${t('v8.g.goal', null, 'Fai <b class="k-t">piangere</b> l\'occhio: in ogni seduta hai <b>due file</b> da quattro carte per arrivare alla soglia (<b>160, 190, 220, 250</b>). Quattro sedute per vincere; se manchi una soglia, la partita finisce.')}</p>
        <h3>&gt; ${t('v8.g.turn.h', null, 'Le due file')}</h3>
        <p>${t('v8.g.turn', null, 'Hai <b>6 carte</b> in mano; altre <b>3</b> sono scoperte <b>in attesa</b>.<br><b>Fila 1</b>: metti 4 carte della mano nei posti, in ordine, e premi <b>chiudi lo sguardo</b>.<br><b>Fila 2</b>: le 2 che hai tenuto e le 3 in attesa: ne usi 4. Quella esclusa non conta.')}</p>
        <h3>&gt; ${t('v8.g.pts.h', null, 'I punti')}</h3>
        <p>${t('v8.g.pts', null, '<b>somma delle carte &times; moltiplicatore</b>. Il moltiplicatore parte da &times;1 e cresce con gli incastri fra carte vicine:<br><b class="k-a">+1 passo</b>: stesso colore, differenza di 1 (su o gi&ugrave;).<br><b class="k-a">+2 coppia</b>: stesso numero, anche di colori diversi.<br>Esempio: <b class="k-c">5</b> <b class="k-r">5 6</b> <b class="k-c">6</b> = 22 &times; 6 = <b>132</b>.')}</p>
        <h3>&gt; ${t('v8.g.plan.h', null, 'Il trucco')}</h3>
        <p>${t('v8.g.plan', null, 'Guarda le carte in attesa prima di chiudere la prima fila: a volte conviene tenere due carte che fanno coppia con quelle in attesa.')}</p>
        <h3>&gt; ${t('v7.g.jolly.h', null, 'I jolly')}</h3>
        <p>${t('v8.g.jolly', null, 'Dopo ogni lacrima l\'Ottico ti offre tre jolly, uno per famiglia (somma, moltiplicatore, incastri): ne scegli uno. Resta attivo in alto a destra e si attiva da solo. Al massimo 3. All\'inizio l\'Ottico ne conosce solo 6: gli altri si <b>sbloccano giocando</b> (le imprese sono nel catalogo delle carte).')}</p>
        <p class="muted">${t('v4.save', null, 'La partita si salva da sola tra una seduta e l\'altra.')}<br>${t('v8.keys', null, 'Tasti: 1-6 mette una carta nella fila, Backspace la riprende, spazio chiude lo sguardo, m suono.')}</p>
      </div><div class="btn-row">${btn('back', t('common.close'), true)}</div>`;
    }
    fitModal();
  }

  // Il negozio deve stare tutto in una schermata: se non ci sta, lo rimpicciolisce invece di farlo scorrere
  function fitModal() {
    const box = el.box;
    const fit = box && box.querySelector(':scope > .fit');
    box.classList.toggle('no-scroll', !!fit);
    if (!fit) return;
    fit.style.zoom = '';
    for (let k = 0; k < 3; k++) {
      const need = box.scrollHeight;
      const have = box.clientHeight;
      if (need <= have + 1) break;
      const z = (parseFloat(fit.style.zoom) || 1) * (have / need);
      fit.style.zoom = Math.max(0.5, z - 0.005).toFixed(3);
    }
  }
  window.addEventListener('resize', () => { if (!el.modal.classList.contains('hidden')) fitModal(); });

  /* ---- Guida iniziale passo passo ---- */
  const tut = {
    active: false,
    step: 0,
    steps: [
      { text: 'Questo occhio ti giudica. Devi <b>farlo piangere</b>: in ogni seduta hai <b>due file</b> da quattro carte per svuotare il suo <b class="k-t">Sguardo</b> (la barra in alto). Qui la soglia &egrave; <b>160</b>.', target: '#beats-big', button: true, say: 'first' },
      { text: 'Hai <b>6 carte</b> in mano. Le <b>3 a destra</b> sono <b>in attesa</b>: le userai solo nella seconda fila, insieme alle due carte che terrai.', target: '#hand', button: true },
      { text: 'Una fila vale <b>somma delle carte &times; moltiplicatore</b>. Il moltiplicatore cresce con gli <b>incastri</b> fra carte vicine. Metti il <b class="k-c">3 blu</b>.', target: '#slots', wait: 'card', cards: (g) => g.hand.filter((c) => c.id === 'c3').slice(0, 1).map((c) => c.uid) },
      { text: 'Ora il <b class="k-c">4 blu</b>: stesso colore e differenza di 1 = <b class="k-a">passo, +1</b>. Guarda lo spazio fra le due carte.', target: '#slots', wait: 'card', cards: (g) => g.hand.filter((c) => c.id === 'c4').slice(0, 1).map((c) => c.uid) },
      { text: 'Il <b class="k-r">4 rosso</b>: stesso numero, anche se il colore &egrave; diverso = <b class="k-a">coppia, +2</b>.', target: '#slots', wait: 'card', cards: (g) => g.hand.filter((c) => c.id === 'r4').slice(0, 1).map((c) => c.uid) },
      { text: 'Il 5 e il 6 blu conviene <b>tenerli</b>: in attesa ci sono il 5 e il 6 rossi, che faranno coppia con loro. Metti il <b class="k-r">7 rosso</b> (non incastra: lo spazio vale 0).', target: '#slots', wait: 'card', cards: (g) => g.hand.filter((c) => c.id === 'r7').slice(0, 1).map((c) => c.uid) },
      { text: 'Somma 18 &times; 4 = 72. Sembra poco, ma la seconda fila far&agrave; molto di pi&ugrave;. Puoi spostare le carte trascinandole, o riprenderle con un clic. Ora premi <b>Chiudi lo sguardo</b>.', target: '#btn-end', wait: 'beat' },
      { text: 'Seconda fila: il 5 e il 6 blu che hai tenuto, pi&ugrave; quelli in attesa. Forma <b class="k-c">5</b> <b class="k-r">5 6</b> <b class="k-c">6</b>: coppia, passo, coppia.', target: '#slots', wait: 'full',
        cards: (g) => { const want = ['c5', 'r5', 'r6', 'c6'][g.row.length]; return g.hand.filter((c) => c.id === want).slice(0, 1).map((c) => c.uid); } },
      { text: '22 &times; 6 = 132: con la prima fila fanno 204, sopra la soglia. Se avessi giocato subito 4 5 6 blu e il 4 rosso, ti saresti fermato a 161, appena sopra: pianificare le due file conta. Chiudi lo sguardo. Dopo ogni lacrima l\'<b>Ottico</b> ti fa scegliere un <b class="k-a">jolly</b>.', target: '#btn-end', wait: 'beat' }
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
    el.tutText.innerHTML = t('v8.tut.' + tut.step, null, s.text);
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
  // (versione breve: tutorial, trailer o cinematiche spente)
  function startDefeat() {
    defeat = true;
    reaction = null;
    if (sceneOn()) return startSeen();
    if (eye) eye.noBlink = true;
    document.body.classList.add('defeat');
    layoutEye(true);
    aimCamera('R');
    // Alla fine dello sguardo un solo battito lento, poi la schermata di fine
    setTimeout(() => { if (defeat && eye) { eye.noBlink = false; eye.triggerBlink(false, false, 0.9); } }, 4100);
  }

  /* ---- Sconfitta "Ti ha visto" (circa 12 secondi, si salta con un clic) ----
     silenzio e battito · l'interfaccia cola · la palpebra si chiude piano · nel buio si aprono tanti occhi
     che si girano insieme verso di te · un sussurro sempre diverso · gli occhi si chiudono, quello grande
     torna a tutto schermo e la pupilla inghiotte tutto · il conto su nero */
  let seenPose = '';
  let seen = null;
  const ROT = '#@%&*+=-:<>/';
  const WHISPERS = [
    'Non eri tu a guardare.', 'Ti ho sempre visto.', 'Adesso chiudi gli occhi tu.', 'Non smettere di guardarmi.',
    'Ti conosco a memoria.', 'Anche adesso ti guardo.', 'Non ti lascio andare.', 'Ogni volta torni da me.',
    'Guardati alle spalle.', 'Ora vedi come vedo io.', 'Ero dietro i tuoi occhi.', 'Sbatti le palpebre. Io no.',
    'Ti guardavo anche prima.', 'Resta. Ti guardo meglio.'
  ];
  function pickWhisper() {
    const n = WHISPERS.length;
    const recent = (store.get('whispers', []) || []).filter((i) => i < n);
    const pool = [...Array(n).keys()].filter((i) => !recent.includes(i));
    const k = pool[Math.floor(Math.random() * pool.length)];
    store.set('whispers', [k, ...recent].slice(0, Math.min(6, n - 1)));
    return t('seen.w' + k, null, WHISPERS[k]);
  }
  // i caratteri dell'interfaccia, ognuno al suo posto sullo schermo
  function grabChars(max) {
    const out = [];
    const roots = document.querySelectorAll('.s-side, .s-bottom, .speech:not(.hidden), .gaze-mark, .s-float, .banner');
    const nodes = [];
    roots.forEach((r) => {
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) if (n.nodeValue.trim()) nodes.push(n);
    });
    let total = 0;
    nodes.forEach((n) => { total += n.nodeValue.replace(/\s/g, '').length; });
    const keep = Math.min(1, max / Math.max(1, total));
    const range = document.createRange();
    const W = innerWidth;
    const H = innerHeight;
    for (const n of nodes) {
      const par = n.parentElement;
      if (!par) continue;
      const cs = getComputedStyle(par);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const txt = n.nodeValue;
      for (let i = 0; i < txt.length; i++) {
        const ch = txt[i];
        if (/\s/.test(ch) || Math.random() > keep) continue;
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
        out.push({ ch, x: r.left, y: r.top + r.height * 0.8, font, color: cs.color, vy: 0, a: 1, d: Math.random() * 1.4 + (1 - r.top / H) * 0.5, rot: Math.random() < 0.35 });
      }
    }
    return out;
  }
  // un occhietto: chiuso, socchiuso, aperto; la pupilla guarda (dx, dy) in -1..1
  function smallEye(ctx, e, open, dx, dy) {
    // l'occhio vero, in piccolo (cinematiche.js); se non c'e', quello disegnato a mano
    if (cine && cine.drawEye(ctx, e.x, e.y, e.size * 9, open, dx, dy, 1, 'visto')) return;
    const s = e.size;
    ctx.font = `500 ${s.toFixed(1)}px "JetBrains Mono", monospace`;
    const w = s * 0.6;
    const x0 = e.x - w * 4.5;
    const put = (str, row) => ctx.fillText(str, x0, e.y + (row - 1) * s * 1.05);
    if (open <= 0.05) { ctx.fillStyle = 'rgba(150,140,128,0.55)'; put(' ------- ', 1); return; }
    if (open < 0.6) {
      ctx.fillStyle = 'rgba(185,175,160,0.8)';
      put('(-=====-)', 1);
      ctx.fillStyle = '#c0394f';
      ctx.fillText('o', x0 + w * (4 + Math.round(dx * 2)), e.y);
      return;
    }
    ctx.fillStyle = 'rgba(205,195,178,0.9)';
    put(' .-~~~-. ', 0);
    put('(       )', 1);
    put(" '-...-' ", 2);
    const px = x0 + w * (4 + Math.round(dx * 2.4));
    const py = e.y + Math.round(dy * 0.6) * s * 0.35;
    ctx.fillStyle = '#e0485e';
    ctx.fillText('@', px, py);
  }
  function startSeen() {
    const calm = !!eyeSet.calm;
    const cv = document.createElement('canvas');
    cv.className = 'seen-fx';
    cv.setAttribute('aria-hidden', 'true');
    const pupil = document.createElement('div');
    pupil.className = 'seen-pupil';
    const skip = document.createElement('div');
    skip.className = 'seen-skip';
    skip.textContent = t('v3.skip', null, 'clic o spazio per saltare');
    document.body.append(cv, pupil, skip);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = innerWidth;
    const H = innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (eye) { eye.noBlink = true; eye.lidHold = 0; }
    closeTwin();
    if (music) music.setVolume(0);
    seenPose = 'fissa';
    const cur = { x: W / 2, y: H * 0.62 };
    const onMove = (e) => { cur.x = e.clientX; cur.y = e.clientY; };
    addEventListener('pointermove', onMove);
    // gli occhietti nel buio, lontani dal centro dove scorre il sussurro
    const eyes = [];
    for (let tries = 0; eyes.length < 30 && tries < 800; tries++) {
      const size = cine ? 12 + Math.random() * 16 : 9 + Math.random() * 12;
      const x = 50 + Math.random() * (W - 100);
      const y = 40 + Math.random() * (H - 70);
      if (Math.abs(x - W / 2) < 300 + size * 4 && Math.abs(y - H / 2) < 50 + size * 2.6) continue;
      if (eyes.some((o) => Math.abs(o.x - x) < (o.size + size) * 4.6 && Math.abs(o.y - y) < (o.size + size) * 2.7)) continue;
      eyes.push({ x, y, size, at: 0, look: [Math.random() * 2 - 1, Math.random() * 2 - 1], blinkAt: 0 });
    }
    eyes.sort(() => Math.random() - 0.5);
    let chars = [];
    const whisper = pickWhisper();
    const typed = []; // passi della frase: lettere giuste, sbagliate, pause e cancellature
    for (const ch of whisper) {
      if (/[a-z]/i.test(ch) && Math.random() < 0.16) {
        const wrong = 'abcdefghilmnoprstuvz'[Math.floor(Math.random() * 20)];
        typed.push(['+', wrong], ['p'], ['-'], ['p']);
      }
      typed.push(['+', ch]);
    }
    const T = { melt: 0.9, close: 3.0, dark: 4.8, eyes: 5.3, turn: 7.9, say: 8.3, shut: 11.0, big: 11.4, gulp: 11.9, end: 12.6 };
    const t0 = performance.now();
    let raf = 0;
    let stage = '';
    const beats = [0.1, 1.5, 3.0, 4.6];
    let beatI = 0;
    let txt = '';
    let typeI = 0;
    let typeNext = 0;
    let lastStep = 0;
    const once = (name) => { if (stage.includes('|' + name + '|')) return false; stage += '|' + name + '|'; return true; };
    const tick = () => {
      const el2 = (performance.now() - t0) / 1000;
      const dt = Math.min(0.05, el2 - lastStep);
      lastStep = el2;
      // il battito rallenta e poi si ferma
      if (beatI < beats.length && el2 >= beats[beatI]) { sfx.beat(1 - beatI * 0.18); beatI++; }
      if (el2 >= T.melt && once('melt')) {
        chars = grabChars(4200);
        document.body.classList.add('seen');
      }
      if (el2 >= T.close && once('close')) sfx.lid();
      if (eye && el2 >= T.close && el2 < T.big) eye.lidHold = Math.min(1, (el2 - T.close) / (T.dark - T.close - 0.2));
      if (el2 >= T.dark && once('dark')) document.body.classList.add('seen-dark');
      if (el2 >= T.big && once('big')) {
        if (eye) { eye.lidHold = 0; eye.noBlink = true; }
        seenPose = 'visto';
        document.body.classList.remove('seen-dark');
        document.body.classList.add('seen-big');
        aimCamera('R');
        sfx.scare();
        if (!calm) { glitch(1); shake(); }
        if (eye) eye.addBurst(1);
      }
      if (el2 >= T.gulp && once('gulp')) {
        // la camera ha portato l'occhio al centro dello schermo: la pupilla si apre da li'
        pupil.style.left = W / 2 + 'px';
        pupil.style.top = H / 2 + 'px';
        pupil.classList.add('go');
      }
      // disegno
      ctx.clearRect(0, 0, W, H);
      const darkA = clamp((el2 - T.close) / (T.dark - T.close), 0, 1);
      if (darkA > 0 && el2 < T.big) { ctx.fillStyle = `rgba(0,0,0,${darkA.toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
      // l'interfaccia cola: le lettere cadono, marciscono e si spengono
      if (chars.length && el2 < T.eyes) {
        const tm = el2 - T.melt;
        for (const c of chars) {
          if (tm > c.d) { c.vy += 700 * dt * (0.5 + c.d * 0.4); c.y += c.vy * dt; c.a -= dt * 0.5; }
          if (c.a <= 0 || c.y > H + 20) continue;
          if (c.rot && tm > c.d && Math.random() < 0.08) c.ch = ROT[Math.floor(Math.random() * ROT.length)];
          ctx.globalAlpha = c.a;
          ctx.font = c.font;
          ctx.fillStyle = c.color;
          ctx.fillText(c.ch, c.x, c.y);
        }
        ctx.globalAlpha = 1;
      }
      // gli occhietti
      if (el2 >= T.eyes && el2 < T.big) {
        const span = T.turn - T.eyes - 0.3;
        eyes.forEach((e, i) => {
          const at = T.eyes + (i / eyes.length) * span;
          if (el2 < at) return;
          if (!e.at) { e.at = at; sfx.peep(); }
          let open = clamp((el2 - at) / 0.35, 0, 1);
          if (el2 >= T.shut) open = 0;
          else if (e.blinkAt && el2 - e.blinkAt < 0.14) open = 0.3;
          else if (el2 < T.turn && Math.random() < dt * 0.15) e.blinkAt = el2;
          let dx = e.look[0];
          let dy = e.look[1];
          if (el2 >= T.turn) {
            const vx = cur.x - e.x;
            const vy = cur.y - e.y;
            const d = Math.hypot(vx, vy) || 1;
            dx = vx / d;
            dy = vy / d;
          } else if (Math.random() < dt * 0.4) e.look = [Math.random() * 2 - 1, Math.random() * 2 - 1];
          smallEye(ctx, e, open, dx, dy);
        });
        if (el2 >= T.turn && once('turn')) sfx.snap();
      }
      // il sussurro, lettera per lettera, con qualche errore che si corregge da solo
      if (el2 >= T.say && el2 < T.big) {
        if (once('whisper')) sfx.whisper(2.6);
        while (typeI < typed.length && el2 - T.say >= typeNext) {
          const [op, ch] = typed[typeI++];
          if (op === '+') { txt += ch; typeNext += ch === ' ' ? 0.05 : 0.07 + Math.random() * 0.06; }
          else if (op === '-') { txt = txt.slice(0, -1); typeNext += 0.05; }
          else typeNext += 0.22;
        }
        const fade = el2 >= T.shut ? clamp(1 - (el2 - T.shut) / 0.3, 0, 1) : 1;
        ctx.globalAlpha = fade;
        ctx.font = '500 26px "JetBrains Mono", monospace';
        ctx.fillStyle = '#d9d2c4';
        ctx.textAlign = 'center';
        const jx = calm ? 0 : (Math.random() - 0.5) * 1.4;
        ctx.fillText(txt + (Math.floor(el2 * 3) % 2 ? '_' : ' '), W / 2 + jx, H / 2 + 9);
        ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
      }
      if (el2 >= T.end) return end();
      raf = requestAnimationFrame(tick);
    };
    const end = () => {
      if (!seen) return;
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', onMove);
      removeEventListener('keydown', onKey, true);
      cv.remove();
      skip.remove();
      pupil.classList.add('go', 'full');
      if (eye) eye.lidHold = 0;
      seenPose = 'fissa';
      document.body.classList.remove('seen-dark', 'seen-big');
      document.body.classList.add('seen', 'seen-end');
      seen = null;
      scene = null;
    };
    const onKey = (e) => { if ([' ', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); end(); } };
    cv.addEventListener('click', end);
    skip.addEventListener('click', end);
    addEventListener('keydown', onKey, true);
    seen = { end };
    // la finestra di fine aspetta la fine della scena (holdFor guarda "scene")
    scene = { node: cv, raf: 0, timer: 0, end };
    raf = requestAnimationFrame(tick);
  }
  // Sguardo fatale: come la sconfitta sparisce l'interfaccia, ma qui la camera
  // si getta sull'occhio, lo schermo si ferma in un lampo e l'occhio si spezza e crolla
  function startFatal() {
    fatal = simTime;
    reaction = null;
    document.body.classList.add('fatal');
    layoutEye(true);
    aimCamera('R');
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
    aimCamera(null);
  }

  function endDefeat() {
    if (!defeat) return;
    if (seen) seen.end();
    defeat = false;
    seenPose = '';
    if (eye) { eye.noBlink = false; eye.lidHold = 0; }
    document.querySelectorAll('.seen-pupil, .seen-fx, .seen-skip').forEach((n) => n.remove());
    document.body.classList.remove('defeat', 'seen', 'seen-dark', 'seen-big', 'seen-end');
    if (music) music.setVolume(musicVol);
    layoutEye(true);
    aimCamera(null);
  }

  // Con due occhi la "telecamera" non puo' zoomare sul centro (li' c'e' il vuoto tra gli occhi):
  // punta su un occhio e lo porta al centro dello schermo mentre si avvicina
  function aimCamera(side) {
    const o = el.eyeOut;
    if (!side) { o.style.transformOrigin = ''; o.style.removeProperty('--cam-x'); o.style.removeProperty('--cam-y'); return; }
    const r = o.getBoundingClientRect();
    const ex = freeRect.cx + (twin ? (side === 'R' ? eyeSep : -eyeSep) : 0);
    const ey = freeRect.cy;
    o.style.transformOrigin = `${(ex - r.left).toFixed(1)}px ${(ey - r.top).toFixed(1)}px`;
    o.style.setProperty('--cam-x', `${(window.innerWidth / 2 - ex).toFixed(1)}px`);
    o.style.setProperty('--cam-y', `${(window.innerHeight / 2 - ey).toFixed(1)}px`);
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
  // Ogni combo ha la sua scena
  function comboAnim(k) {
    if (k === 'ritrovarsi') { react('allegro', 0.8); setTimeout(() => { react('piange', 1.3); tearRain(2, 250); }, 800); }
    else if (k === 'cameretta') { react('piange', 1.8); tearRain(4, 170); eyeClass('zoom', 700); }
    else if (k === 'scuse') { react('nervoso', 0.6); setTimeout(() => { react('piange', 1.2); eyeClass('glowpulse', 1000); }, 600); }
    else if (k === 'malignita') { react('paura', 1.3); eyeTremble(1, 0.3); eyeScan(0, 1.2); }
    else if (k === 'smascherato') { react('paura', 1.6); eyeTremble(1.3, 0.45); eyeClass('shrink', 700); }
  }
  function flushFx() {
    while (pending.length) {
      const [kind, args] = pending.shift();
      if (kind === 'fire') {
        // la fila colpisce: lo Sguardo scende
        const sc = args[0];
        const dt = sc.total;
        const share = dt / Math.max(1, G.target);
        if (dt > 0) {
          tearsAt(Math.max(1, Math.round(share * 40)), share);
          if (eye) eye.addBurst(clamp(share * 3, 0.1, 1));
          flashBar();
          sfx.hit(share);
          if (share >= 0.3) { glitch(share); hurt(); }
          if (eye && (share >= 0.2 || R.progress(G) > 0.6)) eye.triggerTear();
          eyeLook(0, -0.9, 0.45);
        }
        if (share >= 0.45) { react('piange', 1.4); say('strong', null, true); if (eye) eye.triggerBlink(false, true); }
        else if (sc.links >= 4) { react('nervoso', 1.1); say('mid'); }
        else if (dt > 0) { react('nervoso', 0.8); chatter('place', 0.25); }
      } else if (kind === 'safe') {
        banner(t('v7.safeBan', null, 'NON TI COLPISCE'), t('v7.safeSub', null, 'la Bugia lo trattiene, ma la Rabbia resta piena'), 'event', 2.4);
        react('nervoso', 1.2);
        eyeTremble(0.8, 0.25);
      } else if (kind === 'explode') {
        banner(t('ban.explode', null, 'ESPLODE'), t('v3.explodeSub', { n: args[0] }, 'ti colpisce forte, poi si sfoga'), 'hot', 3);
        react('furia', 2);
        shake();
        punch();
        hurt();
        glitch(0.8);
        sfx.hit(1);
        say('rabbia', null, true);
        floatText('-' + heartsTxt(args[0]), 'k-r', 50, 70);
        if (eye) eye.addBurst(1);
        eyeTremble(1.4, 0.55);
        eyeClass('rage', 1500);
        // colpo di scena: si apre un secondo occhio, furioso
        // con le cinematiche: prima la pelle si crepa e si strappa (solo se il colpo non e' quello fatale)
        const ripMs = cine && G && G.luc > 0 ? cine.rage(freeRect) : 0;
        setTimeout(() => openTwin(8), ripMs || 450);
        setTimeout(() => { if (eye) eye.addBurst(0.8); }, 350);
      } else if (kind === 'hide') {
        banner(t('v3.hide', null, 'SI NASCONDE'), t('v3.hideSub', null, 'in questo turno non ti attacca'), 'event', 3);
        if (eye) eye.triggerBlink(true, true);
        react('paura', 0.8);
        eyeTremble(0.9, 0.25);
        eyeClass('shrink', 900);
        sfx.heartbeat();
        say('fear', null, true);
      } else if (kind === 'attack') {
        const a = args[0];
        anim.attackAt = simTime;
        if (a.dmg > 0) {
          // carica: si stringe e ti punta, poi colpisce
          react('minaccia', 0.75);
          eyeLook(0, 0, 0.75);
          eyeClass('windup', 600);
          sfx.heartbeat();
          setTimeout(() => {
            floatText(`${(ATTACKS[a.id] || ATTACKS.fulmina).name.toUpperCase()}  -${heartsTxt(a.dmg)}`, 'k-r', 50, 62);
            react(a.dmg >= 3 ? 'furia' : 'arrabbiato', 0.9);
            punch();
            hurt();
            if (eye) eye.addBurst(0.3 + a.dmg * 0.2);
            if (a.dmg >= 2) shake();
            if (a.dmg >= 3) { eyeTremble(0.6, 0.3); glitch(0.6); }
            sfx.hit(0.3 + a.dmg * 0.2);
          }, 560);
        } else if (a.id === 'nascosto') {
          floatText(t('v3.hideSub', null, 'in questo turno non ti attacca'), 'k-v', 50, 62);
          react('nascosto', 1.2);
        } else {
          // ti osserva e basta: la Rabbia sale
          floatText(`+${a.tick || 1} ${EMO_NAME.r()}`, 'k-r', 50, 66);
        }
      } else if (kind === 'crollo') {
        track('seduta');
        onWinAch();
        if (eye) { eye.triggerTear(); eye.triggerTear(); eye.triggerBlink(true, true); }
        tearRain(10, 150);
        eyeClass('zoom', 1200);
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
        G.newGifts = [];
        if (G.newRecord) store.set('record', G.seduta);
        sfx.lost();
        if (G.newRecord) sfx.record();
      } else if (kind === 'newTurn') {
        // la seconda fila: le cinque in attesa arrivano in mano
        sfx.newBeat();
        sfx.shuffle();
        if (eye) eye.triggerBlink(false, false);
        eyeScan(0.2);
        // con le cinematiche: la pelle si crepa e si apre il secondo occhio, che resta per tutta la fila
        if (cine) { const ripMs = cine.secondEye(freeRect); if (ripMs) setTimeout(() => { if (G && G.mode === 'play' && G.fila === S.FILE) openTwin(3600); }, ripMs); }
        banner(t('v8.fila2', null, 'SECONDA FILA'), t('v8.fila2sub', { n: R.left(G) }, 'le due che hai tenuto e le tre in attesa · mancano ' + R.left(G)), 'event', 2.2);
        if (Math.random() < 0.6) say('beat');
      } else if (kind === 'unlock') {
        // jolly sbloccati: restano per sempre
        const open = new Set(store.get('jollyOpen', null) || S.START_JOLLY);
        for (const id of args[0]) open.add(id);
        store.set('jollyOpen', [...open]);
        args[0].forEach((id, i) => setTimeout(() => { toast(t('v8.unlock', null, 'JOLLY SBLOCCATO'), `${CARDS[id].name} :: ${S.QUESTS[id].text}`); sfx.coin(); }, 900 + i * 1600));
      } else if (kind === 'victory') {
        // con le cinematiche: chiude gli occhi... per ora. La finestra aspetta la fine della scena
        const fin = cine ? cine.finale(() => { holdModal = false; busy = false; update(); }) : 0;
        if (fin) { holdModal = true; busy = true; renderModal(); }
        if (eye) { eye.triggerTear(); eye.triggerTear(); }
        tearRain(24, 110);
        sfx.win();
        sfx.record();
        const prevRec = store.get('record', 0);
        G.newRecord = S.SEDUTE + 1 > prevRec;
        if (G.newRecord) store.set('record', S.SEDUTE + 1);
      }
    }
    // Commenti sui cambi di stato
    if (G && G.mode === 'play') {
      const tr = tier();
      if (tr > lastTier) say('tier', null, true);
      lastTier = tr;
      void lastFragile; void lastClosed;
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
    if (G.mode === 'lost' || G.mode === 'victory') { if (store.get('run', null)) store.set('run', null); return; }
    if (tut.active) return;
    store.set('run', G);
  }
  function savedRun() {
    const r = store.get('run', null);
    return r && r.v === 7 && Array.isArray(r.open) && Array.isArray(r.deck) && r.deck.every((c) => c.id && CARDS[c.id]) && r.emo && Array.isArray(r.jolly) && r.seduta >= 1 && r.mode !== 'lost' && r.mode !== 'victory' ? r : null;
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
    for (const k of ['hand', 'row', 'wait', 'drawPile', 'discard']) r[k] = (r[k] || []).map((c) => byUid.get(c.uid) || c);
    r.played = r.row;
    let top = 0;
    for (const k of ['deck', 'hand', 'row', 'wait', 'drawPile', 'discard']) for (const c of r[k] || []) top = Math.max(top, c.uid || 0);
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
    { id: 'catena5' }, { id: 'ricco' }, { id: 'seduta12' }, { id: 'seduta20' }, { id: 'frasi50' }, { id: 'oneshot' }, { id: 'mono' }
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
    if (G.turno === 1) achieve('oneshot');
    if (G.seduta >= 5 && G.luc >= LUC_MAX) achieve('mono');
  }

  /* ---- Azioni ---- */
  // Le novità dell'Ottico si spiegano quando entri nel negozio, le altre a inizio seduta
  const SHOP_FEATURES = ['shop', 'lenses', 'special', 'curse'];
  function maybeNews() {
    // un colore nuovo si presenta sempre: e' una regola che entra in gioco
    if (G && !DIRECTOR && (G.mode === 'play' || G.mode === 'shop') && G.news && NEWS[G.news]) { modal = { kind: 'news', feature: G.news }; return; }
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
    closeTwin();
    sessionVeil();
    chat.last = simTime; // le chiacchiere ripartono dall'inizio della seduta
    lastClosed = false;
    lastFragile = false;
    lastTier = 0;
    say('start', null, true);
    eyeScan(2.4);
  }

  /* ---- Schermata di scelta prima della partita ---- */
  // "Gioca": la prima volta parte la guida, poi si sceglie intensita' e occhio
  function playPressed() {
    if (!store.get('tutDone', false) && !store.get('noHelp', false)) return startGame(true);
    return startGame(false);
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
    closeTwin();
    boardAutoSave();
    endDefeat();
    endFatal();
    discardMode = false;
    marked = [];
    busy = false;
    const lvl = withTut ? 1 : clamp(store.get('level', 1), 1, store.get('maxLevel', 1));
    G = R.newRun({ open: store.get('jollyOpen', null) || undefined });
    track('inizio');
    modal = null;
    reaction = null;
    if (withTut) {
      // La mano della guida: il massimo subito sulla prima fila farebbe perdere la seduta
      const pick = (ids) => ids.map((id) => { const k = G.deck.find((x) => x.id === id && !x.tk); k.tk = true; return k; });
      G.hand = pick(['c3', 'c4', 'c5', 'c6', 'r4', 'r7']);
      G.wait = pick(['c4', 'r5', 'r6']);
      for (const k of G.deck) delete k.tk;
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

  /* ---- Cinematica della carta vincente ----
     Quando una carta fa piangere l'occhio, il suo disegno riempie lo schermo e si anima,
     con una frase tutta sua; poi si scioglie in lacrime. Si salta con un clic o un tasto,
     e si puo' spegnere nelle impostazioni ("scene delle carte"). */
  const SCENE_LINES = {
    foto: 'Quella foto. Allora sorrideva.',
    infanzia: 'L\'altalena cigola ancora, da qualche parte.',
    album: 'Pagina dopo pagina, tutti quelli che non ci sono piu\'.',
    diario: 'Ogni segreto scritto. Ogni lacrima asciugata sulla carta.',
    lettera: 'Non l\'hai mai spedita. Lui l\'ha letta lo stesso.',
    frecciata: 'Una parola sola, dritta nel punto giusto.',
    insulto: 'L\'hai detto. Non si puo\' piu\' ritirare.',
    verita: 'Lo specchio si incrina. La verita\' resta.',
    urlo: 'L\'urlo rimbomba finche\' qualcosa si rompe.',
    pacca: 'Una mano sulla spalla. A volte basta questo.',
    carezza: 'Nessuno lo toccava cosi\' da anni.',
    ninna: 'La ninna nanna di quando era piccolo.',
    respiro: 'Inspira. Espira. Lascia andare.',
    promessa: 'Una promessa da bambini. Lui ci ha creduto.',
    silenzio: 'Nel silenzio, finalmente, lo senti piangere.',
    ombra: 'L\'ombra sul muro ha la sua faccia.',
    sussurro: 'Un sussurro che non smette di ripetersi.',
    bugia: 'La maschera cade. Sotto, solo paura.',
    distrazione: 'Ha guardato altrove. Solo un attimo, abbastanza.',
    specchio: 'Si e\' visto. Davvero, per la prima volta.',
    eco: 'L\'eco torna indietro, sempre piu\' forte.'
  };
  const SCENE_MS = 4600;
  let scene = null;
  function sceneOn() { return eyeSet.scenes !== false && !DIRECTOR && !tut.active; }
  // le carte numero non hanno una frase loro: usano quella della famiglia
  const FAM_LINE = {
    blu: 'Bastava contare i giorni passati.',
    rosso: 'Ogni numero era un taglio.'
  };
  function playCardScene(card) {
    if (!card || !ArteC || !sceneOn()) return 0;
    const d = def(card);
    const id = card.id;
    const col = cardColor(card);
    const rgb = FAM_RGB[col] || [220, 220, 220];
    const fam = d.fam;
    const v = document.createElement('div');
    v.className = `card-scene k-${col} fam-${fam}`;
    v.innerHTML = `<div class="cs-in"><pre class="cs-art"></pre><div class="cs-name">${esc(d.name.toUpperCase())}</div>
      <div class="cs-line"></div></div><div class="cs-skip">${esc(t('v3.skip', null, 'clic o spazio per saltare'))}</div>`;
    document.body.appendChild(v);
    const art = v.querySelector('.cs-art');
    const lineEl = v.querySelector('.cs-line');
    const line = t('scene.' + id, null, SCENE_LINES[id] || FAM_LINE[fam] || '');
    const t0 = performance.now();
    let step = 0;
    const tick = () => {
      if (!scene || scene.node !== v) return;
      const el2 = (performance.now() - t0) / 1000;
      const k = Math.floor(el2 / 0.09);
      if (k !== step) {
        step = k;
        art.innerHTML = ArteC.html(id, Math.round(el2 / 0.09) * 0.09 + 0.3, 92, 62, rgb);
        lineEl.textContent = line.slice(0, Math.max(0, Math.floor((el2 - 0.7) * 30)));
      }
      scene.raf = requestAnimationFrame(tick);
    };
    const end = () => {
      if (!scene || scene.node !== v) return;
      cancelAnimationFrame(scene.raf);
      clearTimeout(scene.timer);
      removeEventListener('keydown', onKey, true);
      v.classList.add('out');
      scene = null;
      setTimeout(() => v.remove(), 700);
      if (eye) { eye.triggerTear(); eye.triggerTear(); }
      tearRain(8, 120);
    };
    const onKey = (e) => { if ([' ', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); end(); } };
    v.addEventListener('click', end);
    addEventListener('keydown', onKey, true);
    scene = { node: v, raf: 0, timer: setTimeout(end, SCENE_MS), end };
    tick();
    if (cine) cine.cardTwist(v);
    if (fam === 'rosso') { shake(); setTimeout(shake, 900); }
    return SCENE_MS;
  }
  function sceneBusy() { return !!scene; }

  function holdFor(ms) {
    holdModal = true;
    busy = true;
    const release = () => {
      if (scene) return setTimeout(release, 150);
      holdModal = false; busy = false; update();
    };
    setTimeout(release, ms);
  }

  // Scarto: si segnano fino a 3 carte in mano, poi si conferma
  let discardMode = false;
  let marked = [];
  function renderDiscard() {
    const box = $('discard-box');
    if (box) box.innerHTML = '';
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

  // Una carta della mano va nella fila (nel primo posto libero)
  function play(i) {
    if (!G || busy || modal || G.mode !== 'play' || !G.hand[i]) return;
    const allowed = tut.active ? tut.allowed() : null;
    if (allowed && !allowed.includes(G.hand[i].uid)) return;
    if (!R.canPlace(G, i)) { sfx.noia(); flashFull(); return; }
    const card = R.place(G, i);
    hoverIdx = -1;
    hideTip();
    if (card) placed(card);
    update();
    if (card) tut.on('card');
    if (card && G.row.length >= ROW_MAX) tut.on('full');
  }
  // suono e reazione quando una carta entra nella fila: piu' forte se fa un incastro
  function placed(card) {
    const i = G.row.indexOf(card);
    const sc = R.score(G, G.row);
    const near = [sc.spaces[i - 1], sc.spaces[i]].filter(Boolean);
    const best = near.reduce((m, sp) => Math.max(m, sp.v), 0);
    sfx.place(1 + best * 2);
    if (best) setTimeout(() => sfx.coin(), 90);
    const share = sc.total / Math.max(1, R.left(G));
    if (share >= 1) react('paura', 1);
    else if (share >= 0.5 || best >= 2) react('nervoso', 0.8);
  }
  let lastBonds = [];
  function flashFull() {
    const sl = $('slots');
    if (sl) { sl.classList.remove('nope'); void sl.offsetWidth; sl.classList.add('nope'); }
  }
  // Riprendi in mano la carta nel posto i della fila
  function unstage(i) {
    if (!G || busy || modal || G.mode !== 'play' || tut.active) return;
    if (R.unplace(G, i)) { sfx.hover(2); hoverIdx = -1; hideTip(); update(); }
  }
  function unplay(uid) {
    if (!G) return;
    const i = G.row.findIndex((c) => c.uid === uid);
    if (i >= 0) unstage(i);
  }

  // Il conto dei punti: un fumetto sopra la carta (prima "6 x 3", poi "= 18")
  function countPop(node, first, second, cls) {
    const r = node.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'count-pop ' + (cls || '');
    f.innerHTML = `<span class="cp-a">${first}</span>`;
    f.style.left = `${r.left + r.width / 2}px`;
    f.style.top = `${r.top}px`;
    document.body.appendChild(f);
    if (second) setTimeout(() => { f.innerHTML = `<span class="cp-a dim">${first}</span><span class="cp-b">${second}</span>`; f.classList.add('done'); }, 230);
    setTimeout(() => f.classList.add('out'), 900);
    setTimeout(() => f.remove(), 1400);
  }
  // Il totale sotto la fila sale piano piano mentre le carte vengono contate
  function countUp(from, to, ms) {
    const n = document.querySelector('#s-bar .rt');
    if (!n) return;
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      n.textContent = Math.round(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(step);
    };
    n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump');
    requestAnimationFrame(step);
  }
  // Il totale vola dalla fila alla barra dello Sguardo
  function flyTotal(text) {
    const from = document.querySelector('#s-bar .row-total');
    const to = document.querySelector('#beats-big .sg-bar');
    if (!from || !to || !document.body.animate) return;
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'count-fly';
    f.textContent = text;
    f.style.left = `${a.left + a.width / 2}px`;
    f.style.top = `${a.top}px`;
    document.body.appendChild(f);
    f.animate([{ transform: 'translate(-50%, 0) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${b.left + b.width / 2 - a.left - a.width / 2}px), ${b.top - a.top}px) scale(0.8)`, opacity: 0.2 }],
    { duration: 520, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
    setTimeout(() => f.remove(), 560);
  }

  // Chiudi lo sguardo: si contano le carte (la somma) e gli incastri fra vicine (il moltiplicatore), poi l'occhio incassa
  function closeBeat() {
    if (!G || G.mode !== 'play' || modal || busy) return;
    if (tut.active && tut.cur().wait !== 'beat') return;
    if (!R.canClose(G)) { sfx.noia(); flashFull(); return; }
    busy = true;
    hoverIdx = -1;
    hideTip();
    const sc = R.score(G, G.row);
    renderProgress();
    const nodes = [...document.querySelectorAll('#slots .slot.filled')];
    const gaps = [...document.querySelectorAll('#slots .sl-gap')];
    const q = (sel) => document.querySelector('#s-bar ' + sel);
    const setTxt = (sel, v) => { const n = q(sel); if (n) { n.textContent = v; n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); } };
    setTxt('.rm-s', 0); setTxt('.rm-m', 1); setTxt('.rt', '?');
    document.querySelectorAll('#s-bar .rm .k-a[title]').forEach((n) => { n.style.visibility = 'hidden'; });
    const STEP = 330;
    let sum = 0, mult = 1, at = 120;
    // le carte, una alla volta, e lo spazio subito prima di ognuna
    sc.ids.forEach((id, i) => {
      const v = sc.nums[i];
      const sp = i > 0 ? sc.spaces[i - 1] : undefined;
      if (sp !== undefined) {
        const g = gaps[i - 1];
        const m0 = mult;
        if (sp) mult += sp.v;
        const m1 = mult;
        setTimeout(() => {
          if (g) { g.classList.add('fire'); if (sp) countPop(g, `+${sp.v}`, '', 'k-a'); }
          if (sp) { setTxt('.rm-m', m1); sfx.coin(); } else sfx.hover(1);
          void m0;
        }, at);
        at += sp ? STEP : STEP * 0.5;
      }
      sum += v;
      const s1 = sum;
      setTimeout(() => {
        const n = nodes[i];
        if (n) { n.classList.add('fire'); countPop(n, `+${v}`, '', 'k-' + COL_K[sc.cols[i]]); }
        setTxt('.rm-s', s1);
        sfx.place(2 + Math.min(3, i));
      }, at);
      at += STEP;
    });
    // i jolly: prima quelli che aggiungono alla somma, poi quelli del moltiplicatore
    const box = document.querySelector('#luc-bar');
    for (const x of sc.adds.concat(sc.mults)) {
      const isAdd = sc.adds.includes(x);
      setTimeout(() => {
        const slot = box && box.querySelector(`.jb-slot[data-jolly="${x.id}"]`);
        if (slot) { slot.classList.remove('fire'); void slot.offsetWidth; slot.classList.add('fire'); countPop(slot, (isAdd ? '+' : '&times;+') + x.v, '', 'k-a'); }
        if (isAdd) {
          const n = [...document.querySelectorAll('#s-bar .rm .k-a[title]')].find((k) => k.title === CARDS[x.id].name && k.style.visibility === 'hidden');
          if (n) n.style.visibility = '';
        } else { mult += x.v; setTxt('.rm-m', mult); }
        sfx.coin();
      }, at);
      at += STEP * 1.3;
    }
    // il risultato
    setTimeout(() => {
      const n = q('.rt');
      if (n) n.textContent = '0';
      countUp(0, sc.total, 420);
      const rt = q('.row-total');
      if (rt) countPop(rt, `${sc.sum} &times; ${sc.mult}`, `${sc.total}`, 'k-t big');
      sfx.place(5);
    }, at);
    at += 700;
    setTimeout(() => { flyTotal('-' + sc.total); sfx.hit(Math.min(1, sc.total / Math.max(1, G.target))); }, at);
    at += 560;
    // la carta che avra' la scena se lo fa piangere: il numero piu' alto della fila
    let star = null;
    G.row.forEach((c) => { if (!star || def(c).num > def(star).num) star = c; });
    setTimeout(() => {
      busy = false;
      if (!G || G.mode !== 'play') return;
      R.endTurn(G);
      if (G.mode === 'won') {
        const ms = star ? playCardScene(star) : 0;
        holdFor(ms ? 1200 : 1900);
      } else if (G.mode !== 'play') holdFor(G.mode === 'lost' ? 5000 : 1900);
      update();
      tut.on('beat');
    }, at);
    renderHand();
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
    const boss = '';
    const tr = 'distratto';
    v.innerHTML = `<div class="lid top"></div><div class="lid bot"></div>
      <div class="veil-in"><div class="veil-sub">${esc(t('veil.seduta'))}</div><pre class="veil-num">${esc(big)}</pre>
      ${boss ? `<div class="veil-boss">${esc(boss)}</div>` : `<div class="veil-tier tier-${tr}">${esc(t('v3.veil', null, 'fallo piangere'))}</div>`}</div>`;
    document.body.appendChild(v);
    if (cine) cine.sessionStart(v);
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

  /* ---- Trascinamento: sposta le carte tra mano e fila, e dentro la fila ---- */
  const drag = { src: null, from: -1, node: null, x0: 0, y0: 0, on: false, ghost: null, mark: null, dx: 0, dy: 0 };
  let dragSuppress = false;
  // dove cadrebbe la carta: un posto della fila, o un punto della mano
  function dropTarget(x, y) {
    const sl = $('slots');
    if (sl) {
      const r = sl.getBoundingClientRect();
      if (r.height && x >= r.left - 30 && x <= r.right + 30 && y >= r.top - 30 && y <= r.bottom + 20) {
        const items = [...sl.querySelectorAll('.slot')];
        let idx = items.length - 1;
        for (let i = 0; i < items.length; i++) {
          const ir = items[i].getBoundingClientRect();
          if (x < ir.right + 6) { idx = i; break; }
        }
        return { zone: 'row', idx, items, box: sl };
      }
    }
    const hb = el.hand.getBoundingClientRect();
    if (x >= hb.left - 40 && x <= hb.right + 40 && y >= hb.top - 20 && y <= hb.bottom + 30) {
      const items = [...el.hand.querySelectorAll('[data-hand]')];
      let idx = items.length;
      for (let i = 0; i < items.length; i++) {
        const ir = items[i].getBoundingClientRect();
        if (x < ir.left + ir.width / 2) { idx = i; break; }
      }
      return { zone: 'hand', idx, items, box: el.hand };
    }
    return null;
  }
  function dropOk(tg) {
    if (!tg || !G || G.mode !== 'play') return false;
    if (drag.src === 'row' && G.row[drag.from] && G.row[drag.from].lock && tg.zone === 'hand') return false;
    if (drag.src === 'hand' && tg.zone === 'row' && G.row.length >= ROW_MAX) return !!G.row[tg.idx] && !G.row[tg.idx].lock;
    return true;
  }
  function endDrag() {
    if (drag.ghost) drag.ghost.remove();
    if (drag.mark) drag.mark.remove();
    if (drag.node) drag.node.classList.remove('dragging');
    document.querySelectorAll('.slot.drop-on').forEach((n) => n.classList.remove('drop-on'));
    document.body.classList.remove('is-dragging');
    Object.assign(drag, { src: null, node: null, on: false, ghost: null, mark: null });
  }
  addEventListener('pointerdown', () => playerActed(), true);
  addEventListener('keydown', () => playerActed(), true);
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !G || G.mode !== 'play' || busy || modal || cinema || tut.active) return;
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
      if (drag.src === 'row' && G.row[drag.from] && G.row[drag.from].lock) { endDrag(); return; }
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
    document.querySelectorAll('.slot.drop-on').forEach((n) => n.classList.remove('drop-on'));
    if (!ok) { drag.mark.style.display = 'none'; return; }
    if (tg.zone === 'row') {
      drag.mark.style.display = 'none';
      const n = tg.items[tg.idx];
      if (n) n.classList.add('drop-on');
      return;
    }
    const br = tg.box.getBoundingClientRect();
    let x;
    if (!tg.items.length) x = br.left + br.width / 2;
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
    hoverIdx = -1;
    if (src === 'hand' && tg.zone === 'hand') {
      let to = tg.idx;
      if (to > from) to--;
      if (R.moveHand(G, from, to)) sfx.ui();
    } else if (src === 'hand' && tg.zone === 'row') {
      let card = null;
      if (G.row.length >= ROW_MAX) { if (R.swap(G, from, tg.idx)) card = G.row[tg.idx]; }
      else card = R.place(G, from, tg.idx);
      if (card) { placed(card); tut.on('card'); }
    } else if (src === 'row' && tg.zone === 'row') {
      if (R.moveRow(G, from, Math.min(tg.idx, G.row.length - 1))) { sfx.place(2); lastBonds = R.score(G, G.row).bonds; }
    } else if (src === 'row' && tg.zone === 'hand') {
      if (R.unplace(G, from, tg.idx)) { sfx.hover(2); lastBonds = R.score(G, G.row).bonds; }
    }
    update();
  });
  document.addEventListener('pointercancel', endDrag);

  document.addEventListener('click', (e) => {
    if (dragSuppress) { dragSuppress = false; return; }
    const t = e.target.closest('[data-hand],[data-row],[data-act],[data-buy],[data-remove],[data-set],[data-gift]');
    if (!t || t.disabled) return;
    if (t.dataset.act || t.dataset.set || t.dataset.gift) sfx.ui();
    if (t.dataset.gift) { R.applyGift(G, t.dataset.gift); modal = null; return update(); }
    if (t.dataset.hand !== undefined) return play(+t.dataset.hand);
    if (t.dataset.row !== undefined) return unstage(+t.dataset.row);
    if (t.dataset.buy !== undefined) {
      const it = G.shop[+t.dataset.buy];
      if (R.buy(G, +t.dataset.buy)) {
        sfx.coin();
        track('ottico', { jolly: it.card.id });
        return nextPhase(() => R.leaveShop(G));
      }
      return update();
    }
    if (t.dataset.set) {
      const k = t.dataset.set;
      const v = t.dataset.val;
      if (k === 'zoom') eyeSet.zoom = Math.round(clamp(eyeSet.zoom + +v, 1, 2.2) * 10) / 10;
      else if (k === 'edges' || k === 'dither' || k === 'crt' || k === 'calm' || k === 'scenes') eyeSet[k] = eyeSet[k] === false ? true : !eyeSet[k];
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
      if (G.news === modal.feature) G.news = null;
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
    const jd = node.dataset.jolly ? CARDS[node.dataset.jolly] : null;
    tip.innerHTML = jd ? `<div class="tip-name k-a">${esc(jd.name)}</div><div class="tip-fx">${esc(jd.desc)}</div><div class="tip-ex muted">${esc(t('v7.jolly', null, 'Jolly'))} :: ${esc(KINDS[jd.kind].name)}</div>`
      : `<div class="tip-fx">${esc(node.dataset.tip)}</div>`;
    tip.classList.remove('hidden', 'side');
    const r = node.getBoundingClientRect();
    const th = tip.offsetHeight;
    const tw = tip.offsetWidth;
    const lx = r.right + 12 + tw > window.innerWidth - 8 ? r.left + r.width / 2 - tw / 2 : r.right + 12;
    tip.style.left = `${Math.round(clamp(lx, 8, window.innerWidth - tw - 8))}px`;
    if (jd) { tip.style.top = `${Math.round(r.bottom + 10)}px`; return; }
    tip.style.top = `${clamp(r.top - 4, 8, window.innerHeight - th - 8)}px`;
  }
  document.addEventListener('focusin', (e) => {
    const lens = e.target.closest && e.target.closest('.lens-slot[data-tip],.mark[data-tip]');
    if (lens) showLensTip(lens);
  });
  document.addEventListener('mouseover', (e) => {
    if (DIRECTOR) return; // nel trailer il mouse non conta
    const lens = e.target.closest('.lens-slot[data-tip],.mark[data-tip],.combo-chip[data-tip],.attack[data-tip],.sg-line[data-tip],.rg-line[data-tip],.lb-bar[data-tip],.jb-slot[data-jolly]');
    if (lens) { showLensTip(lens); return; }
    const node = e.target.closest('.card[data-cid]');
    if (!node) { hideTip(); if (hoverIdx >= 0) { hoverIdx = -1; renderProgress(); renderMarks(); renderBeatsBig(); } return; }
    if (node.closest('.catalog')) { hideTip(); return; } // nel catalogo la spiegazione e' gia' accanto
    if (drag.on) return;
    if (busy && G && G.mode === 'play' && node.closest('.s-bottom')) { hideTip(); return; }
    const inHand = node.dataset.hand !== undefined;
    const inRow = node.dataset.row !== undefined;
    const inWait = node.dataset.wait !== undefined;
    const c = inHand && G ? G.hand[+node.dataset.hand] : inRow && G ? G.row[+node.dataset.row] : inWait && G ? G.wait[+node.dataset.wait] : cardRegistry.get(+node.dataset.cid);
    showTip(node, c, inHand ? 'hand' : inRow ? 'row' : inWait ? 'wait' : '');
    if (inHand) {
      const i = +node.dataset.hand;
      if (i !== hoverIdx && c) {
        hoverIdx = i;
        anim.hoverAt = simTime;
        sfx.hover(3);
        // l'occhio ti legge: si agita se la carta farebbe un legame o lo farebbe piangere
        if (G && G.mode === 'play' && !busy && G.row.length < ROW_MAX) {
          const a1 = R.attackOf(G, G.row.concat([c]));
          const sp = a1.sc.spaces[G.row.length - 1];
          if (a1.win) react('paura', 0.9);
          else if (sp && sp.v >= 2) react('nervoso', 0.8);
        }
        renderProgress(); renderMarks(); renderBeatsBig(); drawBondThreads();
      }
    } else if (hoverIdx >= 0) { hoverIdx = -1; renderProgress(); renderBeatsBig(); }
  });
  el.hand.addEventListener('mouseleave', () => { hideTip(); if (busy) return; hoverIdx = -1; renderProgress(); renderMarks(); renderBeatsBig(); drawBondThreads(); });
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
    return `<span class="vbar ${on ? '' : 'off'}">${'\u2588'.repeat(n)}<i>${'\u2591'.repeat(6 - n)}</i></span>`;
  }
  // l'audio sta nella scheda Impostazioni: se e' aperta si ridisegna
  function renderAudio() {
    if (modal && modal.kind === 'settings') { renderModal(); frameify(); }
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
    return [
      [t('sum.session'), String(G.seduta)],
      [t('v8.sum.best', null, 'fila migliore'), String(G.stats.best || 0)],
      [t('v8.sum.links', null, 'incastri'), String(G.stats.links || 0)],
      [t('v8.sum.jolly', null, 'jolly'), String((G.jolly || []).length)]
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
    if (k === ' ') { e.preventDefault(); closeBeat(); }
    else if (/^[1-9]$/.test(k)) play(+k - 1);
    else if ((k === 'backspace' || k === 'z') && G && G.mode === 'play' && G.row.length) { e.preventDefault(); unstage(G.row.length - 1); }
  });
  el.row.addEventListener('click', (e) => {
    const n = e.target.closest('[data-unplay]');
    if (n) unplay(+n.dataset.unplay);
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
    const padL = setup ? (narrow ? 0 : vw * 0.46) : 0;
    void side;
    // l'occhio prende tutto lo spazio tra il bordo in alto e le carte: barre e testi stanno negli angoli, sopra di lui
    const hr = el.hand.getBoundingClientRect();
    // con la fila sopra la mano, l'occhio sta sopra la fila
    const sr = $('slots') ? $('slots').getBoundingClientRect() : null;
    const handTop = sr && sr.height ? sr.top - 10 : hr.height ? hr.top + parseFloat(getComputedStyle(el.hand).paddingTop || 0) - 24 : rowTop;
    // a tutto schermo: le carte ci stanno sopra con un'ombra; l'occhio sale solo un po' per non finire coperto
    const padT = setup && narrow ? vh * 0.52 : 0;
    const padB0 = full ? 0 : Math.max(0, vh - handTop) * (window.EYE_LIFT != null ? window.EYE_LIFT : 0.55);
    const padB = Number.isFinite(padB0) ? padB0 : vh * 0.3; // misura non valida (pagina non ancora pronta): un valore sicuro
    void prog;
    const key = [vw, vh, padL, padT, padB, eyeSet.zoom * 10].map((v) => Math.round(+v || 0)).join('|') + eyeSet.detail + cinema + defeat + !!fatal + setup + twin + document.body.classList.contains('title-screen');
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
    // con due occhi lo zoom non taglia lo schermo: ingrandisce gli occhi dentro la loro meta'
    const cols = clamp(Math.round(W / (metrics.charW * target)), 70, 240);
    const rows = clamp(Math.round((cols * metrics.cellAspect) / aspect), 18, 150);
    const fs = Math.max(3, Math.min(W / (cols * metrics.charW), H / (rows * metrics.lineH)));
    el.eyeOut.style.fontSize = fs.toFixed(2) + 'px';
    // un occhio solo, grande, al centro. Il secondo occhio si apre solo come colpo di scena (twin)
    const gap = twin ? Math.max(2, Math.round(cols * EYE_GAP)) : 0;
    const sidePad = twin ? Math.max(0, Math.round(cols * EYE_SIDE)) : 0;
    const half = twin ? Math.max(30, Math.floor((cols - gap - 2 * sidePad) / 2)) : cols;
    engine.resize(half, rows, metrics.cellAspect);
    engineL.resize(half, rows, metrics.cellAspect);
    // occhi grandi: riempiono la loro meta' (larghezza e altezza), lo zoom aggiunge solo l'ultimo pezzo
    if (eye) {
      const wh = (half * metrics.cellAspect) / rows;
      const base = Math.min(1, wh / 1.24);
      const maxFit = Math.min(wh / 1.1, window.EYE_FILL || 1.4);
      eye.fitMul = (maxFit / base) * clamp(0.86 + 0.12 * (z - 1), 0.86, 1);
    }
    eyeGapStr = ' '.repeat(gap);
    eyeSideStr = ' '.repeat(sidePad);
    // distanza (in px) di ogni occhio dal centro: serve per farli convergere su cio' che guardano
    eyeSep = twin ? Math.abs(((sidePad + half / 2) / (2 * sidePad + 2 * half + gap) - 0.5) * W) : 0;
    drawMarkFx(W, H);
    renderTut();
  }

  // Disegno dei segni sopra gli occhi: crepe rosse (Crepa), alone azzurro (Calma), alone dorato (Fiducia)
  function drawMarkFx(W, H) {
    const stage = $('eye-stage');
    if (!stage) return;
    let svg = stage.querySelector('svg.mark-fx');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'mark-fx');
      stage.appendChild(svg);
    }
    svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
    const rx = twin ? Math.min(eyeSep * 0.6, W * 0.2) : Math.min(W * 0.32, H * 0.9);
    const ry = Math.min(rx * 0.42, H * 0.4);
    const eyes = twin ? [freeRect.cx - eyeSep, freeRect.cx + eyeSep] : [freeRect.cx];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let cracks = '';
    for (const cx of eyes) {
      // crepe che partono dal bordo dell'occhio e vanno verso l'iride
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + rnd() * 0.5;
        let x = cx + Math.cos(a) * rx;
        let y = freeRect.cy + Math.sin(a) * ry;
        let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
        const steps = 2 + Math.floor(rnd() * 3);
        for (let st = 0; st < steps; st++) {
          const tx = cx + Math.cos(a) * rx * (1 - (st + 1) * 0.09);
          const ty = freeRect.cy + Math.sin(a) * ry * (1 - (st + 1) * 0.09);
          x = tx + (rnd() - 0.5) * rx * 0.06;
          y = ty + (rnd() - 0.5) * ry * 0.12;
          d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
          if (rnd() < 0.35) d += ` M${x.toFixed(1)} ${y.toFixed(1)} l${((rnd() - 0.5) * rx * 0.08).toFixed(1)} ${((rnd() - 0.5) * ry * 0.16).toFixed(1)} M${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        cracks += `<path d="${d}"/>`;
      }
    }
    const glow = (id, col) => `<radialGradient id="g-${id}"><stop offset="0" stop-color="${col}" stop-opacity="0.2"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;
    const halos = (id) => eyes.map((cx) => `<ellipse cx="${cx.toFixed(1)}" cy="${freeRect.cy.toFixed(1)}" rx="${(rx * 1.25).toFixed(1)}" ry="${(ry * 1.5).toFixed(1)}" fill="url(#g-${id})"/>`).join('');
    svg.innerHTML = `<defs>${glow('crepa', '#ff3c50')}${glow('calma', '#5fd4ef')}${glow('fiducia', '#f2b84b')}</defs>
      <g class="m-crepa">${halos('crepa')}${cracks}</g><g class="m-calma">${halos('calma')}</g><g class="m-fiducia">${halos('fiducia')}</g>`;
  }

  // Colpo di scena: l'occhio sbatte e quando si riapre sono due. Dopo un po' torna uno solo.
  let twin = false;
  let twinTimer = 0;
  function openTwin(sec = 7) {
    if (!eye || defeat) return;
    clearTimeout(twinTimer);
    if (!twin) {
      eye.triggerBlink(false, true);
      setTimeout(() => { twin = true; layoutEye(true); }, 130);
    }
    twinTimer = setTimeout(closeTwin, sec * 1000);
  }
  function closeTwin() {
    clearTimeout(twinTimer);
    if (!twin) return;
    if (eye) eye.triggerBlink(false, true);
    setTimeout(() => { twin = false; layoutEye(true); }, 130);
  }

  let eyeGapStr = '   ';
  let eyeSideStr = '';
  let eyeSep = 300;
  // Differenze tra i due occhi per espressione (sinistro L, destro R): un sopracciglio alzato,
  // un occhio piu' socchiuso... cosi' la faccia non e' mai perfettamente simmetrica
  const ASYM = {
    fissa: { L: { lift: 0.07 }, R: { open: -0.1 } },
    minaccia: { L: { open: -0.12 }, R: { lift: -0.03 } },
    ride: { L: { open: -0.18, lift: 0.04 }, R: {} },
    nervoso: { L: { lift: 0.06 }, R: { lift: -0.02 } },
    allegro: { L: { lift: 0.03 }, R: {} },
    sbadiglio: { L: { open: -0.08 }, R: {} },
    paura: { L: { lift: 0.04 }, R: {} }
  };
  // Disegna un occhio con le sue piccole differenze, poi rimette lo stato com'era
  function renderOneEye(en, side, gxEye) {
    const a = (ASYM[eye.expr] || {})[side] || {};
    const save = { gx: eye.gx, pgx: eye.prevGx, open: eye.lidOpenMult, lift: eye.brow.lift, blink: eye.blinkPhase };
    const flip = side === 'L';
    eye.gx = flip ? -gxEye : gxEye;
    eye.prevGx = flip ? -save.pgx : save.pgx;
    if (a.open) eye.lidOpenMult = Math.max(0.05, eye.lidOpenMult + a.open);
    if (a.lift) eye.brow.lift += a.lift;
    // occhiolino: solo un occhio si chiude
    if (anim.wink && anim.wink.side === side && simTime < anim.wink.until) eye.blinkPhase = clamp(1 - (anim.wink.until - simTime) / anim.wink.dur, 0, 0.99);
    const pnx = pointer.nx;
    if (flip) pointer.nx = -pnx;
    en.clearOverrides();
    eye.render(en, simTime, pointer, eyeConfig);
    pointer.nx = pnx;
    eye.gx = save.gx; eye.prevGx = save.pgx; eye.lidOpenMult = save.open; eye.brow.lift = save.lift; eye.blinkPhase = save.blink;
    if (flip) mirrorEngine(en);
  }
  const MIRROR_CH = { 47: 92, 92: 47, 40: 41, 41: 40, 91: 93, 93: 91, 123: 125, 125: 123, 60: 62, 62: 60 };
  // Ribalta da sinistra a destra il disegno di un motore (luci, colori, caratteri fissi)
  function mirrorEngine(en) {
    const { cols, rows, lum, pal, ovr } = en;
    for (let y = 0; y < rows; y++) {
      const o = y * cols;
      for (let a = o, b = o + cols - 1; a < b; a++, b--) {
        let t = lum[a]; lum[a] = lum[b]; lum[b] = t;
        t = pal[a]; pal[a] = pal[b]; pal[b] = t;
        t = ovr[a]; ovr[a] = MIRROR_CH[ovr[b]] || ovr[b]; ovr[b] = MIRROR_CH[t] || t;
      }
      if (cols % 2) { const m = o + (cols - 1) / 2; ovr[m] = MIRROR_CH[ovr[m]] || ovr[m]; }
    }
  }

  window.addEventListener('pointermove', (e) => {
    mouse.nx = clamp((e.clientX - freeRect.cx) / (window.innerWidth * 0.45), -1, 1);
    mouse.ny = clamp((e.clientY - freeRect.cy) / (window.innerHeight * 0.5), -1, 1);
  }, { passive: true });

  const GAZE_DIR = { c: [-0.95, 0], a: [0, -0.95], v: [0.95, 0] };
  // L'occhio guarda davvero la carta che sta fissando
  function gazeDir() {
    const n = el.hand.querySelector('.card.eyed');
    if (!n) return [0, 0.3];
    const r = n.getBoundingClientRect();
    const x = (r.left + r.width / 2) / window.innerWidth * 2 - 1;
    const y = (r.top + r.height / 3) / window.innerHeight * 2 - 1;
    return [clamp(x * 1.4, -1, 1), clamp(y, -1, 1)];
  }
  function steerGaze(exprName) {
    let nx = mouse.nx;
    let ny = mouse.ny;
    // Trailer: lo sguardo segue il copione, mai il mouse
    if (DIRECTOR) {
      const g = typeof dirGaze === 'function' ? dirGaze(simTime) : dirGaze;
      if (g) [nx, ny] = g;
      // nel gioco accenna appena al colore guardato, cosi' l'iride resta ben visibile
      else if (!cinema && G && G.mode === 'play' && G.gaze) { [nx, ny] = gazeDir(); nx *= 0.3; ny = ny * 0.3 + 0.08 * Math.sin(simTime * 0.6); }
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
    if (!cinema && G && G.mode === 'play' && G.gaze) [nx, ny] = gazeDir();
    const ag = animGaze();
    if (ag) [nx, ny] = ag;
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
      // ogni occhio guarda il punto dal suo posto: su cio' che e' vicino convergono un po'
      const colored = eyeSet.theme === 'iride';
      const ropt = { charset: eyeSet.charset, contrast: 1.05, edges: eyeSet.edges, dither: eyeSet.dither, ditherStrength: 9, invert: false, colored };
      if (twin) {
        const verge = clamp(eyeSep / (window.innerWidth * 0.45) * 0.56 * 0.42, 0, 0.2);
        renderOneEye(engine, 'R', eye.gx - verge);
        renderOneEye(engineL, 'L', eye.gx + verge);
        const outL = engineL.render(ropt);
        const out = engine.render(ropt);
        const both = (x, y) => { const la = x.split('\n'); const lb = y.split('\n'); return la.map((l, i) => eyeSideStr + l + eyeGapStr + (lb[i] || '') + eyeSideStr).join('\n'); };
        if (colored) el.eyeOut.innerHTML = both(outL.html, out.html); else el.eyeOut.textContent = both(outL.plain, out.plain);
      } else {
        renderOneEye(engine, 'C', eye.gx);
        const out = engine.render(ropt);
        if (colored) el.eyeOut.innerHTML = out.html; else el.eyeOut.textContent = out.plain;
      }
      if (synth && synth.enabled) synth.updateFromEye(eye.getAudioState(eyeConfig));
      eye.damage = !G || cinema ? 0 : G.mode === 'won' ? 1 : G.mode === 'play' || G.mode === 'lost' ? R.progress(G) : 0;
      eye.crackSeed = G ? G.seduta * 7 + 3 : 1;
      if (G && !G.scarSeed) G.scarSeed = 1 + Math.floor(Math.random() * 997);
      eye.scars = G && !cinema ? G.seduta - 1 + (G.mode === 'won' ? 1 : 0) : 0;
      eye.scarSeed = G ? G.scarSeed : 1;
      eye.reflect = G && !cinema && G.mode === 'play' ? G.row.map((c) => ({ c: 'c', a: 'a', v: 'v' })[cardColor(c)] || 'x') : [];
      renderMoodBg(ex);
      if (ex !== lastExpr) { lastExpr = ex; renderProgress(); }
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', layoutEye);
  window.addEventListener('resize', () => drawBondThreads());
  if (window.ResizeObserver) new ResizeObserver(() => layoutEye()).observe(el.eyeWrap);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutEye);
  applyLangData();
  applyLook();
  layoutEye();
  update();
  requestAnimationFrame(frame);

  if (window.Cine) {
    cine = window.Cine.init({
      sfx, react, on: sceneOn, calm: () => !!eyeSet.calm, eye: () => eye, G: () => G,
      defeat: () => defeat, sceneBusy: () => !!scene || !!cinema,
      // la seconda fila rischia di non bastare: 3 un po', 2 parecchio, 1 tanto
      danger: () => (lastStand() ? (R.progress(G) < 0.2 ? 1 : R.progress(G) < 0.3 ? 2 : 3) : 0)
    });
  }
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
