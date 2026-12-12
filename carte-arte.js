/* ==========================================================================
   DISEGNI DELLE CARTE — stile "ASCII a colori"
   Ogni carta ha una piccola illustrazione animata, disegnata in scala di grigi
   su una tela nascosta (200 x 240) e poi trasformata in caratteri colorati:
   le ombre nel colore della famiglia, le luci fino al bianco.
   Espone window.CarteArte = { draw, html, W, H }.
   ========================================================================== */
(function () {
  'use strict';
  const W = 200;
  const H = 240;
  const TAU = Math.PI * 2;

  function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); }
  function rg(c, x, y, r0, r1, a, b) { const g = c.createRadialGradient(x, y, r0, x, y, r1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function line(c, x1, y1, x2, y2, w, col) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function bg(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.lineCap = 'round'; c.lineJoin = 'round'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }
  // pseudo-casuale stabile
  function rnd(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  const DRAW = {
    /* ---------------- RICORDI ---------------- */
    foto(c, t) {
      c.save(); c.translate(100, 120); c.rotate(-0.04 + 0.02 * Math.sin(t * 0.7)); c.translate(-100, -120);
      c.fillStyle = '#cfcfcf'; c.fillRect(22, 14, 156, 206);
      c.fillStyle = '#b5b5b5'; c.fillRect(22, 196, 156, 24);
      c.fillStyle = rg(c, 100, 95, 10, 110, '#7a7a7a', '#1a1a1a'); c.fillRect(32, 24, 136, 168);
      c.fillStyle = rg(c, 100, 200, 10, 80, '#5a5a5a', '#1c1c1c'); ell(c, 100, 205, 62, 50); c.fill();
      c.fillStyle = '#d8d8d8'; c.beginPath(); c.moveTo(82, 160); c.lineTo(100, 182); c.lineTo(118, 160); c.lineTo(110, 156); c.lineTo(100, 170); c.lineTo(90, 156); c.fill();
      c.fillStyle = '#a8a8a8'; c.fillRect(90, 132, 20, 30);
      c.fillStyle = '#262626'; ell(c, 100, 96, 40, 48); c.fill();
      c.fillStyle = rg(c, 92, 92, 4, 46, '#f4f4f4', '#8a8a8a'); ell(c, 100, 102, 30, 39); c.fill();
      c.fillStyle = '#2e2e2e'; c.beginPath(); c.moveTo(68, 100); c.bezierCurveTo(66, 58, 134, 54, 132, 100); c.bezierCurveTo(124, 74, 108, 70, 100, 76); c.bezierCurveTo(92, 70, 76, 74, 68, 100); c.fill();
      c.fillStyle = '#222'; ell(c, 89, 100, 5, 3); c.fill(); ell(c, 111, 100, 5, 3); c.fill();
      c.strokeStyle = '#444'; c.lineWidth = 2; c.beginPath(); c.moveTo(82, 92); c.quadraticCurveTo(89, 88, 95, 92); c.moveTo(105, 92); c.quadraticCurveTo(111, 88, 118, 92); c.stroke();
      const fade = 0.5 + 0.5 * Math.sin(t * 1.3);
      c.strokeStyle = '#666'; c.lineWidth = 2; c.beginPath(); c.moveTo(100, 104); c.lineTo(97, 116); c.lineTo(102, 117); c.stroke();
      c.strokeStyle = '#3a3a3a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(89, 124); c.quadraticCurveTo(100, 124 + 8 * (1 - fade), 111, 124); c.stroke();
      c.fillStyle = rg(c, 100, 105, 50, 110, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.75)'); c.fillRect(32, 24, 136, 168);
      c.fillStyle = `rgba(220,220,220,${0.03 + fade * 0.28})`; c.fillRect(32, 24, 136, 168);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1;
      for (let i = 0; i < 3; i++) { const x = 40 + ((i * 37 + t * 25) % 120); c.beginPath(); c.moveTo(x, 24); c.lineTo(x + 6, 190); c.stroke(); }
      c.fillStyle = '#fff'; for (let i = 0; i < 10; i++) { const a = i * 2.39 + t * 0.6; ell(c, 100 + Math.cos(a) * (20 + i * 4), 100 + Math.sin(a * 1.3) * (30 + i * 3), 1.4, 1.4); c.fill(); }
      c.fillStyle = '#000'; c.beginPath(); c.moveTo(178, 14); c.lineTo(150, 14); c.lineTo(160, 22); c.lineTo(156, 30); c.lineTo(178, 44); c.fill();
      c.restore();
    },
    infanzia(c, t) {
      // sole e prato, un bambino sull'altalena
      c.fillStyle = rg(c, 40, 40, 4, 90, 'rgba(255,255,255,0.55)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      c.fillStyle = '#eee'; ell(c, 40, 40, 16, 16); c.fill();
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + t * 0.3; line(c, 40 + Math.cos(a) * 22, 40 + Math.sin(a) * 22, 40 + Math.cos(a) * 30, 40 + Math.sin(a) * 30, 2, '#aaa'); }
      // ramo
      c.fillStyle = '#6a6a6a'; c.beginPath(); c.moveTo(60, 8); c.quadraticCurveTo(130, 2, 200, 16); c.lineTo(200, 28); c.quadraticCurveTo(130, 16, 60, 18); c.fill();
      for (let i = 0; i < 6; i++) { c.fillStyle = `rgb(${90 + i * 12},${90 + i * 12},${90 + i * 12})`; ell(c, 120 + i * 16, 8 + (i % 2) * 6, 18, 10); c.fill(); }
      // prato
      c.fillStyle = rg(c, 100, 250, 10, 120, '#7a7a7a', '#151515'); c.fillRect(0, 205, W, 35);
      for (let i = 0; i < 26; i++) { const x = i * 8 + 2, s = Math.sin(t * 2 + i) * 2; line(c, x, 240, x + s, 214 + rnd(i) * 10, 1.5, '#9a9a9a'); }
      // altalena (pendolo)
      const a = 0.48 * Math.sin(t * 1.7), px = 120, py = 18, L = 150;
      const sx = px + Math.sin(a) * L, sy = py + Math.cos(a) * L;
      line(c, px - 12, py, sx - 16, sy, 2, '#cfcfcf'); line(c, px + 12, py, sx + 16, sy, 2, '#cfcfcf');
      c.save(); c.translate(sx, sy); c.rotate(-a);
      c.fillStyle = '#bbb'; c.fillRect(-22, 0, 44, 6);
      // bambino: gambe, corpo, testa, braccia sulle corde
      c.fillStyle = '#e2e2e2';
      c.beginPath(); c.moveTo(-6, 2); c.lineTo(10 + 10 * Math.sin(t * 1.7), 26); c.lineTo(16 + 10 * Math.sin(t * 1.7), 24); c.lineTo(4, 0); c.fill();
      rrect(c, -12, -32, 22, 34, 8); c.fill();
      c.fillStyle = rg(c, -4, -46, 2, 16, '#ffffff', '#9a9a9a'); ell(c, -1, -44, 12, 13); c.fill();
      c.fillStyle = '#3a3a3a'; c.beginPath(); c.arc(-1, -46, 12, Math.PI * 1.05, Math.PI * 1.95); c.fill();
      c.fillStyle = '#222'; ell(c, 3, -44, 1.6, 2); c.fill(); ell(c, -5, -44, 1.6, 2); c.fill();
      c.strokeStyle = '#333'; c.lineWidth = 1.5; c.beginPath(); c.arc(-1, -40, 4, 0.2, Math.PI - 0.2); c.stroke();
      line(c, -10, -26, -16, -50, 4, '#d0d0d0'); line(c, 8, -26, 16, -50, 4, '#d0d0d0');
      c.restore();
    },
    album(c, t) {
      c.fillStyle = rg(c, 100, 150, 10, 120, 'rgba(255,255,255,0.18)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      const top = 70, bot = 200;
      // copertina sotto
      c.fillStyle = '#3c3c3c'; c.beginPath(); c.moveTo(8, top + 6); c.lineTo(192, top + 6); c.lineTo(198, bot + 12); c.lineTo(2, bot + 12); c.fill();
      // pagine aperte
      const page = (x0, x1, shade) => { c.fillStyle = shade; c.beginPath(); c.moveTo(100, top + 4); c.quadraticCurveTo((100 + x0) / 2, top - 6, x0, top); c.lineTo(x1, bot); c.quadraticCurveTo((100 + x1) / 2, bot - 8, 100, bot + 4); c.fill(); };
      page(14, 10, '#7c7c7c'); page(186, 190, '#8a8a8a');
      // foto sulle pagine
      const pic = (x, y, w, h, k) => {
        c.fillStyle = '#f4f4f4'; c.fillRect(x - 3, y - 3, w + 6, h + 10);
        c.fillStyle = '#555'; c.fillRect(x, y, w, h);
        c.fillStyle = '#bbb'; ell(c, x + w / 2, y + h * 0.42, w * 0.2, h * 0.22); c.fill();
        c.fillStyle = '#999'; ell(c, x + w / 2, y + h, w * 0.36, h * 0.3); c.fill();
        if (k) { c.fillStyle = '#aaa'; ell(c, x + w * 0.2, y + h * 0.5, w * 0.13, h * 0.16); c.fill(); }
      };
      pic(26, 88, 52, 40, 1); pic(36, 142, 42, 34, 0); pic(120, 90, 46, 36, 0); pic(126, 140, 50, 40, 1);
      // pagina che si gira
      const ph = (t * 0.55) % 1, ang = ph * Math.PI, w = Math.cos(ang) * 86;
      const sh = Math.round(120 + 110 * Math.abs(Math.cos(ang)));
      c.fillStyle = `rgb(${sh},${sh},${sh})`;
      c.beginPath(); c.moveTo(100, top + 4); c.quadraticCurveTo(100 + w / 2, top - 14 - 20 * Math.sin(ang), 100 + w, top - 4 * Math.sin(ang));
      c.lineTo(100 + w * 1.02, bot - 4); c.quadraticCurveTo(100 + w / 2, bot - 14 * Math.sin(ang), 100, bot + 4); c.fill();
      // rilegatura
      line(c, 100, top + 2, 100, bot + 4, 2, '#222');
      // polvere che vola dalla pagina
      c.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { const p = (t * 0.4 + rnd(i)) % 1; ell(c, 60 + rnd(i + 9) * 90, top - p * 60, 1.4, 1.4); c.fill(); }
    },
    diario(c, t) {
      // candela a sinistra
      const fl = 1 + 0.12 * Math.sin(t * 9) + 0.08 * Math.sin(t * 13.7);
      c.fillStyle = rg(c, 34, 50, 4, 110 * fl, 'rgba(255,255,255,0.45)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      c.fillStyle = '#ddd'; rrect(c, 24, 60, 20, 60, 3); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(34, 30 - 6 * fl); c.quadraticCurveTo(44, 50, 34, 56); c.quadraticCurveTo(24, 50, 34, 30 - 6 * fl); c.fill();
      // quaderno inclinato
      c.save(); c.translate(116, 140); c.rotate(-0.12);
      c.fillStyle = '#2c2c2c'; rrect(c, -70, -86, 140, 176, 6); c.fill();
      c.fillStyle = '#7e7e7e'; rrect(c, -64, -82, 128, 168, 4); c.fill();
      for (let i = 0; i < 12; i++) line(c, -56, -64 + i * 13, 56, -64 + i * 13, 1, '#5a5a5a');
      line(c, -44, -82, -44, 86, 1.5, '#7a7a7a');
      // la scrittura appare riga dopo riga
      const prog = (t * 0.9) % 12;
      let pen = [0, 0];
      for (let i = 0; i < 12; i++) {
        const full = 22 + rnd(i) * 70, len = i < Math.floor(prog) ? full : i === Math.floor(prog) ? full * (prog % 1) : 0;
        if (len <= 0) continue;
        c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.beginPath();
        for (let x = 0; x <= len; x += 3) { const y = -68 + i * 13 + Math.sin(x * 0.7 + i) * 2.2; if (x === 0) c.moveTo(-38 + x, y); else c.lineTo(-38 + x, y); }
        c.stroke();
        pen = [-38 + len, -68 + i * 13];
      }
      // penna
      c.save(); c.translate(pen[0], pen[1]); c.rotate(-0.8 + 0.05 * Math.sin(t * 20));
      c.fillStyle = '#f0f0f0'; c.fillRect(-3, -70, 7, 64); c.fillStyle = '#888'; c.beginPath(); c.moveTo(-3, -6); c.lineTo(4, -6); c.lineTo(0, 2); c.fill();
      c.restore();
      c.restore();
    },

    /* ---------------- FERITE ---------------- */
    frecciata(c, t) {
      const p = (t * 0.6) % 1, hit = p > 0.32;
      const shake = hit ? Math.sin((p - 0.32) * 60) * 6 * Math.exp(-(p - 0.32) * 8) : 0;
      // bersaglio
      c.save(); c.translate(132 + shake * 0.4, 120);
      for (let r = 6; r >= 1; r--) { c.fillStyle = r % 2 ? '#e8e8e8' : '#3a3a3a'; ell(c, 0, 0, r * 11, r * 13); c.fill(); }
      c.fillStyle = '#111'; ell(c, 0, 0, 6, 7); c.fill();
      c.restore();
      // la freccia vola e si pianta
      const ax = hit ? 132 : -40 + (p / 0.32) * 172, ay = 120;
      c.save(); c.translate(ax, ay); c.rotate(hit ? shake * 0.03 : 0);
      line(c, -110, 0, 0, 0, 3.5, '#f4f4f4');
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(6, 0); c.lineTo(-10, -8); c.lineTo(-10, 8); c.fill();
      c.fillStyle = '#bbb';
      c.beginPath(); c.moveTo(-96, 0); c.lineTo(-116, -14); c.lineTo(-104, 0); c.fill();
      c.beginPath(); c.moveTo(-96, 0); c.lineTo(-116, 14); c.lineTo(-104, 0); c.fill();
      if (!hit) for (let i = 0; i < 4; i++) line(c, -130 - i * 14, -6 + i * 4, -150 - i * 14, -6 + i * 4, 1.5, '#888');
      c.restore();
      // schegge all'impatto
      if (hit && p < 0.6) { const k = (p - 0.32) / 0.28; c.fillStyle = `rgba(255,255,255,${1 - k})`; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ell(c, 132 + Math.cos(a) * 24 * (0.5 + k), 120 + Math.sin(a) * 24 * (0.5 + k), 2.5, 2.5); c.fill(); } }
    },
    insulto(c, t) {
      const open = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.2));
      c.strokeStyle = '#fff'; c.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const p = ((t * 0.9 + k / 3) % 1);
        c.globalAlpha = 1 - p; c.lineWidth = 3 - p * 2;
        c.beginPath(); c.arc(100, 175, 70 + p * 60, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      }
      c.globalAlpha = 1;
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.33, l = 14 + 8 * Math.sin(t * 6 + i);
        c.lineWidth = 3; c.beginPath(); c.moveTo(100 + Math.cos(a) * 98, 120 + Math.sin(a) * 108); c.lineTo(100 + Math.cos(a) * (98 + l), 120 + Math.sin(a) * (108 + l)); c.stroke();
      }
      c.fillStyle = rg(c, 88, 96, 8, 92, '#e8e8e8', '#4a4a4a'); ell(c, 100, 122, 66, 86); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; ell(c, 64, 140, 14, 26, 0.2); c.fill(); ell(c, 136, 140, 14, 26, -0.2); c.fill();
      c.fillStyle = '#111'; c.save(); c.translate(76, 82); c.rotate(0.38); c.fillRect(-24, -6, 46, 12); c.restore();
      c.save(); c.translate(124, 82); c.rotate(-0.38); c.fillRect(-22, -6, 46, 12); c.restore();
      c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(78, 56 + i * 8); c.quadraticCurveTo(100, 50 + i * 8, 122, 56 + i * 8); c.stroke(); }
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(62, 100); c.quadraticCurveTo(78, 90, 94, 100); c.quadraticCurveTo(78, 106, 62, 100); c.fill();
      c.beginPath(); c.moveTo(106, 100); c.quadraticCurveTo(122, 90, 138, 100); c.quadraticCurveTo(122, 106, 106, 100); c.fill();
      c.fillStyle = '#000'; ell(c, 80, 99, 4, 4); c.fill(); ell(c, 120, 99, 4, 4); c.fill();
      c.strokeStyle = '#333'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(100, 104); c.lineTo(94, 132); c.quadraticCurveTo(100, 138, 108, 132); c.stroke();
      const mh = 14 + 30 * open, mw = 26 + 10 * open;
      c.fillStyle = '#050505'; ell(c, 100, 168, mw, mh); c.fill();
      c.fillStyle = '#f5f5f5'; c.fillRect(100 - mw * 0.8, 168 - mh * 0.92, mw * 1.6, mh * 0.28);
      c.fillStyle = '#9a9a9a'; ell(c, 100, 168 + mh * 0.55, mw * 0.6, mh * 0.35); c.fill();
      c.strokeStyle = '#111'; c.lineWidth = 1.5; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(100 + i * mw * 0.22, 168 - mh * 0.92); c.lineTo(100 + i * mw * 0.22, 168 - mh * 0.64); c.stroke(); }
      c.fillStyle = '#fff'; ell(c, 152 + 4 * Math.sin(t * 3), 150 + 20 * ((t * 1.5) % 1), 3, 5); c.fill();
    },
    verita(c, t) {
      // specchio ovale con un occhio riflesso; la crepa si allarga
      c.fillStyle = rg(c, 100, 120, 20, 130, 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      c.fillStyle = '#d8d8d8'; ell(c, 100, 116, 80, 104); c.fill();
      c.fillStyle = '#8a8a8a'; ell(c, 100, 116, 72, 96); c.fill();
      c.fillStyle = rg(c, 80, 80, 10, 110, '#3a3a3a', '#0c0c0c'); ell(c, 100, 116, 66, 90); c.fill();
      // occhio riflesso
      const lx = 10 * Math.sin(t * 0.8), blink = Math.max(0, Math.sin(t * 1.1)) > 0.97 ? 0.15 : 1;
      c.save(); c.beginPath(); c.moveTo(48, 116); c.quadraticCurveTo(100, 116 - 52 * blink, 152, 116); c.quadraticCurveTo(100, 116 + 52 * blink, 48, 116); c.clip();
      c.fillStyle = '#ececec'; c.fillRect(40, 60, 120, 120);
      c.fillStyle = rg(c, 100 + lx, 116, 4, 26, '#8a8a8a', '#3a3a3a'); ell(c, 100 + lx, 116, 24, 24); c.fill();
      c.fillStyle = '#000'; ell(c, 100 + lx, 116, 11, 11); c.fill();
      c.fillStyle = '#fff'; ell(c, 92 + lx, 108, 4, 4); c.fill();
      c.restore();
      c.strokeStyle = '#111'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(48, 116); c.quadraticCurveTo(100, 116 - 52 * blink, 152, 116); c.stroke();
      // crepe
      const k = (t * 0.25) % 1, grow = Math.min(1, k * 1.6);
      const ox = 128, oy = 70;
      for (let i = 0; i < 7; i++) {
        let x = ox, y = oy, a = i * TAU / 7 + 0.4;
        const n = Math.floor(9 * grow);
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y);
        for (let s = 0; s < n; s++) { a += (rnd(i * 13 + s) - 0.5) * 0.9; x += Math.cos(a) * 11; y += Math.sin(a) * 11; c.lineTo(x, y); }
        c.stroke();
      }
      c.fillStyle = '#fff'; ell(c, ox, oy, 4 * grow, 4 * grow); c.fill();
    },

    /* ---------------- CONFORTI ---------------- */
    pacca(c, t) {
      c.fillStyle = rg(c, 100, 90, 10, 140, 'rgba(255,255,255,0.3)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      // persona di spalle
      c.fillStyle = rg(c, 90, 200, 10, 120, '#9a9a9a', '#2a2a2a'); c.beginPath(); c.moveTo(0, 240); c.quadraticCurveTo(4, 150, 60, 140); c.lineTo(140, 140); c.quadraticCurveTo(196, 150, 200, 240); c.fill();
      c.fillStyle = '#6a6a6a'; c.fillRect(82, 112, 36, 34);
      c.fillStyle = rg(c, 88, 60, 6, 60, '#7a7a7a', '#1e1e1e'); ell(c, 100, 76, 40, 46); c.fill();
      // capelli
      c.strokeStyle = '#4a4a4a'; c.lineWidth = 2; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(70 + i * 8, 40); c.quadraticCurveTo(66 + i * 9, 80, 72 + i * 8, 112); c.stroke(); }
      // mano che batte sulla spalla
      const pat = Math.abs(Math.sin(t * 3.2)), hy = 112 - pat * 26;
      c.save(); c.translate(150, hy); c.rotate(0.15);
      c.fillStyle = '#e6e6e6'; c.beginPath(); c.moveTo(36, -60); c.lineTo(60, -54); c.lineTo(24, 8); c.lineTo(0, 0); c.fill();
      c.fillStyle = rg(c, -6, 14, 2, 40, '#ffffff', '#a8a8a8'); ell(c, 0, 14, 26, 18); c.fill();
      for (let i = 0; i < 4; i++) { rrect(c, -28 + i * 13, 18, 11, 26 - Math.abs(i - 1.5) * 3, 5); c.fill(); }
      rrect(c, 18, 0, 10, 26, 5); c.fill();
      c.restore();
      // segni del colpetto
      if (pat < 0.25) { const a = 1 - pat * 4; c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(120 + i * 22, 142); c.lineTo(114 + i * 26, 160); c.stroke(); } }
    },
    carezza(c, t) {
      c.fillStyle = rg(c, 90, 150, 10, 110, 'rgba(255,255,255,0.22)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      c.fillStyle = rg(c, 90, 240, 10, 90, '#6a6a6a', '#1a1a1a'); ell(c, 90, 240, 80, 40); c.fill();
      c.fillStyle = '#8a8a8a'; c.fillRect(78, 186, 24, 30);
      c.save(); c.translate(90, 150); c.rotate(-0.18);
      c.fillStyle = '#2b2b2b'; ell(c, 0, -8, 52, 58); c.fill();
      c.fillStyle = rg(c, -8, -4, 4, 60, '#f2f2f2', '#7a7a7a'); ell(c, 0, 6, 42, 50); c.fill();
      c.fillStyle = '#2b2b2b'; c.beginPath(); c.moveTo(-44, 0); c.bezierCurveTo(-46, -50, 44, -56, 46, -4); c.bezierCurveTo(30, -26, -4, -30, -20, -18); c.bezierCurveTo(-30, -10, -40, -6, -44, 0); c.fill();
      c.strokeStyle = '#222'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-26, 6); c.quadraticCurveTo(-16, 14, -6, 6); c.moveTo(8, 6); c.quadraticCurveTo(18, 14, 28, 6); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.35)'; ell(c, -24, 22, 9, 5); c.fill(); ell(c, 26, 22, 9, 5); c.fill();
      c.lineWidth = 2; c.strokeStyle = '#555'; c.beginPath(); c.moveTo(2, 12); c.lineTo(-1, 26); c.lineTo(4, 27); c.stroke();
      c.strokeStyle = '#333'; c.beginPath(); c.moveTo(-10, 36); c.quadraticCurveTo(2, 44, 14, 36); c.stroke();
      c.restore();
      const dx = 18 * Math.sin(t * 1.6), dy = 4 * Math.cos(t * 3.2);
      c.save(); c.translate(118 + dx, 70 + dy); c.rotate(-0.5 + 0.08 * Math.sin(t * 1.6));
      c.fillStyle = rg(c, 0, 0, 4, 60, '#ffffff', '#9a9a9a');
      c.beginPath(); c.moveTo(30, -60); c.lineTo(58, -50); c.lineTo(40, 6); c.lineTo(6, 4); c.closePath(); c.fill();
      ell(c, 18, 10, 30, 22, 0.1); c.fill();
      const fing = [[-14, 22, 34], [-2, 30, 40], [12, 32, 38], [26, 28, 30]];
      for (const [fx, fy, l] of fing) { c.save(); c.translate(fx, fy); c.rotate(0.15); rrect(c, -6, 0, 12, l, 6); c.fill(); c.restore(); }
      c.save(); c.translate(-8, 4); c.rotate(1.1); rrect(c, -6, 0, 12, 30, 6); c.fill(); c.restore();
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(120 - dx * 1.5, 70, 40 + i * 9, Math.PI * 0.9, Math.PI * 1.25); c.stroke(); }
    },
    ninna(c, t) {
      // luna, stelle, culla che dondola, le Z che salgono
      c.fillStyle = rg(c, 140, 54, 10, 90, 'rgba(255,255,255,0.3)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      c.fillStyle = '#f2f2f2'; ell(c, 140, 54, 34, 34); c.fill();
      c.fillStyle = '#000'; ell(c, 156, 44, 30, 30); c.fill();
      for (let i = 0; i < 12; i++) {
        const x = 12 + rnd(i) * 176, y = 10 + rnd(i + 30) * 110, tw = 0.5 + 0.5 * Math.sin(t * 2.5 + i * 1.7), s = 1.5 + tw * 3;
        if (Math.hypot(x - 140, y - 54) < 44) continue;
        c.fillStyle = `rgba(255,255,255,${0.35 + tw * 0.65})`;
        c.beginPath(); c.moveTo(x, y - s * 2); c.lineTo(x + s * 0.5, y - s * 0.5); c.lineTo(x + s * 2, y); c.lineTo(x + s * 0.5, y + s * 0.5); c.lineTo(x, y + s * 2); c.lineTo(x - s * 0.5, y + s * 0.5); c.lineTo(x - s * 2, y); c.lineTo(x - s * 0.5, y - s * 0.5); c.fill();
      }
      // culla
      const a = 0.14 * Math.sin(t * 1.4);
      c.save(); c.translate(90, 222); c.rotate(a);
      c.fillStyle = '#5a5a5a'; c.beginPath(); c.arc(0, -10, 70, 0.15 * Math.PI, 0.85 * Math.PI); c.lineWidth = 6; c.strokeStyle = '#9a9a9a'; c.stroke();
      c.fillStyle = rg(c, -10, -40, 4, 70, '#dcdcdc', '#5a5a5a'); c.beginPath(); c.moveTo(-62, -44); c.quadraticCurveTo(0, 16, 62, -44); c.closePath(); c.fill();
      // bimbo che dorme
      c.fillStyle = rg(c, -26, -50, 2, 20, '#ffffff', '#9a9a9a'); ell(c, -24, -50, 18, 16); c.fill();
      c.strokeStyle = '#333'; c.lineWidth = 2; c.beginPath(); c.arc(-30, -50, 4, 0.2, Math.PI - 0.2); c.moveTo(-14, -50); c.arc(-18, -50, 4, 0.2, Math.PI - 0.2); c.stroke();
      c.fillStyle = '#bdbdbd'; c.beginPath(); c.moveTo(-8, -58); c.quadraticCurveTo(30, -74, 62, -44); c.lineTo(-6, -40); c.fill();
      c.restore();
      // Z
      c.fillStyle = '#fff'; c.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.35 + i / 3) % 1;
        c.globalAlpha = Math.sin(p * Math.PI); c.font = `bold ${14 + p * 26}px monospace`;
        c.fillText('z', 60 + p * 40 + Math.sin(p * 9) * 6, 160 - p * 110);
      }
      c.globalAlpha = 1;
    },
    respiro(c, t) {
      // una sfera di luce che si gonfia e si sgonfia dietro una persona seduta
      const b = 0.5 + 0.5 * Math.sin(t * 1.1), r = 46 + 26 * b;
      for (let k = 0; k < 4; k++) {
        const p = (t * 0.3 + k / 4) % 1;
        c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - p)})`; c.lineWidth = 2;
        ell(c, 100, 104, r + p * 70, r + p * 70); c.stroke();
      }
      c.fillStyle = rg(c, 100, 104, 4, r, 'rgba(255,255,255,1)', 'rgba(120,120,120,0.6)'); ell(c, 100, 104, r, r); c.fill();
      // particelle che entrano ed escono
      c.fillStyle = '#fff';
      for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + t * 0.2, d = r + 14 + 30 * (1 - b) + rnd(i) * 10; ell(c, 100 + Math.cos(a) * d, 104 + Math.sin(a) * d, 1.6, 1.6); c.fill(); }
      // silhouette seduta (scura sulla luce)
      c.fillStyle = '#000';
      ell(c, 100, 112 - b * 3, 17, 19); c.fill();
      c.beginPath(); c.moveTo(70, 240); c.quadraticCurveTo(66, 150 - b * 4, 100, 136 - b * 3); c.quadraticCurveTo(134, 150 - b * 4, 130, 240); c.fill();
      c.beginPath(); c.moveTo(30, 240); c.quadraticCurveTo(40, 196, 100, 204); c.quadraticCurveTo(160, 196, 170, 240); c.fill();
      // orlo di luce sulla figura
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.5; c.beginPath(); c.arc(100, 112 - b * 3, 18, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    },

    /* ---------------- OMBRE ---------------- */
    ombra(c, t) {
      // muro illuminato da una lampada, un'ombra lunga che si muove e sbatte gli occhi
      c.fillStyle = rg(c, 60, 230, 10, 230, '#bdbdbd', '#1a1a1a'); c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 16) line(c, 0, y, W, y, 1, 'rgba(0,0,0,0.25)');
      for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? 0 : 20; x < W; x += 40) line(c, x, y, x, y + 16, 1, 'rgba(0,0,0,0.2)');
      const sw = Math.sin(t * 0.9) * 10;
      c.save(); c.translate(100 + sw, 0);
      c.fillStyle = '#050505';
      c.beginPath(); c.moveTo(-40, 240); c.quadraticCurveTo(-46, 140, -30, 90); c.quadraticCurveTo(-34, 40, 0, 28); c.quadraticCurveTo(34, 40, 30, 90); c.quadraticCurveTo(46, 140, 40, 240); c.fill();
      // braccia lunghe con dita adunche
      for (const s of [-1, 1]) {
        const a = Math.sin(t * 1.3 + (s > 0 ? 1 : 0)) * 0.25;
        c.save(); c.translate(s * 26, 100); c.rotate(s * (1.0 + a));
        c.fillRect(-5, -2, 10, 66);
        for (let f = 0; f < 4; f++) { c.save(); c.translate(-4 + f * 3, 62); c.rotate((f - 1.5) * 0.28); c.fillRect(-1.5, 0, 3, 24 + (f % 2) * 6); c.restore(); }
        c.restore();
      }
      // occhi
      const bl = (t % 3.2) < 0.15 ? 0.15 : 1;
      c.fillStyle = '#fff'; ell(c, -10, 60, 6, 4 * bl, 0.2); c.fill(); ell(c, 10, 60, 6, 4 * bl, -0.2); c.fill();
      c.restore();
    },
    sussurro(c, t) {
      // un grande orecchio e il sussurro che ci entra
      c.fillStyle = rg(c, 130, 120, 10, 110, 'rgba(255,255,255,0.18)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      c.save(); c.translate(132, 120);
      c.fillStyle = rg(c, -10, -20, 10, 90, '#efefef', '#6a6a6a');
      c.beginPath(); c.moveTo(-20, 80); c.bezierCurveTo(-60, 40, -50, -90, 10, -90); c.bezierCurveTo(70, -90, 70, 0, 30, 30); c.bezierCurveTo(10, 46, 20, 80, -20, 80); c.fill();
      c.fillStyle = '#4a4a4a'; c.beginPath(); c.moveTo(-6, 40); c.bezierCurveTo(-30, 10, -20, -62, 12, -62); c.bezierCurveTo(46, -62, 44, -6, 18, 10); c.bezierCurveTo(4, 20, 8, 40, -6, 40); c.fill();
      c.fillStyle = '#9a9a9a'; c.beginPath(); c.moveTo(4, 22); c.bezierCurveTo(-8, 0, 0, -40, 16, -40); c.bezierCurveTo(30, -40, 30, -10, 14, 0); c.fill();
      c.fillStyle = '#111'; ell(c, 6, 4, 10, 14); c.fill();
      c.restore();
      // onde del sussurro
      for (let k = 0; k < 5; k++) {
        const p = (t * 0.5 + k / 5) % 1, x = 10 + p * 110, a = Math.sin(p * Math.PI);
        c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 2.5;
        c.beginPath(); for (let y = -30; y <= 30; y += 3) { const xx = x + Math.sin(y * 0.2 + t * 5) * 3; if (y === -30) c.moveTo(xx, 124 + y * (0.4 + p * 0.6)); else c.lineTo(xx, 124 + y * (0.4 + p * 0.6)); } c.stroke();
      }
      c.fillStyle = '#fff'; c.font = 'bold 20px monospace'; c.textAlign = 'left';
      const p = (t * 0.5) % 1; c.globalAlpha = Math.sin(p * Math.PI); c.fillText('sss', 10 + p * 70, 70 + Math.sin(t * 3) * 4); c.globalAlpha = 1;
    },
    bugia(c, t) {
      // la maschera sorridente scivola giu' e mostra il volto spaventato dietro
      c.fillStyle = rg(c, 100, 110, 10, 120, 'rgba(255,255,255,0.14)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      c.fillStyle = rg(c, 100, 100, 10, 70, '#6a6a6a', '#1e1e1e'); ell(c, 100, 110, 56, 70); c.fill();
      const look = Math.sin(t * 2.4) * 3;
      c.fillStyle = '#f2f2f2'; ell(c, 80, 98, 11, 13); c.fill(); ell(c, 120, 98, 11, 13); c.fill();
      c.fillStyle = '#000'; ell(c, 80 + look, 100, 3, 3); c.fill(); ell(c, 120 + look, 100, 3, 3); c.fill();
      c.strokeStyle = '#bbb'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(86, 146); c.quadraticCurveTo(100, 136, 114, 146); c.stroke();
      c.fillStyle = '#fff'; ell(c, 140, 70 + ((t * 18) % 30), 2.5, 4); c.fill();
      // maschera
      const k = Math.max(0, Math.sin(t * 0.8)), dy = k * k * 74, tilt = 0.25 * k * Math.sin(t * 3);
      c.save(); c.translate(100, 112 + dy); c.rotate(tilt);
      line(c, 40, 30, 70, 120, 4, '#9a9a9a');
      c.fillStyle = rg(c, -16, -24, 6, 80, '#ffffff', '#9a9a9a');
      c.beginPath(); c.moveTo(-54, -40); c.quadraticCurveTo(0, -86, 54, -40); c.quadraticCurveTo(62, 30, 0, 70); c.quadraticCurveTo(-62, 30, -54, -40); c.fill();
      c.fillStyle = '#000';
      c.beginPath(); c.moveTo(-34, -12); c.quadraticCurveTo(-20, -30, -8, -12); c.quadraticCurveTo(-20, -6, -34, -12); c.fill();
      c.beginPath(); c.moveTo(34, -12); c.quadraticCurveTo(20, -30, 8, -12); c.quadraticCurveTo(20, -6, 34, -12); c.fill();
      c.beginPath(); c.moveTo(-28, 22); c.quadraticCurveTo(0, 52, 28, 22); c.quadraticCurveTo(0, 36, -28, 22); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; ell(c, -30, 10, 9, 5); c.fill(); ell(c, 30, 10, 9, 5); c.fill();
      c.restore();
    },
    distrazione(c, t) {
      // spirale ipnotica e un orologio da taschino che oscilla
      c.save(); c.translate(100, 110); c.rotate(-t * 1.6);
      for (let k = 0; k < 2; k++) {
        c.strokeStyle = k ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)'; c.lineWidth = k ? 5 : 9;
        c.beginPath(); for (let a = 0; a < 6 * TAU; a += 0.15) { const r = a * 4.2; const x = Math.cos(a + k * Math.PI) * r, y = Math.sin(a + k * Math.PI) * r; if (a === 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
      }
      c.restore();
      const a = 0.55 * Math.sin(t * 1.9), L = 150, px = 100, py = -6;
      const wx = px + Math.sin(a) * L, wy = py + Math.cos(a) * L;
      c.strokeStyle = '#ddd'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(px, py); c.lineTo(wx, wy - 30); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#eee'; ell(c, wx, wy - 32, 6, 5); c.fill();
      c.fillStyle = rg(c, wx - 8, wy - 8, 2, 30, '#ffffff', '#8a8a8a'); ell(c, wx, wy, 28, 28); c.fill();
      c.fillStyle = '#e8e8e8'; ell(c, wx, wy, 22, 22); c.fill();
      c.strokeStyle = '#333'; c.lineWidth = 1.5; for (let i = 0; i < 12; i++) { const q = i * TAU / 12; c.beginPath(); c.moveTo(wx + Math.cos(q) * 17, wy + Math.sin(q) * 17); c.lineTo(wx + Math.cos(q) * 20, wy + Math.sin(q) * 20); c.stroke(); }
      line(c, wx, wy, wx + Math.cos(t * 4) * 15, wy + Math.sin(t * 4) * 15, 2, '#111');
      line(c, wx, wy, wx + Math.cos(t * 0.5) * 10, wy + Math.sin(t * 0.5) * 10, 3, '#111');
      c.fillStyle = '#fff'; ell(c, wx - 9, wy - 10, 4, 3, -0.6); c.fill();
    },

    /* ---------------- NEGOZIO ---------------- */
    /* ---------------- CARTE NUOVE ---------------- */
    lettera(c, t) {
      // una busta chiusa con la ceralacca, la lettera che prova a uscire e torna dentro
      c.fillStyle = rg(c, 100, 130, 10, 130, 'rgba(255,255,255,0.16)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      const up = 14 + Math.max(0, Math.sin(t * 0.8)) * 30;
      c.save(); c.translate(100, 140); c.rotate(-0.06 + 0.02 * Math.sin(t * 0.5));
      // foglio che sale
      c.fillStyle = '#e6e6e6'; c.fillRect(-58, -40 - up, 116, 90);
      c.strokeStyle = '#7a7a7a'; c.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) { const y = -28 - up + i * 11; c.beginPath(); c.moveTo(-46, y); c.lineTo(46 - (i === 4 ? 40 : rnd(i) * 18), y); c.stroke(); }
      // busta
      c.fillStyle = '#b8b8b8'; c.fillRect(-72, -20, 144, 92);
      c.fillStyle = '#9a9a9a'; c.beginPath(); c.moveTo(-72, 72); c.lineTo(0, 22); c.lineTo(72, 72); c.fill();
      c.fillStyle = '#8a8a8a'; c.beginPath(); c.moveTo(-72, -20); c.lineTo(-72, 72); c.lineTo(-6, 28); c.fill();
      c.beginPath(); c.moveTo(72, -20); c.lineTo(72, 72); c.lineTo(6, 28); c.fill();
      c.fillStyle = '#d0d0d0'; c.beginPath(); c.moveTo(-72, -20); c.lineTo(0, 30); c.lineTo(72, -20); c.fill();
      // ceralacca che pulsa
      const g = 0.6 + 0.4 * Math.sin(t * 2.2);
      c.fillStyle = rg(c, 0, 30, 2, 20, `rgba(255,255,255,${g})`, '#3a3a3a'); ell(c, 0, 30, 16, 15); c.fill();
      c.strokeStyle = '#222'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, 26); c.quadraticCurveTo(0, 20, 6, 26); c.quadraticCurveTo(0, 40, -6, 26); c.stroke();
      c.restore();
      // polvere nella luce
      c.fillStyle = '#fff';
      for (let i = 0; i < 12; i++) { const y = (rnd(i) * 240 - t * (8 + rnd(i + 5) * 10)) % 240; ell(c, 20 + rnd(i + 9) * 160, y < 0 ? y + 240 : y, 1.3, 1.3); c.fill(); }
    },
    urlo(c, t) {
      // un volto di profilo che urla, le onde dell'urlo che si allargano
      const sh = Math.sin(t * 40) * 1.6;
      for (let k = 0; k < 5; k++) {
        const p = (t * 0.7 + k / 5) % 1;
        c.strokeStyle = `rgba(255,255,255,${0.85 * (1 - p)})`; c.lineWidth = 3 - p * 2;
        c.beginPath(); c.arc(92, 132, 20 + p * 110, -0.75, 0.75); c.stroke();
      }
      c.save(); c.translate(sh, 0);
      c.fillStyle = rg(c, 40, 100, 10, 110, '#a8a8a8', '#3a3a3a');
      c.beginPath(); c.moveTo(0, 30); c.bezierCurveTo(50, 20, 86, 50, 82, 92); c.lineTo(94, 108); c.lineTo(84, 114);
      c.lineTo(88, 118); c.lineTo(76, 120); c.lineTo(70, 162); c.lineTo(84, 174); c.bezierCurveTo(70, 200, 40, 206, 0, 214); c.fill();
      // bocca spalancata
      const m = 0.8 + 0.2 * Math.sin(t * 9);
      c.fillStyle = '#050505'; ell(c, 70, 142, 17, 24 * m, 0.15); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; ell(c, 70, 142, 18, 25 * m, 0.15); c.stroke();
      c.fillStyle = '#ffffff'; c.fillRect(60, 120, 18, 4);
      // occhio sbarrato e sopracciglio
      c.fillStyle = '#111'; ell(c, 56, 84, 10, 5, -0.3); c.fill();
      c.fillStyle = '#fff'; ell(c, 58, 84, 3, 3); c.fill();
      c.strokeStyle = '#111'; c.lineWidth = 4; c.beginPath(); c.moveTo(42, 70); c.lineTo(70, 78); c.stroke();
      // capelli
      c.fillStyle = '#2a2a2a'; c.beginPath(); c.moveTo(0, 20); c.quadraticCurveTo(40, 0, 70, 40); c.quadraticCurveTo(30, 30, 0, 60); c.fill();
      c.restore();
    },
    promessa(c, t) {
      // due braccia che salgono dal basso e si stringono i mignoli; dove si toccano nasce una luce
      const p = 0.5 + 0.5 * Math.sin(t * 1.4);
      for (let k = 0; k < 3; k++) { const q = (t * 0.4 + k / 3) % 1; c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - q)})`; c.lineWidth = 2.5; ell(c, 100, 92, 14 + q * 80, 14 + q * 80); c.stroke(); }
      const arm = (s) => {
        c.save(); c.translate(100, 0); c.scale(s, 1);
        // avambraccio
        c.fillStyle = '#8a8a8a'; c.beginPath(); c.moveTo(-100, 240); c.lineTo(-58, 240); c.lineTo(-22, 132); c.lineTo(-52, 120); c.fill();
        // pugno
        c.fillStyle = '#d4d4d4'; rrect(c, -58, 96, 40, 44, 14); c.fill();
        c.strokeStyle = '#5a5a5a'; c.lineWidth = 2;
        for (let f = 0; f < 3; f++) { c.beginPath(); c.moveTo(-54, 106 + f * 10); c.lineTo(-24, 106 + f * 10); c.stroke(); }
        // mignolo che si aggancia
        c.strokeStyle = '#f2f2f2'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-24, 100); c.quadraticCurveTo(-8, 78, 4, 92); c.stroke();
        c.restore();
      };
      arm(1); arm(-1);
      c.fillStyle = rg(c, 100, 90, 1, 26 + p * 12, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'); ell(c, 100, 90, 40, 40); c.fill();
      // scintille
      c.fillStyle = '#fff';
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * 0.7, d = 30 + 10 * Math.sin(t * 2 + i); ell(c, 100 + Math.cos(a) * d, 90 + Math.sin(a) * d, 1.8, 1.8); c.fill(); }
    },
    silenzio(c, t) {
      // la meta' bassa di un volto, un dito sulle labbra; tutto si calma
      c.fillStyle = rg(c, 100, 130, 10, 130, '#8a8a8a', '#0a0a0a'); ell(c, 100, 120, 90, 130); c.fill();
      c.fillStyle = '#000'; c.fillRect(0, 0, W, 40);
      // naso
      c.fillStyle = '#5a5a5a'; c.beginPath(); c.moveTo(92, 40); c.quadraticCurveTo(86, 86, 92, 92); c.quadraticCurveTo(100, 98, 108, 92); c.lineTo(104, 40); c.fill();
      // labbra
      c.fillStyle = '#c8c8c8'; c.beginPath(); c.moveTo(66, 132); c.quadraticCurveTo(100, 118, 134, 132); c.quadraticCurveTo(100, 150, 66, 132); c.fill();
      c.strokeStyle = '#333'; c.lineWidth = 2; c.beginPath(); c.moveTo(68, 132); c.quadraticCurveTo(100, 136, 132, 132); c.stroke();
      // dito
      const d = Math.sin(t * 0.8) * 2;
      c.fillStyle = rg(c, 100, 120, 4, 60, '#ffffff', '#9a9a9a');
      rrect(c, 90, 84 + d, 20, 120, 10); c.fill();
      c.fillStyle = '#7a7a7a'; rrect(c, 93, 88 + d, 14, 12, 5); c.fill();
      c.fillStyle = rg(c, 100, 230, 10, 60, '#bdbdbd', '#4a4a4a'); rrect(c, 70, 190 + d, 60, 60, 20); c.fill();
      // onde che si spengono
      for (let k = 0; k < 3; k++) {
        const p = (t * 0.35 + k / 3) % 1;
        c.strokeStyle = `rgba(255,255,255,${0.5 * (1 - p)})`; c.lineWidth = 2;
        for (const s of [-1, 1]) { c.beginPath(); c.arc(100, 132, 50 + p * 60, s > 0 ? -0.5 : Math.PI - 0.5, s > 0 ? 0.5 : Math.PI + 0.5); c.stroke(); }
      }
    },
    specchio(c, t) {
      // uno specchio a mano: dentro, un occhio che ti guarda e sbatte le palpebre
      c.save(); c.translate(100, 104); c.rotate(0.12 * Math.sin(t * 0.6));
      c.fillStyle = '#6a6a6a'; rrect(c, -9, 70, 18, 80, 8); c.fill();
      c.fillStyle = '#9a9a9a'; ell(c, 0, 0, 64, 82); c.fill();
      c.fillStyle = '#3a3a3a'; ell(c, 0, 0, 56, 74); c.fill();
      c.save(); ell(c, 0, 0, 54, 72); c.clip();
      c.fillStyle = rg(c, -10, -10, 4, 90, '#7a7a7a', '#1a1a1a'); c.fillRect(-60, -80, 120, 160);
      const bl = (t % 3.6) < 0.18 ? 0.1 : 1;
      c.fillStyle = '#dcdcdc'; ell(c, 0, 0, 36, 18 * bl); c.fill();
      if (bl > 0.5) {
        const gx = Math.sin(t * 0.9) * 8;
        c.fillStyle = '#5a5a5a'; ell(c, gx, 0, 13, 13); c.fill();
        c.fillStyle = '#000'; ell(c, gx, 0, 6, 6); c.fill();
        c.fillStyle = '#fff'; ell(c, gx + 4, -4, 2.5, 2.5); c.fill();
      }
      // riflesso che passa
      const sx = ((t * 40) % 220) - 110;
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(sx - 10, -80); c.lineTo(sx + 8, -80); c.lineTo(sx + 38, 80); c.lineTo(sx + 20, 80); c.fill();
      c.restore();
      c.strokeStyle = '#d8d8d8'; c.lineWidth = 3; ell(c, 0, 0, 60, 78); c.stroke();
      c.restore();
    },
    eco(c, t) {
      // una carta e le sue copie che rimbalzano ai lati, sempre piu' sbiadite, come un'eco
      const beat = (t * 0.8) % 1;
      for (let k = 3; k >= 1; k--) {
        const ph = Math.max(0, Math.sin((beat - k * 0.12) * Math.PI));
        const a = (1 - k * 0.27) * (0.35 + 0.65 * ph);
        c.globalAlpha = a;
        for (const s of [-1, 1]) {
          const x = 100 + s * (k * 30 + ph * 6) - 26, y = 64 + k * 8;
          c.strokeStyle = '#dcdcdc'; c.lineWidth = 3; rrect(c, x, y, 52, 74, 7); c.stroke();
          c.fillStyle = '#9a9a9a'; ell(c, x + 26, y + 34, 10, 6); c.fill();
        }
      }
      c.globalAlpha = 1;
      // la carta vera al centro
      c.fillStyle = '#1a1a1a'; rrect(c, 66, 52, 68, 96, 9); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 4; rrect(c, 66, 52, 68, 96, 9); c.stroke();
      c.fillStyle = '#eee'; ell(c, 100, 98, 20, 11); c.fill();
      c.fillStyle = '#000'; ell(c, 100, 98, 7, 7); c.fill();
      // onde sotto
      for (let k = 0; k < 4; k++) {
        const q = (t * 0.5 + k / 4) % 1;
        c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; c.lineWidth = 2.5;
        ell(c, 100, 196, 16 + q * 90, (16 + q * 90) * 0.28); c.stroke();
      }
    },

    riposo(c, t) {
      // una tazza calda: il vapore sale e disegna un cuore
      c.fillStyle = rg(c, 100, 170, 10, 120, 'rgba(255,255,255,0.22)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      c.fillStyle = '#5a5a5a'; ell(c, 100, 214, 76, 14); c.fill();
      c.fillStyle = '#9a9a9a'; ell(c, 100, 210, 66, 10); c.fill();
      c.fillStyle = rg(c, 80, 160, 6, 70, '#f4f4f4', '#7a7a7a');
      c.beginPath(); c.moveTo(52, 140); c.lineTo(148, 140); c.quadraticCurveTo(146, 206, 100, 208); c.quadraticCurveTo(54, 206, 52, 140); c.fill();
      c.strokeStyle = '#d8d8d8'; c.lineWidth = 9; c.beginPath(); c.arc(150, 166, 16, -1.2, 1.3); c.stroke();
      c.fillStyle = '#3a3a3a'; ell(c, 100, 140, 48, 8); c.fill();
      c.fillStyle = '#6a6a6a'; ell(c, 100, 141, 40, 5); c.fill();
      // vapore
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.35 + k / 3) % 1;
        c.strokeStyle = `rgba(255,255,255,${Math.sin(ph * Math.PI) * 0.8})`; c.lineWidth = 4;
        c.beginPath();
        for (let y = 0; y < 50; y += 3) { const x = 80 + k * 20 + Math.sin(y * 0.15 + t * 2 + k) * 8; const yy = 130 - ph * 40 - y; if (y === 0) c.moveTo(x, yy); else c.lineTo(x, yy); }
        c.stroke();
      }
      // cuore che pulsa nel vapore
      const b = 1 + 0.12 * Math.sin(t * 3), hx = 100, hy = 52;
      c.save(); c.translate(hx, hy); c.scale(b, b);
      c.fillStyle = rg(c, -6, -6, 2, 30, '#ffffff', '#9a9a9a');
      c.beginPath(); c.moveTo(0, 22); c.bezierCurveTo(-34, 0, -26, -28, 0, -12); c.bezierCurveTo(26, -28, 34, 0, 0, 22); c.fill();
      c.restore();
    },
    dimentica(c, t) {
      // una carta che si sbriciola in polvere e vola via
      const ph = (t * 0.3) % 1;
      c.save(); c.translate(100, 120); c.rotate(-0.08);
      c.fillStyle = '#2e2e2e'; rrect(c, -50, -74, 100, 148, 8); c.fill();
      c.fillStyle = rg(c, -10, -20, 6, 90, '#e6e6e6', '#8a8a8a'); rrect(c, -44, -68, 88, 136, 6); c.fill();
      c.strokeStyle = '#5a5a5a'; c.lineWidth = 2; ell(c, 0, -10, 22, 26); c.stroke();
      for (let i = 0; i < 3; i++) line(c, -26, 34 + i * 10, 26 - i * 10, 34 + i * 10, 2, '#5a5a5a');
      c.restore();
      // la parte destra si sbriciola: maschera nera che avanza
      const edge = 150 - ph * 110;
      c.fillStyle = '#000';
      c.beginPath(); c.moveTo(edge, 0);
      for (let y = 0; y <= H; y += 8) c.lineTo(edge + (rnd(y) - 0.5) * 18, y);
      c.lineTo(W, H); c.lineTo(W, 0); c.fill();
      // polvere
      c.fillStyle = '#fff';
      for (let i = 0; i < 40; i++) {
        const q = (ph * 1.6 + rnd(i)) % 1, y0 = 50 + rnd(i + 50) * 140;
        const x = edge + q * 90 + Math.sin(t * 2 + i) * 4, y = y0 - q * 60;
        if (x < W) { c.globalAlpha = 1 - q; ell(c, x, y, 1.8, 1.8); c.fill(); }
      }
      c.globalAlpha = 1;
    },
    rimescola(c, t) {
      // tre carte che girano una sull'altra
      for (let i = 0; i < 3; i++) {
        const a = t * 1.2 + i * TAU / 3, x = 100 + Math.cos(a) * 46, y = 120 + Math.sin(a) * 22, z = Math.sin(a);
        c.save(); c.translate(x, y); c.rotate(Math.cos(a) * 0.35);
        const sh = Math.round(120 + 110 * (z * 0.5 + 0.5));
        c.fillStyle = '#1a1a1a'; rrect(c, -36, -54, 72, 108, 7); c.fill();
        c.fillStyle = `rgb(${sh},${sh},${sh})`; rrect(c, -32, -50, 64, 100, 5); c.fill();
        c.strokeStyle = '#333'; c.lineWidth = 2; c.beginPath(); c.moveTo(-18, 0); c.quadraticCurveTo(0, -16, 18, 0); c.quadraticCurveTo(0, 16, -18, 0); c.stroke();
        c.fillStyle = '#222'; ell(c, 0, 0, 5, 5); c.fill();
        c.restore();
      }
      // frecce del giro
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3;
      c.beginPath(); c.arc(100, 120, 88, t * 1.2, t * 1.2 + 1.4); c.stroke();
      c.beginPath(); c.arc(100, 120, 88, t * 1.2 + Math.PI, t * 1.2 + Math.PI + 1.4); c.stroke();
    },

    /* ---------------- DORSO ---------------- */
    dorso(c, t) {
      c.fillStyle = rg(c, 100, 120, 10, 120, 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + t * 0.2; line(c, 100 + Math.cos(a) * 72, 120 + Math.sin(a) * 72, 100 + Math.cos(a) * 92, 120 + Math.sin(a) * 92, 2, '#777'); }
      c.save(); c.beginPath(); c.moveTo(24, 120); c.quadraticCurveTo(100, 50, 176, 120); c.quadraticCurveTo(100, 190, 24, 120); c.clip();
      c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, W, H);
      c.fillStyle = rg(c, 100, 120, 4, 34, '#9a9a9a', '#3a3a3a'); ell(c, 100, 120, 32, 32); c.fill();
      c.fillStyle = '#000'; ell(c, 100, 120, 14, 14); c.fill();
      c.fillStyle = '#fff'; ell(c, 90, 110, 5, 5); c.fill();
      c.restore();
      c.strokeStyle = '#eee'; c.lineWidth = 3; c.beginPath(); c.moveTo(24, 120); c.quadraticCurveTo(100, 50, 176, 120); c.quadraticCurveTo(100, 190, 24, 120); c.stroke();
    }
  };

  /* ---------- Da disegno a caratteri colorati ---------- */
  const RAMP = " .'`,:;-~=+*ixcoaOX0%#&8@$";
  const ESC = { '<': '&lt;', '>': '&gt;', '&': '&amp;' };
  let cv = null;
  let ctx = null;
  function canvas() {
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      ctx = cv.getContext('2d', { willReadFrequently: true });
    }
    return ctx;
  }
  // ogni cella: un po' di media e un po' del punto piu' chiaro, cosi' le linee sottili non spariscono
  function grid(data, cols, rows) {
    const out = [];
    const all = [];
    const cw = W / cols;
    const ch = H / rows;
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let q = 0; q < cols; q++) {
        let s = 0;
        let n = 0;
        let mx = 0;
        for (let y = Math.floor(r * ch); y < Math.min(H, (r + 1) * ch); y++) {
          for (let x = Math.floor(q * cw); x < Math.min(W, (q + 1) * cw); x++) {
            const i = (y * W + x) * 4;
            const l = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
            s += l;
            if (l > mx) mx = l;
            n++;
          }
        }
        const v = (0.72 * s / n + 0.28 * mx) / 255;
        row.push(v);
        all.push(v);
      }
      out.push(row);
    }
    // contrasto: dal piu' scuro al 97esimo percentile (un riflesso da solo non schiaccia il resto)
    all.sort((a, b) => a - b);
    const lo = all[Math.floor(all.length * 0.02)];
    const hi = all[Math.floor(all.length * 0.995)];
    const k = 1 / Math.max(0.2, hi - lo);
    return out.map((r) => r.map((v) => { const u = Math.min(1, Math.max(0, (v - lo) * k)); return u < 0.07 ? 0 : Math.pow(u, 1.25); }));
  }
  // dalle ombre nel colore della famiglia fino alle luci bianche; i colori vicini si uniscono
  // sui contorni netti usa caratteri che seguono la linea ( / \\ | - _ ), come l'occhio
  function edgeChar(g, r, q, v) {
    if (r < 1 || q < 1 || r >= g.length - 1 || q >= g[0].length - 1 || v < 0.15 || v > 0.7) return null;
    const a = g[r - 1];
    const b = g[r];
    const d = g[r + 1];
    const gx = (a[q + 1] + 2 * b[q + 1] + d[q + 1] - a[q - 1] - 2 * b[q - 1] - d[q - 1]) * 0.25 * 1.8;
    const gy = (d[q - 1] + 2 * d[q] + d[q + 1] - a[q - 1] - 2 * a[q] - a[q + 1]) * 0.25;
    if (Math.hypot(gx, gy) < 0.62) return null;
    let tx = -gy;
    let ty = gx;
    if (ty < 0 || (ty === 0 && tx < 0)) { tx = -tx; ty = -ty; }
    const ang = Math.atan2(ty, tx);
    if (ang < 0.39 || ang > 2.75) return gy > 0 ? '_' : '-';
    if (ang < 1.18) return '\\';
    if (ang < 1.96) return '|';
    return '/';
  }
  function toHtml(g, rgb) {
    return g.map((r, ri) => {
      let html = '';
      let cur = '';
      let run = '';
      r.forEach((v, qi) => {
        let ch = RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
        if (ch === ' ') { run += ' '; return; }
        ch = edgeChar(g, ri, qi, v) || ch;
        const lv = Math.round(v * 10) / 10;
        const k = Math.pow(lv, 1.2);
        const w = Math.max(0, lv - 0.65) / 0.35;
        const col = rgb.map((x) => Math.round(x * (0.3 + 0.7 * k) * (1 - w) + 255 * w)).join(',');
        if (col !== cur) {
          if (run) html += cur ? `<i style="color:rgb(${cur})">${run}</i>` : run;
          cur = col;
          run = '';
        }
        run += ESC[ch] || ch;
      });
      if (run) html += cur ? `<i style="color:rgb(${cur})">${run}</i>` : run;
      return html;
    }).join('\n');
  }
  /* ---------------- CARTE NUMERO: la cifra grande che respira, con un motivo della famiglia ---------------- */
  const NUMRX = /^([crav])([2-9])$/;
  let numCtx = null;
  function numLayer() {
    if (!numCtx) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; numCtx = cv.getContext('2d'); }
    return numCtx;
  }
  function numDraw(id) {
    const m = NUMRX.exec(id);
    const fam = m[1];
    const n = m[2];
    return function (c, t) {
      // motivo di fondo, tenue
      c.save();
      if (fam === 'c') { // Ricordi: cerchi come una vecchia foto che sbiadisce
        for (let k = 0; k < 4; k++) { c.strokeStyle = `rgba(255,255,255,${0.10 - k * 0.02})`; c.lineWidth = 3; ell(c, 100, 120, 60 + k * 18 + 4 * Math.sin(t * 0.8 + k), 74 + k * 18); c.stroke(); }
      } else if (fam === 'r') { // Ferite: tagli che pulsano
        for (let k = 0; k < 5; k++) { const y = 40 + k * 40 + 6 * Math.sin(t + k); line(c, 10, y, 190, y - 30, 2, `rgba(255,255,255,${0.08 + 0.05 * Math.sin(t * 2 + k)})`); }
      } else if (fam === 'a') { // Conforti: un alone caldo che respira
        c.fillStyle = rg(c, 100, 120, 10, 110 + 8 * Math.sin(t * 0.9), 'rgba(255,255,255,0.22)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, W, H);
      } else { // Ombre: fumo che sale
        for (let k = 0; k < 6; k++) { const x = 20 + k * 32; const y = 230 - ((t * 22 + k * 37) % 230); c.fillStyle = 'rgba(255,255,255,0.07)'; ell(c, x + 8 * Math.sin(t + k), y, 16, 26); c.fill(); }
      }
      c.restore();
      // la cifra: disegnata a parte, cosi' il riflesso resta solo sulla cifra
      const bob = 3 * Math.sin(t * 1.3);
      const o = numLayer();
      o.clearRect(0, 0, W, H);
      o.save();
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      o.font = 'bold 196px Georgia, "Times New Roman", serif';
      o.lineWidth = 10;
      o.strokeStyle = '#2a2a2a';
      o.strokeText(n, 100, 128 + bob);
      const g = o.createLinearGradient(0, 30, 0, 220);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#cfcfcf'); g.addColorStop(1, '#7a7a7a');
      o.fillStyle = g;
      o.fillText(n, 100, 128 + bob);
      o.globalCompositeOperation = 'source-atop';
      const sx = ((t * 40) % 320) - 60;
      o.fillStyle = 'rgba(255,255,255,0.55)';
      o.beginPath(); o.moveTo(sx, 0); o.lineTo(sx + 26, 0); o.lineTo(sx - 34, H); o.lineTo(sx - 60, H); o.fill();
      o.restore();
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(o.canvas, 0, 0);
      c.restore();
    };
  }
  const drawOf = (id) => DRAW[id] || (NUMRX.test(id) ? numDraw(id) : DRAW.dorso);

  const cache = new Map();
  function html(id, t, cols, rows, rgb) {
    const key = `${id}|${t.toFixed(2)}|${cols}|${rows}|${rgb}`;
    if (cache.has(key)) return cache.get(key);
    if (cache.size > 200) cache.clear();
    const c = canvas();
    bg(c);
    drawOf(id)(c, t);
    bg2(c);
    const data = c.getImageData(0, 0, W, H).data;
    const out = toHtml(grid(data, cols, rows), rgb);
    cache.set(key, out);
    return out;
  }
  function bg2(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.setLineDash([]); }
  function draw(id, c, t) { bg(c); drawOf(id)(c, t); bg2(c); }

  window.CarteArte = { W, H, draw, html, ids: Object.keys(DRAW) };
})();
