/* ==========================================================================
   LO SGUARDO — Regista del trailer
   Si attiva solo con sguardo.html?trailer : il gioco vero si gioca da solo
   seguendo il copione, con scritte sopra. Si puo' registrare la scheda
   (con l'audio) e scaricare il video.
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
      menu: 'Il trailer si gioca da solo nel gioco vero (circa un minuto, con audio).',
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
      menu: 'The trailer plays itself inside the real game (about one minute, with sound).',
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

  /* ------------------------------------------------------------------ livello delle scritte */
  const layer = document.createElement('div');
  layer.id = 'dir-layer';
  layer.innerHTML = `<div id="dir-black"></div><div id="dir-center"></div>
    <div class="dir-cap" id="dir-top"></div><div class="dir-cap" id="dir-bottom"></div><div class="dir-bubble" id="dir-bubble"></div>`;
  document.body.appendChild(layer);
  const black = (mode) => { const b = $('dir-black'); b.classList.toggle('on', mode === true); b.classList.toggle('half', mode === 'half'); };
  const center = (html) => { $('dir-center').innerHTML = html || ''; };
  function cap(where, text, cls) {
    const n = $(where === 'top' ? 'dir-top' : 'dir-bottom');
    if (!text) { n.classList.remove('on'); return; }
    n.className = 'dir-cap on' + (cls ? ' ' + cls : '');
    n.textContent = text;
  }
  function bubble(text) { const n = $('dir-bubble'); n.textContent = text || ''; n.classList.toggle('on', !!text); }
  // scrive una frase lettera per lettera al centro dello schermo
  async function typeCenter(text, cls, perChar = 45) {
    center(`<div class="dir-big ${cls || ''}"></div>`);
    const n = $('dir-center').firstChild;
    for (let i = 1; i <= text.length; i++) { n.textContent = text.slice(0, i); await sleep(perChar); }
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
  // aspetta che il gioco finisca le sue animazioni
  async function idle(max = 6000) { const t0 = performance.now(); while (D.busy && performance.now() - t0 < max) await sleep(60); }
  function clickAct(act) { const b = document.querySelector(`[data-act="${act}"]`); if (b) b.click(); return !!b; }

  /* ------------------------------------------------------------------ il copione */
  async function run() {
    // apertura: buio, l'occhio chiuso dietro
    D.toggleCinema(true);
    D.setLook({ iris: 'cyan', morph: 'human' });
    D.setPose('crollo');
    black(true);
    await sleep(700);
    await typeCenter(T('t1'));
    await sleep(1300);
    await typeCenter(T('t2'), 'ciano');
    await sleep(1500);
    center('');
    // l'occhio si apre
    D.setPose('neutro');
    black(false);
    await sleep(1200);
    cap('bottom', T('c1'));
    await sleep(2400);
    D.setPose('ride');
    bubble(T('s1'));
    cap('bottom', T('c2'));
    await sleep(3200);
    bubble('');
    cap('bottom', '');

    // GIOCO 1: catena e colpo forte
    D.setPose(null);
    D.setLook(null);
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
    await sleep(2700);
    cap('top', T('g1'));
    await sleep(500);
    for (const k of [0, 1, 3, 4]) await playUid(h1[k].uid, 900);
    cap('top', T('g2'));
    await sleep(1200);
    cap('top', '');
    D.closeBeat();
    await sleep(1500);
    cap('bottom', T('g3'));
    await idle();
    await sleep(1400);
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
      await sleep(500);
      for (const k of [0, 1, 2]) await playUid(h2[k].uid, 650);
      D.closeBeat();
      await idle(8000);
      await sleep(600);
    }
    if (S.G.mode === 'won') { clickAct('continue'); await sleep(900); }
    G = S.G;
    if (G.mode === 'shop') {
      G.lacrime = 30;
      // un paio di lenti in vetrina per la scena
      if (!G.shop.some((it) => it.type === 'lens')) G.shop.push({ type: 'lens', lens: 'prisma', price: 6 }, { type: 'lens', lens: 'monocolo', price: 6 });
      D.update();
      cap('top', T('g4'));
      await sleep(1700);
      const li = G.shop.findIndex((it) => it.type === 'lens');
      const b = document.querySelector(`[data-buy="${li}"]`);
      if (b) b.click();
      await sleep(1800);
      cap('top', '');
    }

    // GIOCO 2: un occhio speciale, sguardo fatale al primo battito
    D.nextPhase(() => {
      R.startSeduta(G, 8);
      G.boss = 'rettile';
      G.bossColor = null;
      R.rollGaze(G);
    });
    G = S.G;
    await sleep(600);
    cap('top', T('g5'));
    await sleep(2300);
    const gz = G.gaze || 'a';
    const other = ['c', 'a', 'v'].find((c) => c !== gz);
    const h3 = [card(gz, 3, 'slancio'), card(gz, 4), card(gz, 5), card(gz, 6), card(other, 2)];
    G.hand = h3.slice();
    G.intent = { id: 'lacrime' };
    G.target = 170;
    D.update();
    await sleep(600);
    cap('top', '');
    for (const k of [0, 1, 2, 3]) await playUid(h3[k].uid, 800);
    await sleep(700);
    D.closeBeat();
    await sleep(900);
    cap('bottom', T('g6'));
    await sleep(3600);
    cap('bottom', '');

    // MONTAGGIO: solo l'occhio
    D.endFatal();
    D.toggleCinema(true);
    const MONT = [['furia', 'm1', 'cyan', 'human'], ['piange', 'm2', 'violet', 'human'], ['sbadiglio', 'm3', 'hazel', 'human'],
      ['fissa', 'm4', 'hazel', 'reptile'], ['ride', 'm5', 'emerald', 'bionic']];
    for (const [pose, key, iris, morph] of MONT) {
      D.setLook({ iris, morph });
      D.setPose(pose);
      if (pose === 'piange' && D.eye) { D.eye.triggerTear(); D.eye.triggerTear(); }
      cap('bottom', T(key), 'rosso');
      await sleep(1450);
    }
    cap('bottom', '');

    // le promesse, senza numeri
    D.setLook({ iris: 'cyan', morph: 'human' });
    D.setPose('fissa');
    black('half');
    center('');
    const list = T('stats');
    for (let i = 0; i < list.length; i++) {
      $('dir-center').insertAdjacentHTML('beforeend', `<div class="dir-line ${i === list.length - 1 ? 'last' : ''}">${list[i]}</div>`);
      await sleep(900);
    }
    await sleep(900);
    center('');
    black(false);

    // il crollo
    D.setPose('crollo');
    if (D.eye) { D.eye.triggerTear(); D.eye.triggerTear(); }
    await sleep(700);
    cap('bottom', T('c6'));
    await sleep(2700);
    cap('bottom', '');

    // finale
    black(true);
    await sleep(900);
    center(`<pre class="dir-logo"></pre>`);
    $('dir-center').firstChild.textContent = LOGO;
    await sleep(900);
    $('dir-center').insertAdjacentHTML('beforeend', `<div class="dir-sub">${T('sub')}</div>`);
    await sleep(1300);
    $('dir-center').insertAdjacentHTML('beforeend', `<div class="dir-soon">${T('soon')}</div>`);
    await sleep(1500);
    $('dir-center').insertAdjacentHTML('beforeend', `<div class="dir-end">${T('end')}</div>`);
    await sleep(2600);
    center('');
    await sleep(900);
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
    $('dir-lang').onclick = () => { LANG = LANG === 'it' ? 'en' : 'it'; showMenu(note); };
  }
  let busyRun = false;
  async function go(record) {
    if (busyRun) return;
    let recorder = null;
    const chunks = [];
    if (record) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || !window.MediaRecorder) { showMenu(T('norec')); return; }
      let stream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 30 }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include'
        });
      } catch (e) { return; }
      const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mime = types.find((m) => MediaRecorder.isTypeSupported(m));
      recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 10000000 } : undefined);
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
        a.download = 'lo-sguardo-trailer.webm';
        document.body.appendChild(a);
        a.click();
        a.remove();
      };
    }
    busyRun = true;
    menu.style.display = 'none';
    document.body.classList.remove('dir-menu');
    await sleep(400);
    if (recorder) { recorder.start(250); recTag.style.display = 'block'; }
    try { await run(); } catch (e) { console.error(e); }
    if (recorder && recorder.state !== 'inactive') {
      // aspetta che il video sia pronto e scaricato prima di ricaricare la pagina
      await new Promise((res) => { const prev = recorder.onstop; recorder.onstop = () => { prev(); setTimeout(res, 800); }; recorder.stop(); });
    }
    recTag.style.display = 'none';
    busyRun = false;
    // si ricomincia da capo: la partita del trailer non resta
    location.replace(location.pathname + '?trailer' + (record ? '&done=1' : ''));
  }
  showMenu(/[?&]done=1/.test(location.search) ? T('saved') : '');
  window.SguardoTrailer = { run, go };
})();
