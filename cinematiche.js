/* Lo Sguardo: le cinematiche horror brevi (tutto tranne la sconfitta "Ti ha visto", che sta in sguardo.js).
   Il file non tocca le regole: sguardo.js lo chiama in pochi punti e gli passa quello che serve (Cine.init).
   Tutto si spegne con l'impostazione "cinematiche"; "effetti ridotti" toglie lampi e immagini di un fotogramma.

   - Inizio seduta: buio, un respiro, poi la palpebra si apre e l'occhio ti sta gia' guardando
   - Lucidita' bassa: occhietti negli angoli, battito che accelera, qualche parola che cambia per un attimo
   - Rabbia piena: la pelle accanto all'occhio si crepa a caratteri e il secondo occhio si apre strappandola
   - Vittoria: nella scena della carta c'e' sempre un dettaglio storto, e una ninna nanna stonata
   - Titolo: ogni tanto, per un solo fotogramma, un volto fatto di caratteri */
(function () {
  'use strict';
  let api = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const now = () => performance.now() / 1000;
  const cursor = { x: innerWidth / 2, y: innerHeight * 0.6 };
  addEventListener('pointermove', (e) => { cursor.x = e.clientX; cursor.y = e.clientY; }, { passive: true });

  const on = () => !!api && api.on();
  const calm = () => !!api && api.calm();
  const eye = () => (api ? api.eye() : null);

  /* ---- Suoni: fatti con il sintetizzatore del gioco (rispettano volume e audio spento) ---- */
  const SND = {
    // respiro lento: dentro e fuori
    breath(r) {
      r.noise(1.2, { gain: 0.06, freq: 380, to: 1100, band: true });
      r.noise(1.5, { gain: 0.05, freq: 1000, to: 260, band: true, at: 1.25 });
    },
    // un clic umido: la palpebra che si stacca
    wet(r) {
      r.noise(0.06, { gain: 0.2, freq: 2600, to: 500, band: true });
      r.tone(300, 0.1, { type: 'triangle', gain: 0.06, slide: 0.4, at: 0.02 });
      r.noise(0.05, { gain: 0.12, freq: 1100, to: 3200, band: true, at: 0.09 });
    },
    // la pelle che si crepa: piccoli schiocchi
    crack(r) { r.noise(0.04, { gain: 0.08 + Math.random() * 0.1, freq: 1500 + Math.random() * 3500, to: 400, band: true }); },
    // lo strappo
    rip(r) {
      r.noise(0.55, { gain: 0.34, freq: 3200, to: 180, band: true });
      r.noise(0.25, { gain: 0.2, freq: 900, to: 2600, band: true, at: 0.05 });
      r.tone(70, 0.7, { type: 'sawtooth', gain: 0.12, slide: 0.45 });
    },
    // ronzio basso
    hum(r, dur) {
      r.tone(46, dur, { type: 'sawtooth', gain: 0.07, attack: 0.25, lfo: { rate: 6, depth: 0.03 } });
      r.tone(93, dur, { gain: 0.035, attack: 0.4, slide: 0.97 });
    },
    // un battito, piu' piano di quello del gioco
    pulse(r, g) { [0, 0.15].forEach((at, k) => r.tone(k ? 47 : 57, 0.14, { gain: 0.2 * g, at, slide: 0.6, fm: { r: 0.5, d: 0.3 } })); },
    // un occhietto che si apre
    peep(r) { r.tone(1700 + Math.random() * 900, 0.05, { gain: 0.012, slide: 0.5 }); },
    // ninna nanna da carillon, stonata: ogni nota un po' calante, l'ultima scivola giu'
    lullaby(r) {
      const mel = [[7, 0.5], [4, 0.5], [7, 0.5], [4, 0.5], [9, 0.45], [7, 0.45], [4, 0.9], [2, 0.6], [4, 1.4]];
      let at = 0.15;
      mel.forEach(([n, d], i) => {
        const cents = rnd(-45, 15) - i * 4;
        const f = 523 * Math.pow(2, (n + cents / 100) / 12);
        const last = i === mel.length - 1;
        r.tone(f, d * 1.6, { gain: 0.045, at, slide: last ? 0.8 : 0.995, fm: { r: 3.01, d: 0.25 } });
        r.tone(f * 2.005, d * 0.8, { gain: 0.012, at: at + 0.01 });
        at += d * 0.62;
      });
    }
  };
  function snd(name, ...a) {
    const r = api && api.sfx && api.sfx.raw;
    if (!r || !api.sfx.on) return;
    try { SND[name](r, ...a); } catch (e) { /* niente audio */ }
  }

  function canvas(cls, z) {
    const cv = document.createElement('canvas');
    cv.className = 'cine-fx ' + cls;
    cv.setAttribute('aria-hidden', 'true');
    cv.style.zIndex = z;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { cv, ctx, W: innerWidth, H: innerHeight };
  }

  // un occhietto ASCII: open 0..1, la pupilla guarda (dx, dy) in -1..1
  function smallEye(ctx, x, y, s, open, dx, dy, alpha) {
    ctx.font = `500 ${s.toFixed(1)}px "JetBrains Mono", monospace`;
    const w = s * 0.6;
    const x0 = x - w * 4.5;
    const put = (str, row) => ctx.fillText(str, x0, y + (row - 1) * s * 1.05);
    ctx.globalAlpha = alpha;
    if (open <= 0.05) { ctx.fillStyle = 'rgba(150,140,128,0.55)'; put(' ------- ', 1); }
    else if (open < 0.6) {
      ctx.fillStyle = 'rgba(185,175,160,0.8)';
      put('(-=====-)', 1);
      ctx.fillStyle = '#c0394f';
      ctx.fillText('o', x0 + w * (4 + Math.round(dx * 2)), y);
    } else {
      ctx.fillStyle = 'rgba(205,195,178,0.9)';
      put(' .-~~~-. ', 0);
      put('(       )', 1);
      put(" '-...-' ", 2);
      ctx.fillStyle = '#e0485e';
      ctx.fillText('@', x0 + w * (4 + Math.round(dx * 2.4)), y + Math.round(dy * 0.6) * s * 0.35);
    }
    ctx.globalAlpha = 1;
  }
  const lookAt = (x, y) => { const vx = cursor.x - x; const vy = cursor.y - y; const d = Math.hypot(vx, vy) || 1; return [vx / d, vy / d]; };

  /* ================= Inizio seduta ================= */
  // Il velo della seduta parte gia' chiuso: buio e un respiro. Quando si apre, l'occhio
  // e' ancora chiuso; si stacca con un clic umido e ti sta gia' fissando.
  function sessionStart(veil) {
    if (!on() || !veil) return false;
    veil.classList.add('cine');
    const e = eye();
    if (e) e.lidHold = 1;
    if (api.react) api.react('fissa', 3.4);
    snd('breath');
    setTimeout(() => {
      snd('wet');
      const t0 = now();
      const step = () => {
        const ee = eye();
        if (!ee || api.defeat()) return;
        const p = (now() - t0) / 0.55;
        ee.lidHold = p >= 1 ? 0 : Math.max(0.001, 1 - p * p);
        if (p < 1) requestAnimationFrame(step);
      };
      step();
    }, 1800);
    return true;
  }

  /* ================= Lucidita' bassa ================= */
  // Con 3 tacche o meno: negli angoli si aprono occhietti che ti guardano e spariscono,
  // il battito accelera e ogni tanto una parola delle scritte cambia per un attimo.
  const low = { cv: null, ctx: null, W: 0, H: 0, eyes: [], nextEye: 0, nextBeat: 0, nextWord: 0, on: false };
  const CREEPY = {
    3: ['qui', 'sei', 'mio'],
    4: ['vedo', 'buio', 'vivo'],
    5: ['resta', 'sento', 'dorme'],
    6: ['guarda', 'dietro', 'occhio'],
    7: ['sveglio', 'ascolta', 'ricorda'],
    8: ['ti vedo.', 'non vai.']
  };
  function lowActive() {
    if (!on() || api.defeat() || api.sceneBusy()) return false;
    const G = api.G();
    return !!G && G.mode === 'play' && G.luc > 0 && G.luc <= 3;
  }
  function lowStop() {
    if (low.cv) low.cv.remove();
    low.cv = null;
    low.eyes = [];
    low.on = false;
  }
  function lowSpawn(t) {
    const W = low.W;
    const H = low.H;
    for (let k = 0; k < 20; k++) {
      const left = Math.random() < 0.5;
      const top = Math.random() < 0.5;
      const x = left ? rnd(0.04, 0.2) * W : rnd(0.8, 0.96) * W;
      const y = top ? rnd(0.1, 0.32) * H : rnd(0.62, 0.86) * H;
      const size = rnd(13, 20);
      if (low.eyes.some((o) => Math.abs(o.x - x) < 120 && Math.abs(o.y - y) < 50)) continue;
      low.eyes.push({ x, y, size, at: t, life: rnd(1.4, 2.6), blink: t + rnd(0.6, 1.2), peeped: false });
      return;
    }
  }
  // una parola delle scritte cambia per un attimo (stessa lunghezza: niente salti)
  function lowWord() {
    const roots = document.querySelectorAll('.s-side, .s-top, .speech:not(.hidden), .s-row-wrap, #beats-big');
    const cand = [];
    roots.forEach((r) => {
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const par = n.parentElement;
        if (!par || !par.offsetParent) continue;
        const re = /[a-zA-Zà-ù]{3,8}/g;
        let m;
        while ((m = re.exec(n.nodeValue))) if (CREEPY[m[0].length]) cand.push([n, m.index, m[0]]);
      }
    });
    if (!cand.length) return;
    const [node, i, word] = pick(cand);
    let rep = pick(CREEPY[word.length]);
    if (word === word.toUpperCase()) rep = rep.toUpperCase();
    const orig = node.nodeValue;
    const mod = orig.slice(0, i) + rep + orig.slice(i + word.length);
    node.nodeValue = mod;
    setTimeout(() => { if (node.nodeValue === mod) node.nodeValue = orig; }, rnd(180, 380));
  }
  function lowTick() {
    if (!lowActive()) { if (low.cv) lowStop(); return; }
    const t = now();
    const G = api.G();
    if (!low.cv) {
      Object.assign(low, canvas('cine-low', 3));
      low.nextEye = t + 0.6;
      low.nextBeat = t + 0.2;
      low.nextWord = t + rnd(2.5, 4);
    }
    const lv = clamp(G.luc, 1, 3); // 1 = l'ultima tacca
    if (t >= low.nextBeat) { snd('pulse', 0.5 + (3 - lv) * 0.2); low.nextBeat = t + [0, 0.95, 1.35, 1.8][lv]; }
    if (t >= low.nextEye && low.eyes.length < 4 - lv + 1) { lowSpawn(t); low.nextEye = t + rnd(1.2, 3.2) * (0.5 + lv * 0.25); }
    if (t >= low.nextWord) { lowWord(); low.nextWord = t + rnd(4, 8) * (0.6 + lv * 0.2); }
    const ctx = low.ctx;
    ctx.clearRect(0, 0, low.W, low.H);
    low.eyes = low.eyes.filter((o) => t - o.at < o.life);
    for (const o of low.eyes) {
      const age = t - o.at;
      if (!o.peeped && age > 0.05) { o.peeped = true; snd('peep'); }
      let open = clamp(age / 0.3, 0, 1);
      if (age > o.life - 0.25) open = clamp((o.life - age) / 0.25, 0, 1) * 0.5;
      else if (t > o.blink && t - o.blink < 0.13) open = 0.3;
      const [dx, dy] = lookAt(o.x, o.y);
      smallEye(ctx, o.x, o.y, o.size, open, dx, dy, clamp(age / 0.2, 0, 1));
    }
  }

  /* ================= Rabbia piena ================= */
  // La pelle accanto all'occhio si crepa a caratteri, poi si strappa e il secondo occhio si apre.
  // Ritorna dopo quanti ms aprire il secondo occhio (0 = cinematiche spente: fa tutto il gioco).
  const RIP_AT = 1.15;
  function crackChar(dx, dy) {
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ax > ay * 2.2) return Math.random() < 0.5 ? '-' : '~';
    if (ay > ax * 2.2) return Math.random() < 0.7 ? '|' : '!';
    return dx * dy > 0 ? '\\' : '/';
  }
  function rage(fr) {
    if (!on() || !fr || !fr.w) return 0;
    const { cv, ctx, W, H } = canvas('cine-rage', 3);
    // dove si aprira' il secondo occhio: la meta' sinistra (il primo scivola a destra)
    const cx = fr.cx - fr.w * 0.235;
    const cy = fr.cy;
    const R = Math.min(fr.w * 0.16, fr.h * 0.36);
    const pts = [];
    // la fessura a mandorla, dal centro verso i due lati
    for (const side of [-1, 1]) {
      let y = cy;
      for (let x = 0; x <= R * 1.15; x += 9) {
        const k = x / (R * 1.15);
        y = cy + (Math.random() - 0.5) * 6 + Math.sin(k * Math.PI) * 4;
        pts.push({ x: cx + side * x, y, ch: crackChar(1, (Math.random() - 0.5) * 0.6), at: 0.1 + k * 0.55 });
      }
    }
    // crepe che si diramano verso l'alto e il basso
    const branch = (x, y, ang, len, at0, depth) => {
      let px = x;
      let py = y;
      let a = ang;
      const n = Math.floor(len / 10);
      for (let i = 1; i <= n; i++) {
        a += (Math.random() - 0.5) * 0.5;
        const nx = px + Math.cos(a) * 10;
        const ny = py + Math.sin(a) * 10;
        pts.push({ x: nx, y: ny, ch: crackChar(nx - px, ny - py), at: at0 + i * 0.03 });
        px = nx;
        py = ny;
        if (depth < 2 && Math.random() < 0.1) branch(px, py, a + (Math.random() < 0.5 ? -0.7 : 0.7), len * 0.45, at0 + i * 0.03, depth + 1);
      }
    };
    for (let i = 0; i < 11; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = cx + side * rnd(0, R);
      const up = Math.random() < 0.5 ? -1 : 1;
      const a = up * rnd(0.5, 1.3); // verso l'alto o il basso, piegata verso l'esterno
      branch(x, cy, side < 0 ? Math.PI - a : a, rnd(R * 0.35, R * 0.8), 0.2 + Math.random() * 0.45, 0);
    }
    pts.forEach((p) => { p.vx = 0; p.vy = 0; p.a = 1; p.played = false; });
    snd('hum', 2.3);
    const t0 = now();
    let ripped = false;
    let last = t0;
    const glow = !calm();
    const tick = () => {
      const t = now() - t0;
      const dt = Math.min(0.05, now() - last);
      last = now();
      ctx.clearRect(0, 0, W, H);
      // la pelle si gonfia: un'ombra rossa che pulsa dove si aprira'
      const swell = clamp(t / RIP_AT, 0, 1);
      if (!ripped) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.3);
        g.addColorStop(0, `rgba(120,10,25,${(0.35 * swell * (0.8 + 0.2 * Math.sin(t * 18))).toFixed(3)})`);
        g.addColorStop(1, 'rgba(120,10,25,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
      }
      if (t >= RIP_AT && !ripped) {
        ripped = true;
        snd('rip');
        for (const p of pts) {
          const vx = p.x - cx;
          const vy = p.y - cy;
          const d = Math.hypot(vx, vy) || 1;
          const sp = rnd(160, 520);
          p.vx = (vx / d) * sp;
          p.vy = (vy / d) * sp - rnd(0, 120);
        }
      }
      ctx.font = '700 15px "JetBrains Mono", monospace';
      if (glow) { ctx.shadowColor = '#ff2840'; ctx.shadowBlur = 8; }
      let cracked = 0;
      for (const p of pts) {
        if (t < p.at) continue;
        cracked++;
        if (!p.played) { p.played = true; if (Math.random() < 0.12) snd('crack'); }
        if (ripped) {
          p.vy += 900 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.a -= dt * 1.4;
          if (p.a <= 0) continue;
          if (Math.random() < 0.1) p.ch = pick('#@%&*+=:');
        }
        ctx.globalAlpha = clamp(p.a, 0, 1);
        ctx.fillStyle = ripped ? '#b0303f' : '#ff4a5e';
        ctx.fillText(p.ch, p.x - 4, p.y + 5);
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      void cracked;
      if (t < RIP_AT + 1.1 && cv.isConnected && !api.defeat()) requestAnimationFrame(tick);
      else cv.remove();
    };
    requestAnimationFrame(tick);
    return Math.round(RIP_AT * 1000) - 60;
  }

  /* ================= Vittoria: un dettaglio storto nella scena della carta ================= */
  const PEEK = {
    open: [' .-~~~-. ', '(   @   )', " '-...-' "],
    half: ['         ', '(-==@==-)', '         '],
    shut: ['         ', ' ------- ', '         ']
  };
  function cardTwist(v) {
    if (!on() || !v) return;
    const alive = () => v.isConnected && !v.classList.contains('out');
    snd('lullaby');
    const art = v.querySelector('.cs-art');
    const inner = v.querySelector('.cs-in');
    if (!art || !inner) return;
    const kind = window.CINE_TWIST || pick(['occhio', 'occhio', 'nome', 'lacrime']);
    // posto del disegno dentro la scena (senza le trasformazioni dell'animazione di entrata):
    // si misura quando serve, perche' all'inizio il disegno non e' ancora pieno
    const spot = (fx0, fx1, fy0, fy1) => [art.offsetLeft + art.offsetWidth * rnd(fx0, fx1), art.offsetTop + art.offsetHeight * rnd(fy0, fy1)];
    if (kind === 'occhio') {
      // un occhio si apre dentro il disegno, ti guarda, sbatte e si richiude
      const p = document.createElement('pre');
      p.className = 'cine-peek';
      inner.appendChild(p);
      const t0 = now();
      const step = () => {
        if (!alive()) { p.remove(); return; }
        const t = now() - t0;
        let st = 'none';
        if (t > 1.9 && t < 2.05) st = 'half';
        else if (t >= 2.05 && t < 4.1) st = t > 3.1 && t < 3.22 ? 'half' : 'open';
        else if (t >= 4.1 && t < 4.3) st = 'half';
        if (st === 'none') p.textContent = '';
        else {
          const r = p.getBoundingClientRect();
          const [dx] = lookAt(r.left + r.width / 2, r.top + r.height / 2);
          const shift = Math.round(dx * 2.4);
          p.textContent = PEEK[st].map((l, i) => {
            if (i !== 1 || st === 'shut') return l;
            const c = l.indexOf('@');
            const j = clamp(c + shift, 1, l.length - 2);
            const base = st === 'open' ? '(       )' : '(-=====-)';
            return base.slice(0, j) + '@' + base.slice(j + 1);
          }).join('\n');
          if (!p.dataset.p) {
            p.dataset.p = '1';
            const [x, y] = spot(0.2, 0.8, 0.15, 0.65);
            p.style.left = x + 'px';
            p.style.top = y + 'px';
            snd('peep');
          }
        }
        if (t < 4.4) requestAnimationFrame(step);
        else p.remove();
      };
      requestAnimationFrame(step);
    } else if (kind === 'nome') {
      // il nome della carta, per un attimo, dice un'altra cosa
      const nm = v.querySelector('.cs-name');
      if (!nm) return;
      const orig = nm.textContent;
      const msg = pick(['TI VEDO', 'ANCORA', 'GUARDAMI', 'SONO QUI']);
      setTimeout(() => {
        if (!alive()) return;
        nm.textContent = msg;
        nm.classList.add('cine-wrong');
        snd('crack');
        setTimeout(() => { if (nm.isConnected) { nm.textContent = orig; nm.classList.remove('cine-wrong'); } }, 260);
      }, rnd(2300, 3300));
    } else {
      // lacrime nere che colano dal disegno
      for (let k = 0; k < 5; k++) {
        const d = document.createElement('pre');
        d.className = 'cine-drip';
        inner.appendChild(d);
        const t0 = now() + 1.4 + k * 0.35;
        const len = Math.floor(rnd(4, 9));
        const step = () => {
          if (!alive()) { d.remove(); return; }
          const t = now() - t0;
          if (t > 0) {
            if (!d.style.left) { const [x, y] = spot(0.3, 0.7, 0.45, 0.8); d.style.left = x + 'px'; d.style.top = y + 'px'; }
            const n = clamp(Math.floor(t * 4), 0, len);
            d.textContent = '|\n'.repeat(n) + (n ? 'o' : '.');
          }
          if (t < 4) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    }
  }

  /* ================= Titolo: un volto per un solo fotogramma ================= */
  const FACE = [
    '        .:-=+**++=-:.        ',
    '     .-+#%@@%%%%@@%#+-.     ',
    '   .=#@%*=:.    .:=*%@#=.   ',
    '  -#@*:              :*@#-  ',
    ' :%@-   .-==-.  .-==-.  -@%: ',
    ' *@*   ( (@@) )( (@@) )  *@* ',
    ' #@=    \'-==-\'  \'-==-\'   =@# ',
    ' *@*         .::.        *@* ',
    ' :%@-        (  )       -@%: ',
    '  =@%:    ..______..   :%@=  ',
    '   =%@+.  \\/\\/\\/\\/\\/  .+@%=   ',
    '    :+%@#+-:......:-+#@%+:    ',
    '       .-=*#%%%%%%#*=-.       '
  ].join('\n');
  const face = { next: 0, node: null };
  function titleTick() {
    const t = now();
    const show = on() && !calm() && document.body.classList.contains('title-screen');
    if (!show) { face.next = 0; return; }
    if (!face.next) { face.next = t + rnd(4, 9); return; }
    if (t < face.next) return;
    face.next = t + rnd(8, 16);
    if (!face.node) {
      face.node = document.createElement('pre');
      face.node.className = 'cine-face';
      face.node.setAttribute('aria-hidden', 'true');
      face.node.textContent = FACE;
      document.body.appendChild(face.node);
    }
    const n = face.node;
    n.style.left = rnd(8, 62) + 'vw';
    n.style.top = rnd(6, 52) + 'vh';
    n.style.fontSize = rnd(10, 22).toFixed(1) + 'px';
    n.classList.add('on');
    // un fotogramma (due, sugli schermi a 120 Hz): poi via
    requestAnimationFrame(() => requestAnimationFrame(() => n.classList.remove('on')));
  }

  function loop() {
    try { if (api) { lowTick(); titleTick(); } } catch (e) { /* una cinematica non deve mai fermare il gioco */ }
    requestAnimationFrame(loop);
  }

  window.Cine = {
    init(a) { api = a; requestAnimationFrame(loop); return this; },
    sessionStart,
    rage,
    cardTwist,
    stopLow: lowStop
  };
})();
