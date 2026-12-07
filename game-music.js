/* ==========================================================================
   LO SGUARDO — Musica del gioco
   Brano originale sintetizzato dal vivo (La minore, 124 bpm), in loop.
   Segue la partita: ogni battuta chiede al gioco in che sezione siamo
   (intro, build, main, drop, outro) e cambia arrangiamento a tempo.
   ========================================================================== */
(function () {
  'use strict';

  function create(getSection) {
    const BPM = 124;
    const S16 = 60 / BPM / 4;
    const f = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const CHORDS = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]]; // La-, Fa, Re-, Mi
    const MOTIF = [[0, 0, 2], [3, 1, 2], [6, 2, 2], [8, 1, 1], [10, 0, 3], [14, 2, 2]];
    let ac = null;
    let out = null;
    let vol = null;
    let padBus = null;
    let timer = null;
    let next = 0;
    let step = 0;
    let barSec = 'intro';
    let prevSec = '';
    let enabled = false;
    let level = 0.5;
    let noiseBuf = null;

    function init() {
      if (ac) return;
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ac = new C();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.12;
      vol = ac.createGain();
      vol.gain.value = 0.0001;
      comp.connect(vol); vol.connect(ac.destination);
      out = ac.createGain(); out.gain.value = 0.7; out.connect(comp);
      const dl = ac.createDelay(1); dl.delayTime.value = S16 * 3;
      const fb = ac.createGain(); fb.gain.value = 0.3;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800;
      const wet = ac.createGain(); wet.gain.value = 0.22;
      const pan = ac.createStereoPanner(); pan.pan.value = 0.35;
      out.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(pan); pan.connect(comp);
      padBus = ac.createGain(); padBus.gain.value = 1; padBus.connect(out);
      // un solo buffer di rumore riusato da tutti i suoni (meno lavoro per il browser)
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    function env(g, t, a, peak, d) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    }
    function osc(type, freq, t, dur, peak, o = {}) {
      const s = ac.createOscillator(); const g = ac.createGain();
      s.type = type; s.frequency.setValueAtTime(freq, t);
      if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
      if (o.detune) s.detune.value = o.detune;
      let node = s;
      if (o.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(o.lp, t); if (o.lpTo) fl.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur); fl.Q.value = o.q || 1; s.connect(fl); node = fl; }
      if (o.pan) { const p = ac.createStereoPanner(); p.pan.value = o.pan; node.connect(p); node = p; }
      node.connect(g); g.connect(o.dest || out);
      env(g, t, o.a || 0.004, peak, dur);
      s.start(t); s.stop(t + (o.a || 0) + dur + 0.1);
    }
    function noise(t, dur, peak, o = {}) {
      const len = Math.min(1.9, Math.max(0.05, dur + (o.a || 0)));
      const s = ac.createBufferSource(); s.buffer = noiseBuf;
      const fl = ac.createBiquadFilter(); fl.type = o.type || 'highpass';
      fl.frequency.setValueAtTime(o.freq || 7000, t); if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + len); fl.Q.value = o.q || 0.7;
      const g = ac.createGain();
      let node = fl;
      s.connect(fl);
      if (o.pan) { const p = ac.createStereoPanner(); p.pan.value = o.pan; fl.connect(p); node = p; }
      node.connect(g); g.connect(out);
      env(g, t, o.a || 0.002, peak, Math.min(dur, len));
      s.start(t, Math.random() * 0.05); s.stop(t + len + 0.05);
    }
    const kick = (t, p = 0.95) => {
      osc('sine', 155, t, 0.34, p, { to: 40, glide: 0.11 });
      padBus.gain.setValueAtTime(0.35, t); padBus.gain.linearRampToValueAtTime(1, t + S16 * 3);
    };
    const snare = (t, p = 0.32) => { noise(t, 0.17, p, { type: 'bandpass', freq: 1900, q: 0.8 }); osc('triangle', 195, t, 0.09, 0.18, { to: 120 }); };
    const clap = (t) => [0, 0.012, 0.024].forEach((d) => noise(t + d, 0.09, 0.14, { type: 'bandpass', freq: 1300, q: 1.2 }));
    const hat = (t, p, open, pn) => noise(t, open ? 0.17 : 0.035, p, { freq: 8500, pan: pn });
    const bass = (t, m, d, p = 0.24) => osc('sawtooth', f(m), t, d, p, { lp: 420, lpTo: 150, q: 7 });
    const arp = (t, m, p = 0.045, pn = 0) => osc('square', f(m), t, S16 * 1.5, p, { lp: 2800, q: 2, pan: pn });
    const lead = (t, m, d) => { osc('sawtooth', f(m), t, d, 0.06, { a: 0.01, lp: 3200, lpTo: 1200, pan: -0.15 }); osc('square', f(m + 12), t, d, 0.02, { a: 0.01, lp: 4000, pan: 0.15 }); };
    const pad = (t, chord, d, p = 0.04) => chord.forEach((m, i) => {
      osc('sawtooth', f(m - 12), t, d, p, { a: 0.3, lp: 1000, detune: (i - 1) * 9, dest: padBus, pan: -0.3 });
      osc('sawtooth', f(m - 12), t, d, p * 0.7, { a: 0.3, lp: 1000, detune: -(i - 1) * 9 + 5, dest: padBus, pan: 0.3 });
    });
    const crash = (t) => noise(t, 1.6, 0.14, { freq: 5000 });
    const impact = (t) => { osc('sine', 120, t, 1.6, 0.9, { to: 30, glide: 0.5 }); noise(t, 1.0, 0.4, { type: 'lowpass', freq: 9000, to: 150 }); };

    function play(s, t) {
      const pos = s % 16;
      const bar = Math.floor(s / 16);
      if (pos === 0) { prevSec = barSec; barSec = getSection() || 'intro'; }
      const sec = barSec;
      const ch = CHORDS[bar % 4];
      const root = ch[0] - 24;
      if (sec === 'off') return;
      if (pos === 0 && sec !== 'outro') pad(t, ch, S16 * 15, sec === 'intro' ? 0.035 : 0.04);
      if (pos === 0 && (sec === 'main' || sec === 'drop') && prevSec !== sec) crash(t);
      if (sec === 'intro') {
        if (pos === 0 || pos === 3 || pos === 8 || pos === 11) kick(t, pos % 8 === 0 ? 0.5 : 0.3); // battito del cuore
        if (pos === 8) osc('sine', f(root), t, S16 * 6, 0.16);
        if (pos % 4 === 2) arp(t, ch[(pos / 2) % 3] + 24, 0.018, 0.4);
      } else if (sec === 'build') {
        if (pos % 4 === 0) kick(t, 0.7);
        if (pos % 2 === 0) hat(t, 0.045, false, -0.2);
        arp(t, ch[pos % 3] + 12, 0.032, pos % 2 ? 0.3 : -0.3);
        if (pos % 4 === 2) bass(t, root, S16 * 1.5);
        if (bar % 4 === 3 && pos >= 12) snare(t, 0.12 + (pos - 12) * 0.04);
      } else if (sec === 'main' || sec === 'drop') {
        const drop = sec === 'drop';
        if (pos % 4 === 0) kick(t, drop ? 1 : 0.92);
        if (pos === 4 || pos === 12) { snare(t); if (drop) clap(t); }
        hat(t, pos % 4 === 2 ? 0.1 : 0.04, pos % 4 === 2, pos % 2 ? 0.25 : -0.25);
        if (drop || pos % 2 === 0) bass(t, root + ([0, 12, 0, 7][pos % 4]) * (drop ? 1 : 0) + (pos === 14 ? 12 : 0), S16 * (drop ? 0.9 : 1.7), drop ? 0.2 : 0.24);
        arp(t, ch[pos % 3] + 12 + (drop && pos >= 8 ? 12 : 0), drop ? 0.036 : 0.04, pos % 2 ? 0.35 : -0.35);
        if (drop) for (const [p, deg, len] of MOTIF) if (p === pos) lead(t, ch[deg] + 12, S16 * len);
        if (bar % 4 === 3 && pos >= 12) snare(t, 0.18);
      } else if (sec === 'outro') {
        if (pos === 0 && prevSec !== 'outro') { impact(t); pad(t, CHORDS[0], S16 * 30, 0.045); }
        else if (pos === 0 && bar % 2 === 0) pad(t, CHORDS[0], S16 * 30, 0.03);
      }
    }
    function tick() {
      if (!ac) return;
      if (next < ac.currentTime) next = ac.currentTime + 0.05; // dopo una pausa (scheda in secondo piano) si riparte pulito
      while (next < ac.currentTime + 0.15) { play(step, next); next += S16; step++; }
    }
    function applyVolume() {
      if (!vol) return;
      vol.gain.setTargetAtTime(enabled ? Math.max(0.0001, level * 0.75) : 0.0001, ac.currentTime, 0.25);
    }
    return {
      get enabled() { return enabled; },
      async start() {
        init();
        if (!ac) return false;
        if (ac.state === 'suspended') { try { await ac.resume(); } catch (e) { /* aspetta un clic */ } }
        if (!timer) { next = ac.currentTime + 0.1; step = 0; timer = setInterval(tick, 30); }
        enabled = true;
        applyVolume();
        return true;
      },
      stop() {
        enabled = false;
        applyVolume();
        setTimeout(() => { if (!enabled && timer) { clearInterval(timer); timer = null; } }, 800);
      },
      async toggle() { if (enabled) this.stop(); else await this.start(); return enabled; },
      setVolume(v) { level = Math.max(0, Math.min(1, v)); applyVolume(); }
    };
  }

  window.SguardoMusic = { create };
})();
