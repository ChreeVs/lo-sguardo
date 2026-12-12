/* ==========================================================================
   LO SGUARDO — Sfondo animato (Wallpaper Engine, Lively, o una pagina aperta)
   Solo l'occhio, a tutto schermo. Impostazioni da:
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
    const cols = clamp(Math.round((z * W) / (metrics.charW * target)), 70, 240);
    const rows = clamp(Math.round((cols * metrics.cellAspect) / aspect), 18, 150);
    const fs = Math.max(3, Math.min(W / (cols * metrics.charW), H / (rows * metrics.lineH)) * z);
    out.style.fontSize = fs.toFixed(2) + 'px';
    engine.resize(cols, rows, metrics.cellAspect);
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
    engine.clearOverrides();
    eye.render(engine, t, pointer, config);
    const colored = S.theme === 'iride';
    const r = engine.render({ charset: S.charset, contrast: 1.05, edges: S.edges, dither: S.dither, ditherStrength: 9, invert: false, colored });
    if (colored) out.innerHTML = r.html; else out.textContent = r.plain;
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
