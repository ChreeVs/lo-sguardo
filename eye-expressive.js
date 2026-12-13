/* ==========================================================================
   OCCHIO ESPRESSIVO — usato dal gioco (sguardo.js) e dagli sfondi animati
   Espressioni (palpebre, pupilla, sopracciglio, capillari, crepe, onde d'urto)
   sopra l'EyeScene di scenes.js. Espone window.AsciiAtelier.Expressive.
   ========================================================================== */
(function () {
  'use strict';
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const A = window.AsciiAtelier || {};
  const hasEye = !!(A.AsciiEngine && A.Scenes && A.Scenes.EyeScene);


  // open: apertura · droop: palpebra sup. bassa · tilt: + triste / − arrabbiato · men: occhio lucido · raise: palpebra inf. che sorride
  const EXPR = {
    // red = capillari rossi nel bianco dell'occhio (0-1)
    neutro:     { open: 1.0,  droop: 0.0,   tilt: 0.0,   men: 0, raise: 0.0,   red: 0,    mood: 'alert',       pupil: 0.40, label: 'TI OSSERVA' },
    allegro:    { open: 0.88, droop: 0.04,  tilt: 0.03,  men: 0, raise: 0.21,  red: 0,    mood: 'alert',       pupil: 0.52, label: 'È ALLEGRO' },
    ride:       { open: 0.52, droop: 0.08,  tilt: 0.04,  men: 0.4, raise: 0.3, red: 0.05, mood: 'alert',       pupil: 0.55, label: 'RIDE DI TE' },
    nervoso:    { open: 1.3,  droop: -0.08, tilt: -0.04, men: 0, raise: 0.0,   red: 0.15, mood: 'alarmed',     pupil: 0.30, label: 'È NERVOSO' },
    arrabbiato: { open: 0.64, droop: 0.14,  tilt: -0.2,  men: 0, raise: 0.08,  red: 0.45, mood: 'alarmed',     pupil: 0.22, label: 'È ARRABBIATO' },
    furia:      { open: 0.5,  droop: 0.17,  tilt: -0.25, men: 0, raise: 0.1,   red: 0.8,  mood: 'alarmed',     pupil: 0.17, label: 'È FURIOSO' },
    piange:     { open: 0.78, droop: 0.12,  tilt: 0.24,  men: 1, raise: 0.04,  red: 0.4,  mood: 'melancholic', pupil: 0.48, label: 'PIANGE' },
    paura:      { open: 1.45, droop: -0.1, tilt: 0.12,  men: 0.6, raise: 0.0, red: 0.2, mood: 'alarmed',     pupil: 0.16, label: 'HA PAURA' },
    minaccia:   { open: 0.96, droop: 0.12,  tilt: -0.17, men: 0, raise: 0.06,  red: 0.5,  mood: 'alert',       pupil: 0.15, label: 'TI FISSA, FURIOSO' },
    fissa:      { open: 1.08, droop: 0.04,  tilt: -0.06, men: 0.2, raise: 0.05, red: 0,  mood: 'alert',       pupil: 0.26, label: 'TI FISSA' },
    sbadiglio:  { open: 0.38, droop: 0.16,  tilt: 0.04,  men: 0.3, raise: 0.0, red: 0,    mood: 'sleepy',      pupil: 0.44, label: 'SBADIGLIA' },
    crollo:     { open: 0.14, droop: 0.22,  tilt: 0.12,  men: 1, raise: 0.0,   red: 0.5,  mood: 'sleepy',      pupil: 0.50, label: 'È CROLLATO' },
    nascosto:   { open: 0.2,  droop: 0.2,   tilt: 0.16,  men: 0.7, raise: 0.12, red: 0.15, mood: 'alarmed',    pupil: 0.12, label: 'SI NASCONDE' },
    // solo per la sconfitta "Ti ha visto": spalancato, iniettato di sangue, pupilla enorme
    visto:      { open: 1.55, droop: -0.12, tilt: 0.0,  men: 0.5, raise: 0.0, red: 1.0,  mood: 'alarmed',     pupil: 0.68, label: 'TI HA VISTO' }
  };

  // Sopracciglio per espressione: lift = altezza, arch = arco, tilt = + interno alto (triste) / − interno basso (rabbia),
  // tent = picco interno del pianto, thick = spessore, twitch = tremito
  // Quanto resta del riflesso sulla cornea (1 = come nella galleria)
  const GLINT = { spento: 0.25, tenue: 0.55, medio: 0.78, forte: 1 };

  const BROW = {
    neutro:     { lift: 0.0,   arch: 0.06,  tilt: 0.0,   tent: 0.0,  thick: 0.10, twitch: 0 },
    allegro:    { lift: 0.05,  arch: 0.11,  tilt: -0.01, tent: 0.0,  thick: 0.07, twitch: 0 },
    ride:       { lift: 0.03,  arch: 0.13,  tilt: -0.02, tent: 0.0,  thick: 0.07, twitch: 0.006 },
    nervoso:    { lift: 0.11,  arch: 0.05,  tilt: 0.03,  tent: 0.02, thick: 0.08, twitch: 0.008 },
    arrabbiato: { lift: -0.07, arch: 0.0,   tilt: -0.13, tent: 0.0,  thick: 0.10, twitch: 0.004 },
    furia:      { lift: -0.11, arch: -0.02, tilt: -0.18, tent: 0.0,  thick: 0.11, twitch: 0.01 },
    piange:     { lift: 0.03,  arch: -0.03, tilt: 0.1,   tent: 0.07, thick: 0.08, twitch: 0.004 },
    paura:      { lift: 0.15,  arch: 0.02,  tilt: 0.1,   tent: 0.06, thick: 0.08, twitch: 0.022 },
    minaccia:   { lift: -0.1,  arch: -0.01, tilt: -0.17, tent: 0.0,  thick: 0.12, twitch: 0.003 },
    fissa:      { lift: -0.03, arch: 0.03,  tilt: -0.05, tent: 0.0,  thick: 0.09, twitch: 0 },
    sbadiglio:  { lift: 0.08,  arch: 0.08,  tilt: 0.02,  tent: 0.02, thick: 0.08, twitch: 0 },
    crollo:     { lift: -0.12, arch: 0.02,  tilt: 0.06,  tent: 0.02, thick: 0.08, twitch: 0 },
    nascosto:   { lift: 0.12,  arch: 0.0,   tilt: 0.14,  tent: 0.08, thick: 0.08, twitch: 0.03 },
    visto:      { lift: 0.18,  arch: 0.0,   tilt: 0.04,  tent: 0.0,  thick: 0.09, twitch: 0.03 }
  };

  let ExpressiveEye = null;
  if (hasEye) {
    ExpressiveEye = class extends A.Scenes.EyeScene {
      constructor() {
        super();
        this.expr = 'neutro';
        this.mix = { open: 1, droop: 0, tilt: 0, men: 0, raise: 0, red: 0 };
        this.brow = Object.assign({}, BROW.neutro);
      }
      // lidHold (0-1): tiene la palpebra chiusa quanto si vuole, per chiuderla piano
      getBlinkAmount() {
        const b = super.getBlinkAmount();
        return this.lidHold > 0 ? Math.max(b, Math.min(1, this.lidHold)) : b;
      }
      update(dt, t, pointer, config) {
        if (this.noBlink) this.nextBlinkAt = t + 60;
        super.update(dt, t, pointer, config);
        const e = EXPR[this.expr] || EXPR.neutro;
        const k = 1 - Math.exp(-6 * dt);
        for (const key of Object.keys(this.mix)) this.mix[key] += (e[key] - this.mix[key]) * k;
        this.lidOpenMult = this.mix.open;
        this.lidDroopTop = this.mix.droop;
        this.lidSadTilt = this.mix.tilt;
        this.meniscusBoost = this.mix.men;
        this.lidLowerRaise = this.mix.raise;
        // Il sopracciglio si muove un po' più svelto delle palpebre: è il primo a reagire
        const bt = BROW[this.expr] || BROW.neutro;
        const kb = 1 - Math.exp(-9 * dt);
        // sopracciglia piu' mobili: e' li' che si legge l'umore
        const gain = this.browGain || 1;
        for (const key of Object.keys(this.brow)) {
          const target = key === 'lift' || key === 'tilt' || key === 'tent' ? bt[key] * gain : bt[key];
          this.brow[key] += (target - this.brow[key]) * kb;
        }
        this.browTime = t;
      }
      render(engine, t, pointer, config) {
        super.render(engine, t, pointer, config);
        this.softenGlint(engine);
        this.drawVeins(engine);
        this.drawScars(engine);
        this.drawCracks(engine);
        this.drawBursts(engine, t);
        this.drawReflections(engine, t);
        this.drawBrow(engine);
      }
      // Riflesso sulla cornea: nel motore originale e' un blocco di caratteri pieni
      // bianchissimi. Qui lo si attenua (impostazione "riflesso").
      softenGlint(engine) {
        const k = GLINT[this.glint] ?? GLINT.tenue;
        if (k >= 1) return;
        const lum = engine.lum;
        const pal = engine.pal;
        for (let i = 0; i < pal.length; i++) {
          if (pal[i] === 14) {
            lum[i] *= k;
            pal[i] = k > 0.5 ? 13 : 11;
          } else if (pal[i] === 13 && k < 0.5) {
            lum[i] *= 0.6 + k * 0.4;
          }
        }
      }
      // Coordinate mondo -> cella, come nel render dell'occhio
      cellMap(engine) {
        const cols = engine.cols;
        const rows = engine.rows;
        const worldHalfW = (cols * engine.cellAspect) / rows;
        const fit = Math.min(1.0, worldHalfW / 1.24) * (this.fitMul || 1);
        return {
          col: (u) => Math.round((u * fit / (2 * worldHalfW) + 0.5) * cols - 0.5),
          row: (y) => Math.round((0.5 - (y * fit) / 2) * rows - 0.5)
        };
      }
      addBurst(power) {
        this.bursts = this.bursts || [];
        this.bursts.push({ t0: this.browTime || 0, power: clamp(power, 0.05, 1) });
      }
      // Onda d'urto: anelli di caratteri che partono dall'iride e si allargano
      drawBursts(engine, t) {
        if (!this.bursts || !this.bursts.length) return;
        const m = this.cellMap(engine);
        this.bursts = this.bursts.filter((b) => t - b.t0 < 0.75);
        for (const b of this.bursts) {
          const age = (t - b.t0) / 0.75;
          const rings = b.power > 0.5 ? 2 : 1;
          for (let k = 0; k < rings; k++) {
            const a = age - k * 0.18;
            if (a < 0) continue;
            const rad = 0.25 + a * (0.9 + b.power * 1.1);
            const ch = a < 0.25 ? '#' : a < 0.5 ? '*' : a < 0.75 ? '+' : '.';
            const pal = b.power > 0.6 ? 15 : b.power > 0.3 ? 12 : 11;
            const n = Math.round(40 + rad * 70);
            for (let j = 0; j < n; j++) {
              const th = (j / n) * Math.PI * 2;
              engine.stampChar(m.col(Math.cos(th) * rad * 1.25), m.row(Math.sin(th) * rad * 0.8), ch, pal);
            }
          }
        }
      }
      // Crepe: piu' l'occhio e' danneggiato, piu' crepe scure attraversano il bianco
      drawCracks(engine) {
        const dmg = clamp(this.damage || 0, 0, 1);
        const count = Math.floor(dmg * 8);
        if (!count) return;
        const m = this.cellMap(engine);
        let seed = (this.crackSeed || 1) * 9301 + 49297;
        const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
        for (let k = 0; k < count; k++) {
          const th = rnd() * Math.PI * 2;
          let x = Math.cos(th) * 0.92;
          let y = Math.sin(th) * 0.42;
          const len = 0.25 + rnd() * 0.3;
          let dirx = -Math.cos(th);
          let diry = -Math.sin(th) * 0.6;
          for (let d = 0; d < len; d += 0.025) {
            dirx += (rnd() - 0.5) * 0.5;
            diry += (rnd() - 0.5) * 0.5;
            const l = Math.hypot(dirx, diry) || 1;
            dirx /= l;
            diry /= l;
            x += dirx * 0.025;
            y += diry * 0.025;
            const slope = diry / (Math.abs(dirx) + 1e-3);
            const ch = Math.abs(slope) < 0.35 ? '_' : Math.abs(slope) > 2.5 ? '|' : slope > 0 ? '/' : '\\';
            const c = m.col(x);
            const r = m.row(y);
            const idx = r * engine.cols + c;
            // solo sul bianco dell'occhio (palette 5-7) o sulla rete dei capillari
            if (r >= 0 && r < engine.rows && c >= 0 && c < engine.cols) {
              const p = engine.pal[idx];
              if ((p >= 5 && p <= 7) || p === 15) engine.stampChar(c, r, ch, 1);
            }
          }
        }
      }
      // Cicatrici: le sedute gia' superate lasciano segni sottili che restano per tutta la partita
      drawScars(engine) {
        const n = clamp(Math.floor(this.scars || 0), 0, 14);
        if (!n) return;
        const m = this.cellMap(engine);
        let seed = (this.scarSeed || 5) * 7919 + 13;
        const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
        for (let k = 0; k < n; k++) {
          const th = rnd() * Math.PI * 2;
          let x = Math.cos(th) * (0.55 + rnd() * 0.35);
          let y = Math.sin(th) * (0.2 + rnd() * 0.2);
          let dirx = rnd() - 0.5;
          let diry = rnd() - 0.5;
          const len = 0.1 + rnd() * 0.16;
          for (let d = 0; d < len; d += 0.025) {
            dirx += (rnd() - 0.5) * 0.6;
            diry += (rnd() - 0.5) * 0.6;
            const l = Math.hypot(dirx, diry) || 1;
            x += (dirx / l) * 0.025;
            y += (diry / l) * 0.025;
            const slope = diry / (Math.abs(dirx) + 1e-3);
            const ch = Math.abs(slope) < 0.35 ? '-' : Math.abs(slope) > 2.5 ? ':' : slope > 0 ? '/' : '\\';
            const c = m.col(x);
            const r = m.row(y);
            if (r < 0 || r >= engine.rows || c < 0 || c >= engine.cols) continue;
            const p = engine.pal[r * engine.cols + c];
            if ((p >= 5 && p <= 7) || p === 15) engine.stampChar(c, r, ch, 2);
          }
        }
      }
      // Riflessi: le carte messe in fila si specchiano nell'iride, ognuna col suo colore
      // (palette 16 ciano, 17 ambra, 18 viola, 13 lacrima)
      drawReflections(engine, t) {
        const list = this.reflect || [];
        if (!list.length || this.getBlinkAmount() > 0.45) return;
        const m = this.cellMap(engine);
        const cx = 0.035 + this.gx * 0.72;
        const cy = this.gy * 0.72;
        const SYM = { c: ['o', 16], a: ['^', 17], v: ['*', 18], x: ['~', 13] };
        const n = list.length;
        for (let k = 0; k < n; k++) {
          const [ch, pal] = SYM[list[k]] || SYM.x;
          // arco in alto a sinistra della pupilla, come il riflesso di una finestra
          const ang = Math.PI * (0.7 + (k - (n - 1) / 2) * 0.2) + Math.sin(t * 1.3 + k) * 0.03;
          const rad = 0.1 + 0.008 * Math.sin(t * 2 + k * 1.7);
          const c = m.col(cx + Math.cos(ang) * rad * 1.15);
          const r = m.row(cy + Math.sin(ang) * rad * 0.9);
          if (r < 0 || r >= engine.rows || c < 0 || c >= engine.cols) continue;
          engine.stampChar(c, r, ch, pal);
        }
      }
      // Capillari: venature rosse che partono dagli angoli del bianco dell'occhio.
      // Ricolorano i caratteri della sclera (palette 5-7) con il rosso dei capillari (15).
      drawVeins(engine) {
        const red = this.mix.red;
        if (red < 0.02) return;
        const cols = engine.cols;
        const rows = engine.rows;
        const pal = engine.pal;
        const cx = cols / 2;
        for (let r = 0; r < rows; r++) {
          const off = r * cols;
          for (let c = 0; c < cols; c++) {
            const p = pal[off + c];
            if (p < 5 || p > 7) continue;
            const side = Math.abs(c - cx) / cx; // 0 al centro, 1 agli angoli
            const vein = Math.abs(Math.sin(c * 0.37 + Math.sin(r * 0.83 + c * 0.06) * 2.4 + (c > cx ? 1.7 : 0)));
            if (vein < red * 0.32 * (0.25 + side * 1.4)) pal[off + c] = 15;
          }
        }
      }
      // Sopracciglio in caratteri sopra l'occhio: altezza, arco, inclinazione e "tenda"
      // (il centro-interno che si alza nel pianto) cambiano con l'espressione.
      drawBrow(engine) {
        const br = this.brow;
        const cols = engine.cols;
        const rows = engine.rows;
        const worldHalfW = (cols * engine.cellAspect) / rows;
        const fitScale = Math.min(1.0, worldHalfW / 1.24) * (this.fitMul || 1);
        const eyeHalfW = 0.96;
        const blink = this.getBlinkAmount();
        const twitch = br.twitch * Math.sin((this.browTime || 0) * 31);
        const yAt = (x) => 0.56 + br.lift + br.arch * (1 - x * x) + br.tilt * (-x)
          + br.tent * Math.exp(-Math.pow((x + 0.38) / 0.3, 2)) + this.gy * 0.1 - blink * 0.035 + twitch;
        const toCol = (u) => Math.round((u * fitScale / (2 * worldHalfW) + 0.5) * cols - 0.5);
        const toRow = (y) => Math.round((0.5 - (y * fitScale) / 2) * rows - 0.5);
        const c0 = toCol(-0.93 * eyeHalfW);
        const c1 = toCol(0.9 * eyeHalfW);
        const rowsPerUnit = (rows * fitScale) / 2;
        for (let c = c0; c <= c1; c++) {
          const u = (((c + 0.5) / cols) - 0.5) * 2 * worldHalfW / fitScale;
          const x = u / eyeHalfW;
          const y = yAt(x);
          const dy = (yAt(x + 0.04) - yAt(x - 0.04)) / 0.08; // pendenza nel mondo
          const slope = dy * (rowsPerUnit / ((cols / (2 * worldHalfW / fitScale)) / eyeHalfW)); // righe per colonna
          const r = toRow(y);
          // Lato interno (sinistra) più folto, coda esterna sottile
          const thick = br.thick * (1 - 0.55 * (x + 1) / 2);
          const n = Math.max(1, Math.round(thick * rowsPerUnit));
          let top;
          if (slope > 0.45) top = '/';
          else if (slope < -0.45) top = '\\';
          else top = Math.abs(slope) < 0.15 && c % 5 !== 0 ? '~' : '-';
          // Alone vuoto sopra e sotto: stacca il sopracciglio dalla trama della pelle
          engine.stampChar(c, r - 1, ' ', 0);
          engine.stampChar(c, r + n, ' ', 0);
          engine.stampChar(c, r, top, 4);
          for (let k = 1; k < n; k++) engine.stampChar(c, r + k, k === n - 1 ? '"' : '#', 3);
        }
      }
    };
  }

  A.Expressive = { EXPR, BROW, GLINT, ExpressiveEye };
  window.AsciiAtelier = A;
})();
