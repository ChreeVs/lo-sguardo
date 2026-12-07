/* ==========================================================================
   LO SGUARDO — Trailer
   Tutto disegnato su un <canvas> con il vero occhio del gioco, cosi' si puo'
   anche registrare come video (.webm) con l'audio.
   ========================================================================== */
(function () {
  'use strict';

  const A = window.AsciiAtelier;
  const XP = A.Expressive;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------------ testi */
  const TXT = {
    it: {
      t1: 'Hai mai fissato qualcuno...', t2: '...che ti fissava piu\' forte?',
      c1: 'Lui e\' l\'Occhio.', c2: 'Ha un\'ottima opinione di se\'.', s1: 'Tutto qui? Pensavo peggio.',
      c3: 'Tu hai delle carte. Mettile in catena.', c4: 'Lui comincia a sudare.', c5: 'Parecchio.',
      s2: 'No... non quella carta.',
      m1: 'SI ARRABBIA.', m2: 'PIANGE.', m3: 'SI ANNOIA.', m4: 'CAMBIA PELLE.', m5: 'E RIDE DI TE.',
      stats: ['5 occhi da sfidare', '8 livelli di sguardo', '246 frasi da sbloccare', '0 pieta\''],
      c6: 'Fallo crollare.',
      sub: 'Un deckbuilder in ASCII con un occhio che ti giudica.', cta: 'Gioca gratis nel browser',
      end: '...lui ti aspetta.',
      ui: 'Trailer (circa 45 secondi, con audio).', play: '[ guarda il trailer ]', rec: '[ registra il video (.webm) ]',
      note: 'La registrazione dura quanto il trailer: alla fine il video si scarica da solo.', lang: '[ english ]',
      again: '[ rivedi ]', saved: 'Video salvato: lo-sguardo-trailer.webm'
    },
    en: {
      t1: 'Have you ever stared at someone...', t2: '...who stared back harder?',
      c1: 'This is the Eye.', c2: 'It thinks very highly of itself.', s1: 'That is it? I expected worse.',
      c3: 'You have cards. Chain them by colour.', c4: 'It starts to sweat.', c5: 'A lot.',
      s2: 'No... not that card.',
      m1: 'IT GETS ANGRY.', m2: 'IT CRIES.', m3: 'IT GETS BORED.', m4: 'IT CHANGES SKIN.', m5: 'AND LAUGHS AT YOU.',
      stats: ['5 eyes to challenge', '8 gaze levels', '246 phrases to unlock', '0 mercy'],
      c6: 'Make it collapse.',
      sub: 'An ASCII deckbuilder with an eye that judges you.', cta: 'Play free in your browser',
      end: '...it is waiting for you.',
      ui: 'Trailer (about 45 seconds, with sound).', play: '[ watch the trailer ]', rec: '[ record the video (.webm) ]',
      note: 'Recording lasts as long as the trailer: the video downloads by itself at the end.', lang: '[ italiano ]',
      again: '[ watch again ]', saved: 'Video saved: lo-sguardo-trailer.webm'
    }
  };
  let LANG = /[?&]lang=en/.test(location.search) ? 'en' : /[?&]lang=it/.test(location.search) ? 'it' : (/^it/i.test(navigator.language || '') ? 'it' : 'en');
  const T = (k) => TXT[LANG][k];
  const URL_TEXT = 'chreevs.github.io/lo-sguardo';

  /* ------------------------------------------------------------------ canvas e occhio */
  const cv = $('cv');
  const g = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  const MONO = "'JetBrains Mono', 'Cascadia Mono', Consolas, monospace";
  const FS = 10.5;
  g.font = `500 ${FS}px ${MONO}`;
  const CW = g.measureText('MMMMMMMMMM').width / 10;
  const LH = FS * 1.08;
  const COLS = Math.floor(W / CW);
  const ROWS = Math.floor(H / LH);
  const OX = (W - COLS * CW) / 2;
  const OY = (H - ROWS * LH) / 2;

  const engine = new A.AsciiEngine();
  engine.resize(COLS, ROWS, CW / LH);
  const eye = new XP.ExpressiveEye();
  const config = { eyeMorph: 'human', eyeMood: 'alert', gazeMode: 'cursor', pupilSize: 0.4 };
  const pointer = { nx: 0, ny: 0, active: true, lastMove: 0 };
  eye.glint = 'tenue';

  let PAL = [];
  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    PAL = [];
    for (let k = 0; k < 16; k++) PAL.push(cs.getPropertyValue('--p' + k).trim() || '#ddd');
    PAL.push('#5fd4ef', '#f2b84b', '#b48cff');
  }
  function setLook(iris, morph) {
    document.documentElement.setAttribute('data-iris', iris);
    config.eyeMorph = morph || 'human';
    readPalette();
  }

  function drawEye(alpha, dx, dy) {
    const lines = engine.lastPlainText.split('\n');
    const pal = engine.pal;
    g.save();
    g.globalAlpha = alpha;
    g.font = `500 ${FS}px ${MONO}`;
    g.textBaseline = 'top';
    for (let r = 0; r < lines.length; r++) {
      const line = lines[r];
      let start = 0;
      let cur = -1;
      const y = OY + r * LH + dy;
      for (let c = 0; c <= line.length; c++) {
        const ch = line[c];
        const p = c < line.length ? (ch === ' ' ? cur : pal[r * COLS + c] & 31) : -2;
        if (p !== cur) {
          if (cur >= 0) {
            g.fillStyle = PAL[cur] || PAL[14];
            g.fillText(line.slice(start, c), OX + start * CW + dx, y);
          }
          start = c;
          cur = p;
        }
      }
    }
    g.restore();
  }

  /* ------------------------------------------------------------------ disegni */
  const DIGITS = {
    0: ['###', '# #', '# #', '# #', '###'], 1: [' # ', '## ', ' # ', ' # ', '###'], 2: ['###', '  #', '###', '#  ', '###'],
    3: ['###', '  #', ' ##', '  #', '###'], 4: ['# #', '# #', '###', '  #', '  #'], 5: ['###', '#  ', '###', '  #', '###'],
    6: ['###', '#  ', '###', '# #', '###'], 7: ['###', '  #', ' # ', ' # ', ' # '], 8: ['###', '# #', '###', '# #', '###'],
    9: ['###', '# #', '###', '  #', '###']
  };
  const PLUS = ['   ', ' # ', '###', ' # ', '   '];
  const LOGO = String.raw`
 _      ___     ____   ____ _   _    _    ____  ____   ___
| |    / _ \   / ___| / ___| | | |  / \  |  _ \|  _ \ / _ \
| |   | | | |  \___ \| |  _| | | | / _ \ | |_) | | | | | | |
| |___| |_| |   ___) | |_| | |_| |/ ___ \|  _ <| |_| | |_| |
|_____|\___/   |____/ \____|\___//_/   \_\_| \_\____/ \___/`.replace(/^\n/, '').split('\n');

  function cardLines(v) {
    const mid = DIGITS[v].map((d) => `|   ${d}   |`);
    return ['+---------+', '|o       o|', ...mid, '|o       o|', '+---------+'];
  }
  function drawBlock(lines, x, y, fs, color, glow) {
    g.save();
    g.font = `700 ${fs}px ${MONO}`;
    g.textBaseline = 'top';
    g.fillStyle = color;
    if (glow) { g.shadowColor = color; g.shadowBlur = glow; }
    const lh = fs * 1.08;
    lines.forEach((l, i) => g.fillText(l, x, y + i * lh));
    g.restore();
  }
  function blockWidth(lines, fs) {
    g.font = `700 ${fs}px ${MONO}`;
    return Math.max(...lines.map((l) => g.measureText(l).width));
  }
  function bigNumber(n) {
    const glyphs = [PLUS].concat(String(n).split('').map((d) => DIGITS[d]));
    return [0, 1, 2, 3, 4].map((r) => glyphs.map((gl) => gl[r]).join(' '));
  }
  // Testo che si scrive lettera per lettera
  function typed(text, lt, speed = 28) { return text.slice(0, Math.max(0, Math.floor(lt * speed))); }
  function caption(text, lt, opts = {}) {
    const s = typed(text, lt, opts.speed || 30);
    if (!s) return;
    const fs = opts.fs || 26;
    g.save();
    g.font = `700 ${fs}px ${MONO}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const y = opts.y || H - 52;
    const w = g.measureText(text).width + 48;
    if (!opts.bare) {
      g.fillStyle = 'rgba(5, 6, 10, 0.78)';
      g.fillRect(W / 2 - w / 2, y - fs * 0.95, w, fs * 1.9);
      g.strokeStyle = 'rgba(95, 212, 239, 0.35)';
      g.setLineDash([4, 4]);
      g.strokeRect(W / 2 - w / 2, y - fs * 0.95, w, fs * 1.9);
    }
    g.fillStyle = opts.color || '#dde5f0';
    if (opts.glow) { g.shadowColor = opts.color; g.shadowBlur = opts.glow; }
    g.fillText(s + (s.length < text.length && Math.floor(lt * 3) % 2 ? '_' : ''), W / 2, y);
    g.restore();
  }
  // Fumetto dell'occhio, come nel gioco
  function speech(text, lt) {
    const s = typed(text, lt, 32);
    if (!s) return;
    g.save();
    g.font = `600 18px ${MONO}`;
    g.textBaseline = 'middle';
    const w = g.measureText(text).width + 36;
    const x = W - w - 90;
    const y = 120;
    g.fillStyle = 'rgba(5, 6, 10, 0.88)';
    g.fillRect(x, y - 24, w, 48);
    g.strokeStyle = '#f2b84b';
    g.setLineDash([5, 4]);
    g.strokeRect(x, y - 24, w, 48);
    g.fillStyle = '#f2b84b';
    g.fillText(s, x + 18, y);
    g.restore();
  }

  /* ------------------------------------------------------------------ audio */
  let ac = null;
  let master = null;
  let dest = null;
  let drone = null;
  function audioInit() {
    if (ac) return;
    const C = window.AudioContext || window.webkitAudioContext;
    ac = new C();
    master = ac.createGain();
    master.gain.value = 0.8;
    master.connect(ac.destination);
    dest = ac.createMediaStreamDestination();
    master.connect(dest);
    // eco metallico
    const dl = ac.createDelay(1);
    dl.delayTime.value = 0.14;
    const fb = ac.createGain();
    fb.gain.value = 0.3;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    const wet = ac.createGain();
    wet.gain.value = 0.25;
    master.connect(dl); dl.connect(bp); bp.connect(fb); fb.connect(dl); bp.connect(wet);
    wet.connect(ac.destination); wet.connect(dest);
  }
  function tone(freq, dur, o = {}) {
    if (!ac) return;
    const t = ac.currentTime + (o.at || 0);
    const osc = ac.createOscillator();
    const gn = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * o.slide), t + dur);
    const mods = [];
    if (o.fm) {
      const m = ac.createOscillator();
      const mg = ac.createGain();
      m.frequency.value = freq * o.fm.r;
      mg.gain.value = freq * o.fm.d;
      m.connect(mg); mg.connect(osc.frequency); mods.push(m);
    }
    if (o.lfo) {
      const m = ac.createOscillator();
      const mg = ac.createGain();
      m.type = 'square';
      m.frequency.value = o.lfo.rate;
      mg.gain.value = freq * o.lfo.depth;
      m.connect(mg); mg.connect(osc.frequency); mods.push(m);
    }
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(o.gain || 0.2, t + (o.attack || 0.005));
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gn); gn.connect(master);
    for (const m of [osc, ...mods]) { m.start(t); m.stop(t + dur + 0.05); }
  }
  function noise(dur, o = {}) {
    if (!ac) return;
    const t = ac.currentTime + (o.at || 0);
    const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 5;
    f.frequency.setValueAtTime(o.freq || 800, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const gn = ac.createGain();
    gn.gain.value = o.gain || 0.2;
    src.connect(f); f.connect(gn); gn.connect(master);
    src.start(t);
  }
  function droneStart() {
    if (!ac || drone) return;
    const out = ac.createGain();
    out.gain.value = 0.0001;
    out.gain.exponentialRampToValueAtTime(0.09, ac.currentTime + 4);
    out.connect(master);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.connect(out);
    const oscs = [55, 82.4, 110.3].map((f, i) => {
      const o = ac.createOscillator();
      o.type = i === 1 ? 'triangle' : 'sawtooth';
      o.frequency.value = f;
      o.detune.value = (i - 1) * 7;
      o.connect(lp);
      o.start();
      return o;
    });
    const lfo = ac.createOscillator();
    const lg = ac.createGain();
    lfo.frequency.value = 0.15;
    lg.gain.value = 180;
    lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    drone = { out, oscs, lfo, lp };
  }
  function droneLevel(v, secs = 0.6) {
    if (!drone) return;
    drone.out.gain.cancelScheduledValues(ac.currentTime);
    drone.out.gain.setTargetAtTime(Math.max(0.0001, v), ac.currentTime, secs / 3);
  }
  function droneStop() {
    if (!drone) return;
    const d = drone;
    d.out.gain.setTargetAtTime(0.0001, ac.currentTime, 0.4);
    setTimeout(() => { d.oscs.forEach((o) => o.stop()); d.lfo.stop(); }, 2500);
    drone = null;
  }
  const SFX = {
    key() { tone(1800 + Math.random() * 600, 0.02, { type: 'square', gain: 0.012 }); },
    open() { tone(120, 1.4, { gain: 0.12, slide: 3, fm: { r: 2, d: 0.6 } }); noise(1.2, { gain: 0.05, freq: 300, to: 3000 }); },
    laugh() { [0, 0.13, 0.26, 0.39].forEach((at, k) => tone(620 - k * 60, 0.1, { type: 'square', gain: 0.045, at, lfo: { rate: 45, depth: 0.12 } })); },
    place(k) {
      const n = [0, 4, 7, 12][k] || 0;
      tone(440 * Math.pow(2, n / 12), 0.14, { type: 'square', gain: 0.05, slide: 1.7, fm: { r: 0.5, d: 0.4 } });
      tone(880 * Math.pow(2, n / 12), 0.1, { gain: 0.05, at: 0.03, fm: { r: 3.5, d: 1.2 } });
    },
    heart() { [0, 0.18, 0.7, 0.88].forEach((at, k) => tone(k % 2 ? 48 : 58, 0.16, { gain: 0.4, at, slide: 0.6, fm: { r: 0.5, d: 0.3 } })); },
    hit() {
      tone(180, 0.9, { gain: 0.6, slide: 0.2 });
      tone(900, 0.4, { type: 'sawtooth', gain: 0.1, slide: 0.15, fm: { r: 1.41, d: 2 } });
      noise(0.7, { gain: 0.4, freq: 7000, to: 200 });
      tone(55, 1.1, { type: 'sawtooth', gain: 0.12, slide: 0.5, lfo: { rate: 18, depth: 0.08 } });
    },
    cut() { noise(0.25, { gain: 0.12, freq: 600, to: 6000 }); tone(220, 0.12, { type: 'square', gain: 0.03, slide: 2 }); },
    tick() { tone(1200, 0.05, { type: 'square', gain: 0.03, fm: { r: 3, d: 1 } }); },
    collapse() {
      [0, -3, -7, -12].forEach((n, k) => tone(262 * Math.pow(2, n / 12), 0.9, { type: 'sawtooth', gain: 0.07, at: k * 0.2, slide: 0.8, lfo: { rate: 7, depth: 0.02 } }));
      noise(2, { gain: 0.08, freq: 3000, to: 120, at: 0.4 });
    },
    logo() {
      [0, 4, 7, 12, 16, 19].forEach((n, k) => tone(523 * Math.pow(2, n / 12), 0.8, { gain: 0.08, at: k * 0.08, fm: { r: 3.5, d: 0.9 } }));
      noise(1.4, { gain: 0.06, freq: 2000, to: 9000, at: 0.3 });
    }
  };

  /* ------------------------------------------------------------------ copione */
  // at: secondo d'inizio. Ogni inquadratura imposta l'occhio all'avvio e disegna le sue scritte.
  const MONTAGE = [
    ['furia', 'm1', 'cyan', 'human'], ['piange', 'm2', 'violet', 'human'], ['sbadiglio', 'm3', 'hazel', 'human'],
    ['fissa', 'm4', 'hazel', 'reptile'], ['ride', 'm5', 'emerald', 'bionic']
  ];
  const SHOTS = [];
  let at = 0;
  const add = (dur, s) => { SHOTS.push(Object.assign({ at, dur }, s)); at += dur; };
  add(3.6, { id: 'black1' });
  add(2.8, { id: 'black2' });
  add(3.4, { id: 'open', expr: 'neutro' });
  add(3.6, { id: 'proud', expr: 'ride' });
  add(5.2, { id: 'cards', expr: 'neutro' });
  add(2.2, { id: 'sweat', expr: 'nervoso' });
  add(2.2, { id: 'fear', expr: 'paura' });
  add(2.6, { id: 'hit', expr: 'furia' });
  MONTAGE.forEach((m, i) => add(1.35, { id: 'mont', expr: m[0], label: m[1], iris: m[2], morph: m[3], k: i }));
  add(4.4, { id: 'stats', expr: 'fissa' });
  add(3.4, { id: 'collapse', expr: 'crollo' });
  add(7.0, { id: 'logo', expr: 'neutro' });
  const TOTAL = at;

  let cur = null;
  let shake = 0;
  let flash = 0;
  function startShot(s) {
    cur = s;
    eye.reflect = [];
    eye.damage = 0;
    if (s.id === 'open') { setLook('cyan', 'human'); SFX.open(); eye.triggerBlink(false, false, 0.9); droneStart(); }
    else if (s.id === 'proud') { SFX.laugh(); }
    else if (s.id === 'sweat') { eye.reflect = ['c', 'c', 'c', 'c']; droneLevel(0.12); }
    else if (s.id === 'fear') { eye.reflect = ['c', 'c', 'c', 'c']; SFX.heart(); }
    else if (s.id === 'hit') { SFX.hit(); eye.addBurst(1); eye.triggerBlink(false, true); shake = 1; flash = 1; droneLevel(0.05); }
    else if (s.id === 'mont') { setLook(s.iris, s.morph); SFX.cut(); shake = 0.25; if (s.expr === 'piange') { eye.triggerTear(); eye.triggerTear(); } }
    else if (s.id === 'stats') { setLook('cyan', 'human'); droneLevel(0.1); }
    else if (s.id === 'collapse') { SFX.collapse(); eye.triggerTear(); eye.triggerTear(); }
    else if (s.id === 'logo') { SFX.logo(); droneLevel(0.06, 2); eye.triggerBlink(false, false, 0.8); }
  }

  /* ------------------------------------------------------------------ disegno di ogni fotogramma */
  let typedCount = 0;
  function keyClicks(text, lt, speed) {
    const n = Math.min(text.length, Math.floor(lt * speed));
    if (n > typedCount && text[n - 1] !== ' ') SFX.key();
    typedCount = n;
  }
  let lastCard = -1;
  let lastStat = -1;

  function drawFrame(t, dt) {
    const s = SHOTS.find((x) => t >= x.at && t < x.at + x.dur) || SHOTS[SHOTS.length - 1];
    if (s !== cur) { typedCount = 0; startShot(s); }
    const lt = t - s.at;
    g.fillStyle = '#05060a';
    g.fillRect(0, 0, W, H);

    // l'occhio
    const eyeOn = s.at >= SHOTS[2].at && s.id !== 'logo';
    if (eyeOn) {
      const ex = s.expr || 'neutro';
      const e = XP.EXPR[ex] || XP.EXPR.neutro;
      eye.expr = ex;
      config.eyeMood = e.mood;
      config.pupilSize = e.pupil;
      // dove guarda
      let nx = Math.sin(t * 0.6) * 0.25;
      let ny = Math.sin(t * 0.43) * 0.12;
      if (s.id === 'cards' || s.id === 'sweat' || s.id === 'fear') { nx = 0; ny = 0.55; }
      if (s.id === 'hit' || s.id === 'logo' || s.id === 'stats') { nx = 0; ny = 0; }
      if (ex === 'ride') ny += 0.12 * Math.sin(t * 22);
      if (ex === 'crollo') { nx = 0; ny = 0.6; }
      pointer.nx += (nx - pointer.nx) * Math.min(1, dt * 6);
      pointer.ny += (ny - pointer.ny) * Math.min(1, dt * 6);
      pointer.lastMove = t;
      if (s.id === 'collapse') eye.damage = clamp(lt / 1.5, 0, 1);
      eye.crackSeed = 7;
      eye.update(dt, t, pointer, config);
      engine.clearOverrides();
      eye.render(engine, t, pointer, config);
      engine.render({ charset: 'engraving', contrast: 1.05, edges: true, dither: false, ditherStrength: 9, invert: false, colored: false });
      let alpha = 1;
      if (s.id === 'open') alpha = clamp(lt / 1.2, 0, 1);
      if (s.id === 'stats') alpha = 0.28;
      if (s.id === 'logo') alpha = clamp(0.2 + lt * 0.05, 0, 0.32);
      let dx = 0;
      let dy = 0;
      if (s.id === 'fear') { dx = (Math.random() - 0.5) * 5; dy = (Math.random() - 0.5) * 3; }
      if (shake > 0) { dx += (Math.random() - 0.5) * 26 * shake; dy += (Math.random() - 0.5) * 16 * shake; shake = Math.max(0, shake - dt * 2.2); }
      if (s.id === 'hit' && lt < 0.45) {
        // glitch: l'occhio sdoppiato in rosso e ciano
        drawEye(alpha * 0.5, dx - 8, dy);
        g.globalCompositeOperation = 'lighter';
        drawEye(alpha * 0.4, dx + 8, dy + 2);
        g.globalCompositeOperation = 'source-over';
      } else drawEye(alpha, dx, dy);
      // vignetta
      const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
      vg.addColorStop(0, 'rgba(5,6,10,0)');
      vg.addColorStop(1, 'rgba(5,6,10,0.85)');
      g.fillStyle = vg;
      g.fillRect(0, 0, W, H);
    }

    // scritte e scene
    if (s.id === 'black1') { caption(T('t1'), lt - 0.4, { bare: true, y: H / 2, fs: 30 }); keyClicks(T('t1'), lt - 0.4, 30); }
    else if (s.id === 'black2') { caption(T('t2'), lt - 0.2, { bare: true, y: H / 2, fs: 30, color: '#5fd4ef', glow: 14 }); keyClicks(T('t2'), lt - 0.2, 30); }
    else if (s.id === 'open') { caption(T('c1'), lt - 1.4); keyClicks(T('c1'), lt - 1.4, 30); }
    else if (s.id === 'proud') { speech(T('s1'), lt - 0.2); caption(T('c2'), lt - 1.4); keyClicks(T('c2'), lt - 1.4, 30); }
    else if (s.id === 'cards' || s.id === 'sweat' || s.id === 'fear') {
      // quattro carte ciano che entrano una alla volta, la catena sale
      const fs = 12;
      const lines0 = cardLines(2);
      const cw = blockWidth(lines0, fs);
      const gap = 26;
      const total = 4 * cw + 3 * gap;
      const x0 = W / 2 - total / 2;
      const base = H - 196;
      const tc = s.id === 'cards' ? lt : 99;
      for (let k = 0; k < 4; k++) {
        const ts = tc - 0.5 - k * 0.75;
        if (ts < 0) continue;
        if (k > lastCard && s.id === 'cards') { lastCard = k; SFX.place(k); }
        const e = clamp(ts / 0.3, 0, 1);
        const y = base + (1 - e) * (1 - e) * 140;
        const x = x0 + k * (cw + gap);
        drawBlock(cardLines(k + 2), x, y, fs, '#5fd4ef', 10);
        g.save();
        g.font = `700 16px ${MONO}`;
        g.textAlign = 'center';
        g.fillStyle = '#f2b84b';
        g.shadowColor = '#f2b84b';
        g.shadowBlur = 8;
        g.fillText(`x${k + 1}`, x + cw / 2, y - 14);
        g.restore();
      }
      const top = { y: 52 };
      if (s.id === 'cards') { caption(T('c3'), lt - 0.2, top); keyClicks(T('c3'), lt - 0.2, 30); }
      if (s.id === 'sweat') { caption(T('c4'), lt - 0.1, top); keyClicks(T('c4'), lt - 0.1, 30); }
      if (s.id === 'fear') { speech(T('s2'), lt - 0.1); caption(T('c5'), lt - 0.9, top); }
    } else if (s.id === 'hit') {
      const lines = bigNumber(214);
      const fs = 30;
      const w = blockWidth(lines, fs);
      const sc = 1 + Math.max(0, 0.4 - lt) * 1.5;
      g.save();
      g.translate(W / 2, H / 2);
      g.scale(sc, sc);
      if (lt < 0.5) drawBlock(lines, -w / 2 + 5, -80, fs, '#5fd4ef', 0);
      drawBlock(lines, -w / 2, -82, fs, '#ff5c6c', 22);
      g.restore();
    } else if (s.id === 'mont') {
      caption(T(s.label), 9, { fs: 40, y: H - 80, color: '#ff5c6c', glow: 18, bare: true });
    } else if (s.id === 'stats') {
      const list = T('stats');
      g.save();
      g.font = `700 34px ${MONO}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      list.forEach((line, i) => {
        const ts = lt - 0.3 - i * 0.85;
        if (ts < 0) return;
        if (i > lastStat) { lastStat = i; SFX.tick(); }
        const last = i === list.length - 1;
        g.globalAlpha = clamp(ts / 0.25, 0, 1);
        g.fillStyle = last ? '#ff5c6c' : '#dde5f0';
        g.shadowColor = last ? '#ff5c6c' : '#5fd4ef';
        g.shadowBlur = last ? 20 : 8;
        g.fillText(line, W / 2, H / 2 - 105 + i * 70);
      });
      g.restore();
    } else if (s.id === 'collapse') {
      caption(T('c6'), lt - 0.8, { fs: 34, color: '#5fd4ef', glow: 16 });
      keyClicks(T('c6'), lt - 0.8, 30);
    } else if (s.id === 'logo') {
      const fs = 19;
      const w = blockWidth(LOGO, fs);
      g.save();
      g.globalAlpha = clamp(lt / 0.6, 0, 1);
      drawBlock(LOGO, W / 2 - w / 2, H / 2 - 150, fs, '#5fd4ef', 18);
      g.restore();
      caption(T('sub'), lt - 0.8, { bare: true, y: H / 2 + 20, fs: 20, color: '#aab6c6' });
      if (lt > 2) caption(T('cta'), 9, { y: H / 2 + 90, fs: 24, color: '#f2b84b', glow: 10 });
      if (lt > 2.6) caption(URL_TEXT, 9, { bare: true, y: H / 2 + 140, fs: 22, color: '#5fd4ef', glow: 12 });
      if (lt > 3.8) caption(T('end'), lt - 3.8, { bare: true, y: H - 46, fs: 18, color: '#7a8798' });
    }

    if (flash > 0) {
      g.fillStyle = `rgba(255, 240, 240, ${flash * 0.55})`;
      g.fillRect(0, 0, W, H);
      flash = Math.max(0, flash - dt * 3);
    }
    // dissolvenza finale
    if (t > TOTAL - 0.8) {
      g.fillStyle = `rgba(0,0,0,${clamp((t - (TOTAL - 0.8)) / 0.8, 0, 1)})`;
      g.fillRect(0, 0, W, H);
    }
  }

  /* ------------------------------------------------------------------ riproduzione e registrazione */
  let running = false;
  let t0 = 0;
  let last = 0;
  let recorder = null;
  let chunks = [];
  function loop(now) {
    if (!running) return;
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    drawFrame(Math.min(t, TOTAL), dt);
    if (t >= TOTAL) { finish(); return; }
    requestAnimationFrame(loop);
  }
  function start(record) {
    audioInit();
    if (ac.state === 'suspended') ac.resume();
    setLook('cyan', 'human');
    cur = null;
    lastCard = -1;
    lastStat = -1;
    shake = 0;
    flash = 0;
    $('ui').classList.add('hidden');
    if (record) {
      const stream = cv.captureStream(30);
      dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
      const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mime = types.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
      chunks = [];
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8000000 } : undefined);
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'lo-sguardo-trailer.webm';
        document.body.appendChild(a);
        a.click();
        a.remove();
        $('ui-note').textContent = T('saved');
      };
      recorder.start(250);
      $('rec').classList.add('on');
    }
    running = true;
    t0 = performance.now();
    last = t0;
    requestAnimationFrame(loop);
  }
  function finish() {
    running = false;
    droneStop();
    $('rec').classList.remove('on');
    if (recorder && recorder.state !== 'inactive') setTimeout(() => recorder.stop(), 300);
    recorder = null;
    $('play').textContent = T('again');
    $('ui').classList.remove('hidden');
  }
  function applyLang() {
    document.documentElement.lang = LANG;
    $('ui-text').textContent = T('ui');
    $('play').textContent = T('play');
    $('record').textContent = T('rec');
    $('ui-note').textContent = T('note');
    $('lang').textContent = T('lang');
  }
  $('play').addEventListener('click', () => start(false));
  $('record').addEventListener('click', () => start(true));
  $('lang').addEventListener('click', () => { LANG = LANG === 'it' ? 'en' : 'it'; applyLang(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && running) { t0 -= (TOTAL * 1000); } });
  applyLang();
  readPalette();
  // anteprima ferma: l'occhio aperto dietro il menu
  (function preview() {
    eye.expr = 'neutro';
    for (let k = 0; k < 40; k++) eye.update(0.05, k * 0.05, pointer, config);
    engine.clearOverrides();
    eye.render(engine, 2, pointer, config);
    engine.render({ charset: 'engraving', contrast: 1.05, edges: true, dither: false, ditherStrength: 9, invert: false, colored: false });
    g.fillStyle = '#05060a';
    g.fillRect(0, 0, W, H);
    drawEye(0.5, 0, 0);
  })();
  window.Trailer = { start, TOTAL, drawFrame };
})();
