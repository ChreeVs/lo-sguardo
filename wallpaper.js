/* ==========================================================================
   LO SGUARDO — Sfondo animato (Wallpaper Engine, Lively, o una pagina aperta)
   Solo gli occhi (due, come nel gioco), a tutto schermo. Impostazioni da:
   - window.WALLPAPER_SETTINGS (scritte dall'export del gioco)
   - l'indirizzo, es. wallpaper.html#pose=piange&iris=violet&gaze=auto
   - le proprieta' di Wallpaper Engine (wallpaperPropertyListener)
   ========================================================================== */
(function () {
  'use strict';

  const A = window.AsciiAtelier;
  const XP = A.Expressive;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  const S = Object.assign({
    zoom: 1.5, detail: 'alto', charset: 'engraving', theme: 'iride', iris: 'cyan',
    edges: true, dither: false, morph: 'human', pose: 'auto', gaze: 'auto', glint: 'tenue'
  }, window.WALLPAPER_SETTINGS || {});
  // impostazioni dall'indirizzo (#chiave=valore&...)
  for (const part of location.hash.replace(/^#/, '').split('&')) {
    const [k, v] = part.split('=');
    if (k && v != null && k in S) S[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? decodeURIComponent(v) : +v;
  }

  const out = document.getElementById('eye-out');
  const probe = document.getElementById('font-probe');
  const engine = new A.AsciiEngine();
  const engineL = new A.AsciiEngine();
  let gapStr = '   ';
  let sideStr = '';
  const eye = new XP.ExpressiveEye();
  const config = { eyeMorph: S.morph, eyeMood: 'alert', gazeMode: 'auto', pupilSize: 0.4 };
  const pointer = { nx: 0, ny: 0, active: false, lastMove: -10 };
  const DETAIL = { normale: 13, alto: 9.5, massimo: 7 };
  const metrics = { charW: 0.6, lineH: 1.06, cellAspect: 0.566 };

  function apply() {
    document.documentElement.setAttribute('data-theme', S.theme);
    document.documentElement.setAttribute('data-iris', S.iris);
    config.eyeMorph = S.morph;
    layout();
  }

  function layout() {
    const r = probe.getBoundingClientRect();
    const len = probe.textContent.length || 40;
    if (r.width > 0 && r.height > 0) {
      metrics.charW = r.width / len / 20;
      metrics.lineH = r.height / 20;
      metrics.cellAspect = metrics.charW / metrics.lineH;
    }
    const W = Math.max(200, window.innerWidth);
    const H = Math.max(120, window.innerHeight);
    const z = clamp(+S.zoom || 1.5, 1, 2.4);
    const aspect = clamp(W / H, 0.72, 3.4);
    const target = DETAIL[S.detail] || DETAIL.alto;
    const cols = clamp(Math.round(W / (metrics.charW * target)), 70, 240);
    const rows = clamp(Math.round((cols * metrics.cellAspect) / aspect), 18, 150);
    const fs = Math.max(3, Math.min(W / (cols * metrics.charW), H / (rows * metrics.lineH)));
    out.style.fontSize = fs.toFixed(2) + 'px';
    // due occhi vicini come in un volto, ognuno nella sua meta'
    const gap = Math.max(2, Math.round(cols * 0.04));
    const side = Math.round(cols * 0.03);
    const half = Math.max(30, Math.floor((cols - gap - 2 * side) / 2));
    engine.resize(half, rows, metrics.cellAspect);
    engineL.resize(half, rows, metrics.cellAspect);
    gapStr = ' '.repeat(gap);
    sideStr = ' '.repeat(side);
    // gli occhi riempiono la loro meta'; lo zoom aggiunge l'ultimo pezzo
    const wh = (half * metrics.cellAspect) / rows;
    eye.fitMul = (Math.min(wh / 1.1, 1.02) / Math.min(1, wh / 1.24)) * clamp(0.86 + 0.12 * (z - 1), 0.86, 1);
  }

  const MIRROR_CH = { 47: 92, 92: 47, 40: 41, 41: 40, 91: 93, 93: 91, 123: 125, 125: 123, 60: 62, 62: 60 };
  function mirrorEngine(en) {
    const { cols, rows, lum, pal, ovr } = en;
    for (let y = 0; y < rows; y++) {
      const o = y * cols;
      for (let a = o, b = o + cols - 1; a < b; a++, b--) {
        let tt = lum[a]; lum[a] = lum[b]; lum[b] = tt;
        tt = pal[a]; pal[a] = pal[b]; pal[b] = tt;
        tt = ovr[a]; ovr[a] = MIRROR_CH[ovr[b]] || ovr[b]; ovr[b] = MIRROR_CH[tt] || tt;
      }
    }
  }
  // l'occhio sinistro e' lo stesso occhio, disegnato con lo sguardo ribaltato e poi specchiato
  function renderEye(en, flip, gx) {
    const save = { gx: eye.gx, pgx: eye.prevGx };
    eye.gx = flip ? -gx : gx;
    eye.prevGx = flip ? -save.pgx : save.pgx;
    const pnx = pointer.nx;
    if (flip) pointer.nx = -pnx;
    en.clearOverrides();
    eye.render(en, t, pointer, config);
    pointer.nx = pnx;
    eye.gx = save.gx; eye.prevGx = save.pgx;
    if (flip) mirrorEngine(en);
  }

  // Con "segue il gioco" lo sfondo vive da solo: cambia espressione ogni tanto
  const CYCLE = ['neutro', 'allegro', 'neutro', 'nervoso', 'arrabbiato', 'neutro', 'piange', 'neutro', 'ride', 'fissa'];
  let cycleIdx = 0;
  let nextChange = 4;

  window.addEventListener('pointermove', (e) => {
    pointer.nx = clamp((e.clientX - window.innerWidth / 2) / (window.innerWidth * 0.45), -1, 1);
    pointer.ny = clamp((e.clientY - window.innerHeight / 2) / (window.innerHeight * 0.5), -1, 1);
  }, { passive: true });

  let t = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    t += dt;
    let expr = S.pose;
    if (expr === 'auto' || !XP.EXPR[expr]) {
      if (t > nextChange) { cycleIdx = (cycleIdx + 1) % CYCLE.length; nextChange = t + 5 + Math.random() * 5; }
      expr = CYCLE[cycleIdx];
    }
    const e = XP.EXPR[expr];
    eye.expr = expr;
    eye.glint = S.glint;
    config.eyeMood = e.mood;
    config.pupilSize = e.pupil;
    if (S.gaze === 'mouse') {
      config.gazeMode = 'cursor';
      pointer.active = true;
      pointer.lastMove = t;
    } else if (S.gaze === 'center') {
      config.gazeMode = 'cursor';
      pointer.nx = 0;
      pointer.ny = 0;
      pointer.active = true;
      pointer.lastMove = t;
    } else config.gazeMode = 'auto';
    eye.update(dt, t, pointer, config);
    if (expr === 'piange' && Math.random() < dt * 0.5) eye.triggerTear();
    renderEye(engine, false, eye.gx - 0.05);
    renderEye(engineL, true, eye.gx + 0.05);
    const colored = S.theme === 'iride';
    const ropt = { charset: S.charset, contrast: 1.05, edges: S.edges, dither: S.dither, ditherStrength: 9, invert: false, colored };
    const rL = engineL.render(ropt);
    const r = engine.render(ropt);
    const both = (x, y) => { const la = x.split('\n'); const lb = y.split('\n'); return la.map((l, i) => sideStr + l + gapStr + (lb[i] || '') + sideStr).join('\n'); };
    if (colored) out.innerHTML = both(rL.html, r.html); else out.textContent = both(rL.plain, r.plain);
    requestAnimationFrame(frame);
  }

  // Proprieta' modificabili da Wallpaper Engine
  window.wallpaperPropertyListener = {
    applyUserProperties(p) {
      for (const k of Object.keys(p)) if (k in S && p[k] && 'value' in p[k]) S[k] = p[k].value;
      apply();
    }
  };

  window.addEventListener('resize', layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  apply();
  requestAnimationFrame(frame);
})();
