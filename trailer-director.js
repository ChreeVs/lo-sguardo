/* ==========================================================================
   LO SGUARDO — Regista del trailer
   Si attiva solo con sguardo.html?trailer : il gioco vero si gioca da solo
   seguendo il copione, con scritte, effetti e una musica tutta sua.
   Si puo' registrare la scheda (con l'audio) e scaricare il video.
   ========================================================================== */
(function () {
  'use strict';
  if (!/[?&]trailer\b/.test(location.search)) return;
  const S = window.Sguardo;
  if (!S || !S.dir) return;
  const D = S.dir;
  const R = S.R;
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ------------------------------------------------------------------ testi */
  const TXT = {
    it: {
      t1: 'Hai mai fissato qualcuno...', t2: '...che ti fissava piu\' forte?',
      c1: 'Lui e\' l\'Occhio.', c2: 'Ha un\'ottima opinione di se\'.', s1: 'Tutto qui? Pensavo peggio.',
      g1: 'Metti le carte in fila: stesso colore, catena piu\' lunga.', g2: 'Poi chiudi lo sguardo.',
      g3: 'Ogni colpo lo cambia.', g4: 'Tra una seduta e l\'altra, passa dall\'Ottico.',
      g5: 'Occhi speciali. Regole nuove.', g6: 'Al primo battito? Sguardo fatale.',
      m1: 'SI ARRABBIA.', m2: 'PIANGE.', m3: 'SI ANNOIA.', m4: 'CAMBIA PELLE.', m5: 'E RIDE DI TE.',
      stats: ['Occhi da sfidare.', 'Sguardi sempre piu\' duri.', 'Frasi da scoprire.', 'Zero pieta\'.'],
      c6: 'Fallo crollare.',
      sub: 'Un deckbuilder in ASCII con un occhio che ti giudica.', soon: 'PROSSIMAMENTE', end: '...lui ti aspetta.',
      menu: 'Il trailer si gioca da solo nel gioco vero (circa un minuto, con musica).',
      tip: 'Per un video pulito: metti il browser a schermo intero (F11) prima di partire. Per registrare, scegli "questa scheda" e attiva "condividi audio della scheda".',
      play: '[ guarda ]', rec: '[ registra il video ]', lang: '[ english ]', again: '[ rivedi ]', saved: 'Video salvato: lo-sguardo-trailer.webm',
      norec: 'Questo browser non permette di registrare la scheda: usa Chrome o Edge, oppure un programma come OBS.'
    },
    en: {
      t1: 'Have you ever stared at someone...', t2: '...who stared back harder?',
      c1: 'This is the Eye.', c2: 'It thinks very highly of itself.', s1: 'That is it? I expected worse.',
      g1: 'Line up your cards: same colour, longer chain.', g2: 'Then close the gaze.',
      g3: 'Every strike changes it.', g4: 'Between sessions, visit the Optician.',
      g5: 'Special eyes. New rules.', g6: 'On the first blink? Fatal gaze.',
      m1: 'IT GETS ANGRY.', m2: 'IT CRIES.', m3: 'IT GETS BORED.', m4: 'IT CHANGES SKIN.', m5: 'AND LAUGHS AT YOU.',
      stats: ['Eyes to challenge.', 'Gazes that only get harder.', 'Phrases to discover.', 'Zero mercy.'],
      c6: 'Make it collapse.',
      sub: 'An ASCII deckbuilder with an eye that judges you.', soon: 'COMING SOON', end: '...it is waiting for you.',
      menu: 'The trailer plays itself inside the real game (about one minute, with music).',
      tip: 'For a clean video: make the browser full screen (F11) before starting. To record, pick "this tab" and turn on "share tab audio".',
      play: '[ watch ]', rec: '[ record the video ]', lang: '[ italiano ]', again: '[ watch again ]', saved: 'Video saved: lo-sguardo-trailer.webm',
      norec: 'This browser cannot record the tab: use Chrome or Edge, or a program like OBS.'
    }
  };
  let LANG = D.LANG === 'en' ? 'en' : 'it';
  const T = (k) => TXT[LANG][k];
  const LOGO = String.raw`
 _      ___     ____   ____ _   _    _    ____  ____   ___
| |    / _ \   / ___| / ___| | | |  / \  |  _ \|  _ \ / _ \
| |   | | | |  \___ \| |  _| | | | / _ \ | |_) | | | | | | |
| |___| |_| |   ___) | |_| | |_| |/ ___ \|  _ <| |_| | |_| |
|_____|\___/   |____/ \____|\___//_/   \_\_| \_\____/ \___/`.replace(/^\n/, '');

  /* ------------------------------------------------------------------ MUSICA del trailer
     Brano originale sintetizzato: La minore, 112 bpm. Le sezioni cambiano col copione,
     i colpi (impatti, risalite, fruscii) cadono esattamente sui tagli. */
  const M = (() => {
    let ac = null;
    let out = null;
    let timer = null;
    let next = 0;
    let step = 0;
    let section = 'off';
    const BPM = 112;
    const S16 = 60 / BPM / 4;
    const f = (m) => 440 * Math.pow(2, (m - 69) / 12);
    // giro di accordi: La-, Fa, Re-, Mi
    const CHORDS = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]];
    function init() {
      if (ac) return;
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      comp.connect(ac.destination);
      out = ac.createGain();
      out.gain.value = 0.75;
      out.connect(comp);
      // eco in battuta (tre sedicesimi)
      const dl = ac.createDelay(1);
      dl.delayTime.value = S16 * 3;
      const fb = ac.createGain();
      fb.gain.value = 0.3;
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const wet = ac.createGain();
      wet.gain.value = 0.22;
      out.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(comp);
    }
    function env(g, t, a, peak, d) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    }
    function osc(type, freq, t, dur, peak, o = {}) {
      const s = ac.createOscillator();
      const g = ac.createGain();
      s.type = type;
      s.frequency.setValueAtTime(freq, t);
      if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
      if (o.detune) s.detune.value = o.detune;
      let node = s;
      if (o.lp) {
        const fl = ac.createBiquadFilter();
        fl.type = 'lowpass';
        fl.frequency.setValueAtTime(o.lp, t);
        if (o.lpTo) fl.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur);
        fl.Q.value = o.q || 1;
        s.connect(fl);
        node = fl;
      }
      node.connect(g);
      g.connect(out);
      env(g, t, o.a || 0.004, peak, dur);
      s.start(t);
      s.stop(t + (o.a || 0) + dur + 0.1);
    }
    function noise(t, dur, peak, o = {}) {
      const len = Math.max(0.05, dur + (o.a || 0));
      const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ac.createBufferSource();
      s.buffer = buf;
      const fl = ac.createBiquadFilter();
      fl.type = o.type || 'highpass';
      fl.frequency.setValueAtTime(o.freq || 7000, t);
      if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + len);
      fl.Q.value = o.q || 0.7;
      const g = ac.createGain();
      s.connect(fl); fl.connect(g); g.connect(out);
      env(g, t, o.a || 0.002, peak, dur);
      s.start(t);
      s.stop(t + len + 0.1);
    }
    const kick = (t, p = 0.9) => osc('sine', 150, t, 0.32, p, { to: 42, glide: 0.12 });
    const snare = (t) => { noise(t, 0.16, 0.32, { type: 'bandpass', freq: 1900, q: 0.8 }); osc('triangle', 190, t, 0.09, 0.18, { to: 120 }); };
    const hat = (t, p = 0.08, open) => noise(t, open ? 0.16 : 0.04, p, { freq: 8000 });
    const bass = (t, m, d) => osc('sawtooth', f(m), t, d, 0.24, { lp: 380, lpTo: 140, q: 6 });
    const arp = (t, m, p = 0.06) => osc('square', f(m), t, S16 * 1.6, p, { lp: 2600, q: 2 });
    const pad = (t, chord, d, p = 0.05) => chord.forEach((m, i) => {
      osc('sawtooth', f(m - 12), t, d, p, { a: 0.35, lp: 900, detune: (i - 1) * 9 });
      osc('sawtooth', f(m - 12), t, d, p * 0.7, { a: 0.35, lp: 900, detune: -(i - 1) * 9 + 5 });
    });
    function play(s, t) {
      const pos = s % 16;
      const bar = Math.floor(s / 16) % 4;
      const ch = CHORDS[bar];
      const root = ch[0] - 24;
      const sec = section;
      if (sec === 'off') return;
      if (pos === 0 && sec !== 'drop') pad(t, ch, S16 * 15, sec === 'outro' ? 0.035 : 0.045);
      if (sec === 'intro') {
        if (pos === 0 || pos === 3) kick(t, pos === 0 ? 0.5 : 0.3); // battito del cuore
        if (pos === 8) osc('sine', f(root), t, S16 * 6, 0.18);
      } else if (sec === 'build') {
        if (pos % 4 === 0) kick(t, 0.55);
        if (pos % 2 === 0) hat(t, 0.05);
        if (pos % 2 === 0) arp(t, ch[(pos / 2) % 3] + 12, 0.035);
        if (pos % 4 === 2) bass(t, root, S16 * 1.5);
      } else if (sec === 'main' || sec === 'drop') {
        const loud = sec === 'drop' ? 1.15 : 1;
        if (pos % 4 === 0) kick(t, 0.9 * loud);
        if (pos === 4 || pos === 12) snare(t);
        if (pos % 4 === 2) hat(t, 0.1 * loud, true); else if (pos % 2 === 1) hat(t, 0.05);
        if (pos % 2 === 0) bass(t, root + (pos === 14 ? 12 : 0), S16 * 1.7);
        arp(t, ch[pos % 3] + 12 + (pos >= 8 && sec === 'drop' ? 12 : 0), 0.045 * loud);
        if (sec === 'drop' && pos === 0) pad(t, ch, S16 * 15, 0.05);
      } else if (sec === 'tension') {
        if (pos === 0 || pos === 3 || pos === 8 || pos === 11) kick(t, pos % 8 === 0 ? 0.7 : 0.45);
        if (pos % 2 === 0) arp(t, ch[0] + 24, 0.02);
      } else if (sec === 'outro') {
        if (pos === 0) osc('sine', f(root), t, S16 * 12, 0.14);
      }
    }
    function tick() {
      while (next < ac.currentTime + 0.12) { play(step, next); next += S16; step++; }
    }
    return {
      start() {
        init();
        if (ac.state === 'suspended') ac.resume();
        out.gain.cancelScheduledValues(ac.currentTime);
        out.gain.value = 0.75;
        next = ac.currentTime + 0.05;
        step = 0;
        section = 'off';
        clearInterval(timer);
        timer = setInterval(tick, 25);
      },
      // cambia sezione: entra sul prossimo battito
      to(sec) {
        section = sec;
        if (ac) { const s4 = Math.ceil(step / 4) * 4; next += (s4 - step) * S16; step = s4; }
      },
      stop() { clearInterval(timer); section = 'off'; },
      impact() {
        if (!ac) return;
        const t = ac.currentTime + 0.01;
        osc('sine', 120, t, 1.3, 1, { to: 30, glide: 0.5 });
        noise(t, 0.9, 0.5, { type: 'lowpass', freq: 9000, to: 150 });
        osc('sawtooth', 55, t, 1.1, 0.16, { lp: 400, lpTo: 60 });
        noise(t, 1.4, 0.16, { freq: 6000 });
      },
      whoosh() { if (ac) noise(ac.currentTime, 0.35, 0.2, { type: 'bandpass', freq: 500, to: 7000, a: 0.12, q: 1.5 }); },
      riser(sec) {
        if (!ac) return;
        const t = ac.currentTime;
        noise(t, 0.05, 0.3, { type: 'bandpass', freq: 300, to: 9000, a: sec, q: 2 });
        osc('sawtooth', 110, t, 0.05, 0.08, { a: sec, to: 880, glide: sec, lp: 3000 });
      },
      stab() { if (ac) { const t = ac.currentTime; CHORDS[0].forEach((m) => osc('sawtooth', f(m), t, 0.5, 0.09, { lp: 3000, lpTo: 300 })); kick(t, 1); } },
      fadeOut(sec) { if (out) out.gain.setTargetAtTime(0.0001, ac.currentTime, sec / 3); }
    };
  })();

  /* ------------------------------------------------------------------ livello delle scritte ed effetti */
  const layer = document.createElement('div');
  layer.id = 'dir-layer';
  layer.innerHTML = `<div id="dir-black"></div><div id="dir-flash"></div><div id="dir-center"></div>
    <div class="dir-cap" id="dir-top"></div><div class="dir-cap" id="dir-bottom"></div><div class="dir-bubble" id="dir-bubble"></div>`;
  document.body.appendChild(layer);
  function black(mode, instant) {
    const b = $('dir-black');
    b.style.transition = instant ? 'none' : '';
    b.classList.toggle('on', mode === true);
    b.classList.toggle('half', mode === 'half');
    if (instant) void b.offsetWidth;
  }
  const center = (html) => { $('dir-center').innerHTML = html || ''; };
  function cap(where, text, cls) {
    const n = $(where === 'top' ? 'dir-top' : 'dir-bottom');
    if (!text) { n.classList.remove('on'); return; }
    n.className = 'dir-cap' + (cls ? ' ' + cls : '');
    n.textContent = text;
    void n.offsetWidth;
    n.classList.add('on');
  }
  function bubble(text) { const n = $('dir-bubble'); n.textContent = text || ''; n.classList.toggle('on', !!text); }
  // effetti: lampo, scossone, zoom della "telecamera" sull'occhio, glitch
  function flash(strength = 1) {
    $('dir-flash').animate([{ opacity: 0.85 * strength }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
  }
  function shake(power = 1, ms = 420) {
    const k = [];
    for (let i = 0; i < 8; i++) k.push({ transform: `translate(${(Math.random() - 0.5) * 22 * power}px, ${(Math.random() - 0.5) * 14 * power}px)` });
    k.push({ transform: 'none' });
    document.querySelector('.s-main').animate(k, { duration: ms, easing: 'linear' });
    $('eye-wrap').parentElement.animate(k, { duration: ms, easing: 'linear' });
  }
  function zoom(z, ms = 350) {
    const w = $('eye-wrap');
    w.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.8,.2,1)` : 'none';
    w.style.transform = z === 1 ? '' : `scale(${z})`;
  }
  async function punch(z = 1.4, hold = 120) { zoom(z, 90); await sleep(hold); zoom(1, 650); }
  function glitch() {
    document.body.classList.remove('glitch');
    void document.body.offsetWidth;
    document.body.style.setProperty('--gl', '1');
    document.body.classList.add('glitch');
    setTimeout(() => document.body.classList.remove('glitch'), 520);
  }
  function hit(strength = 1) { M.impact(); flash(strength); shake(strength); glitch(); punch(1 + 0.35 * strength); }
  // scrive una frase lettera per lettera al centro dello schermo
  async function typeCenter(text, cls, perChar = 42) {
    center(`<div class="dir-big ${cls || ''}"></div>`);
    const n = $('dir-center').firstChild;
    for (let i = 1; i <= text.length; i++) { n.textContent = text.slice(0, i); await sleep(perChar); }
  }
  // parola che "sbatte" sullo schermo
  function slam(text, cls) {
    $('dir-center').insertAdjacentHTML('beforeend', `<div class="dir-slam ${cls || ''}">${text}</div>`);
  }

  /* ------------------------------------------------------------------ aiuti per giocare */
  let uidN = 90000;
  const card = (color, value, fx) => ({ uid: uidN++, color, value, kind: 'normal', fx: fx || null, color2: null });
  async function playUid(uid, wait = 850) {
    const G = S.G;
    const i = G.hand.findIndex((c) => c.uid === uid);
    if (i >= 0) D.play(i);
    await sleep(wait);
  }
  async function idle(max = 6000) { const t0 = performance.now(); while (D.busy && performance.now() - t0 < max) await sleep(60); }
  function clickAct(act) { const b = document.querySelector(`[data-act="${act}"]`); if (b) b.click(); return !!b; }

  /* ------------------------------------------------------------------ il copione */
  async function run() {
    D.setLang(LANG);
    M.start();
    D.toggleCinema(true);
    D.setLook({ iris: 'cyan', morph: 'human' });
    D.setPose('crollo');
    black(true, true);
    await sleep(500);

    // GANCIO: l'occhio si spalanca di colpo e ti fissa
    D.setGaze([0, 0]);
    D.setPose('fissa');
    zoom(1.55, 0);
    black(false, true);
    M.impact();
    flash(1);
    shake(1);
    glitch();
    await sleep(1500);
    black(true, true);
    zoom(1, 0);
    M.to('intro');
    await sleep(500);
    await typeCenter(T('t1'));
    await sleep(1100);
    await typeCenter(T('t2'), 'ciano');
    await sleep(1000);
    M.riser(1.2);
    await sleep(1200);
    center('');

    // l'occhio si apre
    D.setPose('neutro');
    D.setGaze((t) => [0.45 * Math.sin(t * 1.1), 0.12 * Math.sin(t * 0.7)]);
    black(false);
    M.to('build');
    M.stab();
    await sleep(1000);
    cap('bottom', T('c1'));
    await sleep(2200);
    D.setPose('ride');
    D.setGaze([0, 0]);
    punch(1.15, 200);
    bubble(T('s1'));
    cap('bottom', T('c2'));
    await sleep(3000);
    bubble('');
    cap('bottom', '');

    // GIOCO 1: catena e colpo forte
    M.whoosh();
    D.setPose(null);
    D.setLook(null);
    D.setGaze(null);
    D.toggleCinema(false);
    D.startGame(false);
    let G = S.G;
    R.startSeduta(G, 4);
    G.lacrime = 12;
    const h1 = [card('c', 2), card('c', 3), card('a', 4), card('c', 4), card('c', 5)];
    G.hand = h1.slice();
    G.gaze = 'c';
    G.intent = { id: 'lacrime' };
    G.target = 220;
    D.applyLook();
    D.onSedutaStart();
    D.update();
    M.to('main');
    await sleep(2600);
    cap('top', T('g1'));
    await sleep(400);
    for (const k of [0, 1, 3, 4]) await playUid(h1[k].uid, 850);
    cap('top', T('g2'));
    M.to('tension');
    M.riser(1.1);
    await sleep(1150);
    cap('top', '');
    D.closeBeat();
    await sleep(560);
    hit(1);
    M.to('drop');
    await sleep(900);
    cap('bottom', T('g3'), 'slamcap');
    await idle();
    await sleep(1200);
    cap('bottom', '');

    // secondo battito: il colpo che lo fa crollare, poi l'Ottico
    G = S.G;
    if (G.mode === 'play') {
      const h2 = [card('v', 3), card('v', 4), card('v', 5), card('a', 2), card('c', 1)];
      G.hand = h2.slice();
      G.gaze = 'v';
      G.intent = { id: 'calma' };
      G.score = Math.max(G.score, G.target - 15);
      D.update();
      await sleep(400);
      for (const k of [0, 1, 2]) await playUid(h2[k].uid, 550);
      D.closeBeat();
      await sleep(600);
      hit(0.7);
      await idle(8000);
      await sleep(500);
    }
    if (S.G.mode === 'won') { M.whoosh(); clickAct('continue'); await sleep(800); }
    G = S.G;
    M.to('main');
    if (G.mode === 'shop') {
      G.lacrime = 30;
      if (!G.shop.some((it) => it.type === 'lens')) G.shop.push({ type: 'lens', lens: 'prisma', price: 6 }, { type: 'lens', lens: 'monocolo', price: 6 });
      D.update();
      cap('top', T('g4'));
      await sleep(1600);
      const li = G.shop.findIndex((it) => it.type === 'lens');
      const b = document.querySelector(`[data-buy="${li}"]`);
      if (b) b.click();
      await sleep(1700);
      cap('top', '');
    }

    // GIOCO 2: un occhio speciale, sguardo fatale al primo battito
    M.whoosh();
    M.to('tension');
    D.nextPhase(() => {
      R.startSeduta(G, 8);
      G.boss = 'rettile';
      G.bossColor = null;
      R.rollGaze(G);
    });
    G = S.G;
    await sleep(600);
    cap('top', T('g5'));
    await sleep(2200);
    const gz = G.gaze || 'a';
    const other = ['c', 'a', 'v'].find((c) => c !== gz);
    const h3 = [card(gz, 3, 'slancio'), card(gz, 4), card(gz, 5), card(gz, 6), card(other, 2)];
    G.hand = h3.slice();
    G.intent = { id: 'lacrime' };
    G.target = 170;
    D.update();
    await sleep(500);
    cap('top', '');
    for (const k of [0, 1, 2, 3]) await playUid(h3[k].uid, 750);
    M.riser(0.9);
    await sleep(900);
    D.closeBeat();
    await sleep(500);
    hit(1.3);
    M.to('drop');
    await sleep(700);
    cap('bottom', T('g6'), 'slamcap');
    await sleep(3200);
    cap('bottom', '');

    // MONTAGGIO: solo l'occhio, un taglio a battuta
    D.endFatal();
    D.toggleCinema(true);
    const MONT = [['furia', 'm1', 'cyan', 'human', [0, 0]], ['piange', 'm2', 'violet', 'human', [-0.35, 0.45]], ['sbadiglio', 'm3', 'hazel', 'human', [0.5, -0.2]],
      ['fissa', 'm4', 'hazel', 'reptile', [0, 0]], ['ride', 'm5', 'emerald', 'bionic', [0, 0]]];
    for (const [pose, key, iris, morph, gaze] of MONT) {
      D.setGaze(gaze);
      D.setLook({ iris, morph });
      D.setPose(pose);
      if (pose === 'piange' && D.eye) { D.eye.triggerTear(); D.eye.triggerTear(); }
      M.stab();
      flash(0.45);
      punch(1.25, 140);
      center('');
      slam(T(key), 'rosso');
      await sleep(1070);
    }
    center('');

    // le promesse, senza numeri
    D.setLook({ iris: 'cyan', morph: 'human' });
    D.setPose('fissa');
    D.setGaze([0, 0]);
    black('half');
    M.to('build');
    const list = T('stats');
    for (let i = 0; i < list.length; i++) {
      slam(list[i], i === list.length - 1 ? 'rosso small' : 'small');
      if (i === list.length - 1) { M.impact(); shake(0.6); } else M.stab();
      await sleep(820);
    }
    await sleep(900);
    center('');
    black(false);

    // il crollo
    M.to('outro');
    D.setPose('crollo');
    zoom(1.2, 3000);
    if (D.eye) { D.eye.triggerTear(); D.eye.triggerTear(); }
    await sleep(700);
    cap('bottom', T('c6'), 'slamcap');
    await sleep(2500);
    cap('bottom', '');
    zoom(1, 0);

    // finale
    black(true);
    await sleep(800);
    center(`<pre class="dir-logo"></pre>`);
    $('dir-center').firstChild.textContent = LOGO;
    M.stab();
    await sleep(900);
    $('dir-center').insertAdjacentHTML('beforeend', `<div class="dir-sub">${T('sub')}</div>`);
    await sleep(1200);
    $('dir-center').insertAdjacentHTML('beforeend', `<div class="dir-soon">${T('soon')}</div>`);
    await sleep(1300);
    $('dir-center').insertAdjacentHTML('beforeend', `<div class="dir-end">${T('end')}</div>`);
    await sleep(2200);
    // ULTIMO GANCIO: l'occhio si riapre di scatto e ti fissa
    center('');
    D.setGaze([0, 0]);
    M.stop();
    await sleep(700);
    D.setPose('fissa');
    D.setLook({ iris: 'cyan', morph: 'human' });
    zoom(1.7, 0);
    black(false, true);
    M.impact();
    flash(1);
    shake(1);
    glitch();
    await sleep(1300);
    black(true, true);
    zoom(1, 0);
    M.fadeOut(1.2);
    await sleep(1400);
  }

  /* ------------------------------------------------------------------ TRAILER VERTICALE (TikTok), in inglese
     Si usa da tiktok.html: il gioco gira in un riquadro 9:16. Corto e veloce, finisce con COMING SOON. */
  async function runTikTok() {
    LANG = 'en';
    D.setLang('en');
    M.start();
    D.toggleCinema(true);
    D.setLook({ iris: 'cyan', morph: 'human' });
    D.setPose('crollo');
    black(true, true);
    await sleep(400);

    // GANCIO: l'occhio si spalanca di colpo
    D.setGaze([0, 0]);
    D.setPose('fissa');
    zoom(1.9, 0);
    black(false, true);
    M.impact();
    flash(1);
    shake(1);
    glitch();
    cap('top', 'IT\'S WATCHING YOU.', 'slamcap');
    M.to('build');
    await sleep(1800);
    zoom(1.3, 600);
    cap('top', '');
    D.setPose('ride');
    bubble('That is it? I expected worse.');
    await sleep(300);
    cap('top', 'It thinks it can\'t lose.');
    await sleep(2000);
    bubble('');
    cap('top', '');

    // GIOCO: catena, colpo
    M.whoosh();
    D.setPose(null);
    D.setLook(null);
    D.setGaze(null);
    zoom(1.4, 0); // in verticale l'occhio si vede piu' grande anche durante il gioco
    D.toggleCinema(false);
    D.startGame(false);
    let G = S.G;
    R.startSeduta(G, 4);
    const h1 = [card('c', 2), card('c', 3), card('c', 4), card('c', 5), card('a', 3)];
    G.hand = h1.slice();
    G.gaze = 'c';
    G.intent = { id: 'lacrime' };
    G.lacrime = 14;
    G.target = 260;
    D.applyLook();
    D.update();
    M.to('main');
    cap('top', 'Chain the colours.');
    await sleep(450);
    for (const k of [0, 1, 2, 3]) await playUid(h1[k].uid, 430);
    cap('top', 'Close the gaze.');
    M.to('tension');
    M.riser(0.8);
    await sleep(850);
    cap('top', '');
    D.closeBeat();
    await sleep(560);
    hit(1.1);
    M.to('drop');
    cap('top', 'Break it.', 'slamcap');
    await idle();
    await sleep(500);
    cap('top', '');

    // PAURA, poi il colpo che lo fa crollare
    G = S.G;
    if (G.mode === 'play') {
      const h2 = [card('v', 3), card('v', 4), card('v', 5), card('v', 6), card('c', 1)];
      G.hand = h2.slice();
      G.gaze = 'v';
      G.intent = { id: 'calma' };
      G.score = Math.max(G.score, G.target - 60);
      D.update();
      await sleep(300);
      for (const k of [0, 1, 2]) await playUid(h2[k].uid, 380);
      D.setPose('paura');
      $('eye-out').classList.add('fear');
      bubble('No... not that card.');
      cap('top', 'Now it\'s afraid.');
      M.to('tension');
      await sleep(1700);
      bubble('');
      cap('top', '');
      $('eye-out').classList.remove('fear');
      D.setPose(null);
      await playUid(h2[3].uid, 300);
      D.closeBeat();
      await sleep(600);
      hit(1.3);
      M.to('drop');
      await sleep(1500);
    }

    // MONTAGGIO veloce
    D.endFatal();
    D.toggleCinema(true);
    zoom(1.25, 0);
    const MONT = [['furia', 'IT RAGES.', 'cyan', 'human', [0, 0]], ['piange', 'IT CRIES.', 'violet', 'human', [-0.3, 0.4]],
      ['sbadiglio', 'IT GETS BORED.', 'hazel', 'human', [0.45, -0.2]], ['fissa', 'IT CHANGES SKIN.', 'hazel', 'reptile', [0, 0]],
      ['ride', 'IT LAUGHS AT YOU.', 'emerald', 'bionic', [0, 0]]];
    for (const [pose, text, iris, morph, gaze] of MONT) {
      D.setGaze(gaze);
      D.setLook({ iris, morph });
      D.setPose(pose);
      if (pose === 'piange' && D.eye) { D.eye.triggerTear(); D.eye.triggerTear(); }
      M.stab();
      flash(0.45);
      punch(1.45, 120);
      center('');
      slam(text, 'rosso');
      await sleep(780);
    }
    center('');
    D.setLook({ iris: 'cyan', morph: 'human' });
    D.setPose('fissa');
    D.setGaze([0, 0]);
    black('half');
    slam('ZERO MERCY.', 'rosso');
    M.impact();
    shake(0.8);
    await sleep(1400);
    center('');
    zoom(1, 0);

    // FINALE
    black(true);
    M.to('outro');
    await sleep(500);
    center('<pre class="dir-logo"></pre>');
    $('dir-center').firstChild.textContent = LOGO;
    M.stab();
    await sleep(700);
    $('dir-center').insertAdjacentHTML('beforeend', '<div class="dir-sub">An ASCII deckbuilder with an eye that judges you.</div>');
    await sleep(900);
    $('dir-center').insertAdjacentHTML('beforeend', '<div class="dir-soon">COMING SOON</div>');
    await sleep(1800);
    center('');
    M.stop();
    await sleep(500);
    D.setPose('fissa');
    zoom(2, 0);
    black(false, true);
    M.impact();
    flash(1);
    shake(1);
    glitch();
    await sleep(1200);
    black(true, true);
    zoom(1, 0);
    M.fadeOut(1);
    await sleep(1000);
  }

  /* ------------------------------------------------------------------ menu, registrazione */
  const menu = document.createElement('div');
  menu.id = 'dir-menu';
  document.body.appendChild(menu);
  const recTag = document.createElement('div');
  recTag.id = 'dir-rec';
  recTag.textContent = '● REC';
  document.body.appendChild(recTag);
  function showMenu(note) {
    document.body.classList.add('dir-menu');
    menu.style.display = 'flex';
    menu.innerHTML = `<h1>LO SGUARDO</h1><p>${T('menu')}</p><p>${T('tip')}</p>
      <div class="row"><button type="button" id="dir-play">${note ? T('again') : T('play')}</button><button type="button" id="dir-rec-btn">${T('rec')}</button></div>
      ${note ? `<p>${note}</p>` : ''}<div class="row"><button type="button" id="dir-lang">${T('lang')}</button></div>`;
    $('dir-play').onclick = () => go(false);
    $('dir-rec-btn').onclick = () => go(true);
    $('dir-lang').onclick = () => { LANG = LANG === 'it' ? 'en' : 'it'; D.setLang(LANG); showMenu(note); };
  }
  let busyRun = false;
  async function go(record) {
    if (busyRun) return;
    let recorder = null;
    let stream = null;
    const chunks = [];
    if (record) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || !window.MediaRecorder) { showMenu(T('norec')); return; }
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 30 }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include'
        });
      } catch (e) { return; }
      const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mime = types.find((m) => MediaRecorder.isTypeSupported(m));
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 12000000 } : undefined);
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    }
    busyRun = true;
    menu.style.display = 'none';
    document.body.classList.remove('dir-menu');
    await sleep(400);
    if (recorder) { recorder.start(250); recTag.style.display = 'block'; }
    try { await run(); } catch (e) { console.error(e); }
    recTag.style.display = 'none';
    if (recorder && recorder.state !== 'inactive') {
      // aspetta che il video sia pronto e scaricato prima di ricaricare la pagina
      await new Promise((res) => {
        recorder.onstop = () => {
          stream.getTracks().forEach((tr) => tr.stop());
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
          a.download = 'lo-sguardo-trailer.webm';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(res, 800);
        };
        recorder.stop();
      });
    }
    busyRun = false;
    // si ricomincia da capo: la partita del trailer non resta
    location.replace(location.pathname + '?trailer&lang=' + LANG + (record ? '&done=1' : ''));
  }
  /* ------------------------------------------------------------------ SCATTI per copertina, logo e screenshot
     sguardo.html?trailer&shot=NOME&lang=en : prepara la scena e la tiene ferma, pronta da fotografare */
  const SHOT_TXT = {
    it: { tag: 'Un deckbuilder in ASCII con un occhio che ti giudica.', chain: 'Ancora una carta... e lo vedo tremare.' },
    en: { tag: 'An ASCII deckbuilder with an eye that judges you.', chain: 'One more card... and I see it tremble.' }
  };
  async function setupPlay(seduta, hand, opts = {}) {
    D.toggleCinema(false);
    D.startGame(false);
    const G = S.G;
    R.startSeduta(G, seduta);
    if (opts.boss) { G.boss = opts.boss; G.bossColor = null; }
    G.hand = hand.slice();
    G.gaze = opts.gaze || 'c';
    G.intent = { id: opts.intent || 'lacrime' };
    G.lacrime = opts.lacrime || 14;
    G.target = opts.target || 400;
    if (opts.score) G.score = opts.score;
    if (opts.lenses) G.lenses = opts.lenses.slice();
    D.applyLook();
    D.update();
    return G;
  }
  async function placeAll(hand, ks, gap = 160) { for (const k of ks) await playUid(hand[k].uid, gap); }
  function logoBlock(cls) {
    center(`<div class="${cls}"><pre class="dir-logo"></pre><div class="dir-sub">${SHOT_TXT[LANG].tag}</div></div>`);
    $('dir-center').querySelector('.dir-logo').textContent = LOGO;
  }
  const SHOTS = {
    // copertina: l'occhio che ti fissa, logo sotto
    async cover() {
      D.toggleCinema(true);
      D.setLook({ iris: 'cyan', morph: 'human' });
      D.setPose('fissa');
      D.setGaze([0, 0]);
      document.body.classList.add('shot-cover');
      await sleep(1500);
      logoBlock('shot-logo');
    },
    // icona quadrata: solo l'occhio, da vicino
    async icon() {
      D.toggleCinema(true);
      D.setLook({ iris: 'cyan', morph: 'human' });
      D.setPose('fissa');
      D.setGaze([0, 0]);
      document.body.classList.add('shot-icon');
      zoom(1.5, 0);
    },
    // miniatura YouTube: occhio furioso in primo piano, scritta enorme, logo
    async thumb() {
      D.toggleCinema(true);
      D.setLook({ iris: 'cyan', morph: 'human' });
      D.setPose('paura');
      D.setGaze([0, 0]);
      document.body.classList.add('shot-thumb');
      zoom(1.35, 0);
      await sleep(1200);
      center(`<div class="thumb-top">${LANG === 'en' ? 'IT\'S WATCHING YOU' : 'TI STA GUARDANDO'}</div>
        <div class="thumb-logo"><pre class="dir-logo"></pre></div>`);
      $('dir-center').querySelector('.dir-logo').textContent = LOGO;
    },
    // striscia larga (banner della pagina itch)
    async banner() { await SHOTS.cover(); document.body.classList.add('shot-banner'); },
    // solo il logo, sfondo trasparente
    async logo() {
      document.body.classList.add('shot-logo-only');
      center(`<pre class="dir-logo"></pre>`);
      $('dir-center').firstChild.textContent = LOGO;
    },
    // catena lunga in fila, l'occhio nervoso
    async chain() {
      const h = [card('c', 2), card('c', 3), card('c', 4), card('c', 5, 'slancio'), card('a', 4), card('v', 6)];
      await setupPlay(4, h, { target: 420, intent: 'sfida' });
      await placeAll(h, [0, 1, 2, 3]);
      await sleep(700);
      D.sayText(SHOT_TXT[LANG].chain);
    },
    // paura: la fila basta a farlo crollare, l'occhio trema
    async fear() {
      const h = [card('v', 3), card('v', 4, 'eco'), card('v', 5), card('v', 6), card('c', 2)];
      await setupPlay(5, h, { target: 150, gaze: 'v', lenses: ['lenteV', 'prisma'] });
      await placeAll(h, [0, 1, 2, 3]);
      D.setPose('paura');
      $('eye-out').classList.add('fear');
      D.sayText(LANG === 'en' ? 'No... not that card.' : 'No... non quella carta.');
      await sleep(1200);
    },
    // il colpo: DEVASTANTE, numero grande, occhio furioso
    async hit() {
      const h = [card('c', 3), card('c', 4), card('c', 5), card('c', 6), card('a', 2)];
      await setupPlay(4, h, { target: 300 });
      await placeAll(h, [0, 1, 2, 3]);
      await sleep(300);
      D.closeBeat();
    },
    // l'Ottico
    async shop() {
      const h = [card('c', 3), card('a', 4), card('v', 5), card('c', 2), card('a', 3)];
      const G = await setupPlay(4, h, { lacrime: 26, lenses: ['spessa'] });
      D.nextPhase(() => { G.mode = 'won'; R.afterWin(G); });
      if (!G.shop.some((it) => it.type === 'lens')) G.shop.push({ type: 'lens', lens: 'prisma', price: 6 });
      G.lacrime = 26;
      D.update();
    },
    // un occhio speciale con la sua scena
    async boss() {
      const h = [card('a', 4), card('a', 5), card('a', 3, 'pupilla'), card('c', 6), card('v', 2)];
      const G = await setupPlay(8, h, { boss: 'rettile', gaze: 'a', target: 330, intent: 'odio', lenses: ['monocolo', 'lenteA'] });
      G.intent.color = 'v';
      D.applyLook();
      D.update();
      await placeAll(h, [0, 1]);
      D.react('arrabbiato', 30);
      await sleep(900);
    },
    // sguardo fatale: l'occhio si spezza
    async fatal() {
      const h = [card('v', 4, 'slancio'), card('v', 5), card('v', 6), card('v', 7), card('a', 2)];
      await setupPlay(6, h, { gaze: 'v', target: 160 });
      await placeAll(h, [0, 1, 2, 3]);
      await sleep(300);
      D.closeBeat();
    },
    // modalita' cinema: l'occhio piange
    async cry() {
      D.toggleCinema(true);
      D.setLook({ iris: 'violet', morph: 'human' });
      D.setPose('piange');
      D.setGaze([-0.25, 0.35]);
      for (let k = 0; k < 4; k++) { if (D.eye) { D.eye.triggerTear(); D.eye.triggerTear(); } await sleep(500); }
    }
  };
  const qLang = (location.search.match(/[?&]lang=(it|en)/) || [])[1];
  if (qLang) { LANG = qLang; D.setLang(LANG); }
  const qShot = (location.search.match(/[?&]shot=(\w+)/) || [])[1];
  // CAROSELLO verticale (1080x1920): slide fisse, in inglese, senza lampi
  const swipe = () => cap('bottom', 'swipe  >>', 'hint');
  Object.assign(SHOTS, {
    async c1() {
      D.toggleCinema(true); D.setLook({ iris: 'cyan', morph: 'human' }); D.setPose('fissa'); D.setGaze([0, 0]); zoom(1.7, 0);
      await sleep(900); cap('top', 'IT\'S WATCHING YOU.', 'big'); swipe();
    },
    async c2() {
      D.toggleCinema(true); D.setLook({ iris: 'cyan', morph: 'human' }); D.setPose('ride'); D.setGaze([0, 0]); zoom(1.35, 0);
      await sleep(900); bubble('That is it? I expected worse.'); cap('top', 'Meet the Eye. It thinks it can\'t lose.'); swipe();
    },
    async c3() {
      const h = [card('c', 2), card('c', 3), card('c', 4), card('c', 5, 'slancio'), card('a', 4)];
      await setupPlay(4, h, { target: 420, intent: 'sfida' }); zoom(1.4, 0);
      await placeAll(h, [0, 1, 2, 3]); await sleep(500);
      cap('top', 'Chain cards of the same colour. Every link multiplies.'); swipe();
    },
    async c4() {
      const h = [card('v', 3), card('v', 4, 'eco'), card('v', 5), card('v', 6), card('c', 2)];
      await setupPlay(5, h, { target: 150, gaze: 'v' }); zoom(1.4, 0);
      await placeAll(h, [0, 1, 2, 3]);
      D.setPose('paura'); $('eye-out').classList.add('fear'); bubble('No... not that card.');
      await sleep(900); cap('top', 'Build a deadly chain... and it starts to tremble.'); swipe();
    },
    async c5() {
      const h = [card('c', 3), card('c', 4), card('c', 5), card('c', 6), card('a', 2)];
      await setupPlay(4, h, { target: 300 }); zoom(1.4, 0);
      await placeAll(h, [0, 1, 2, 3]); await sleep(300); D.closeBeat();
      await sleep(1200); cap('top', 'Close the gaze. Break it.', 'big'); swipe();
    },
    async c6() {
      D.toggleCinema(true); D.setLook({ iris: 'violet', morph: 'human' }); D.setPose('piange'); D.setGaze([-0.25, 0.35]); zoom(1.35, 0);
      for (let k = 0; k < 3; k++) { if (D.eye) { D.eye.triggerTear(); D.eye.triggerTear(); } await sleep(400); }
      cap('top', 'It laughs. It rages. It cries. It begs.'); swipe();
    },
    async c7() {
      D.toggleCinema(true); D.setLook({ iris: 'cyan', morph: 'human' }); D.setPose('fissa'); D.setGaze([0, 0]);
      document.body.classList.add('slide-end');
      black(true, true);
      center('<pre class="dir-logo"></pre>');
      $('dir-center').firstChild.textContent = LOGO;
      $('dir-center').insertAdjacentHTML('beforeend', '<div class="dir-sub">An ASCII deckbuilder with an eye that judges you.</div><div class="dir-soon">COMING SOON</div><div class="dir-end">Follow to watch it collapse.</div>');
    }
  });

  if (/[?&]tiktok\b/.test(location.search)) {
    // dentro tiktok.html: niente menu, parte quando la pagina esterna lo chiede
    document.body.classList.add('tiktok');
    if (qShot && SHOTS[qShot]) document.body.classList.add('shot');
    menu.style.display = 'none';
    LANG = 'en';
    D.setLang('en');
    if (qShot && SHOTS[qShot]) {
      setInterval(() => { if (S.speech && S.speech.text) S.speech.shown = S.speech.text.length; }, 40);
      setTimeout(() => SHOTS[qShot](), 300);
    }
  } else if (qShot && SHOTS[qShot]) {
    document.body.classList.add('shot');
    // nelle foto i fumetti si vedono interi, non a meta' mentre si scrivono
    setInterval(() => { if (S.speech && S.speech.text) S.speech.shown = S.speech.text.length; }, 40);
    menu.style.display = 'none';
    setTimeout(() => SHOTS[qShot](), 300);
  } else showMenu(/[?&]done=1/.test(location.search) ? T('saved') : '');
  window.SguardoTrailer = { run, go, M, runTikTok };
})();
