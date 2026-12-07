/* ==========================================================================
   ATELIER ASCII — Motore di Conversione Luminanza + Contorni Direzionali
   ========================================================================== */

(function () {
  'use strict';

  const CHARSETS = {
    // Rampa calibrata a 68 livelli per incisione chiaroscurale ricca
    engraving: " .'`^\",:;Il!i~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    editorial: " .:-=+*#%@",
    braille:   " ⠁⠃⠇⠏⠟⠿⣿",
    blocks:    " ░▒▓█",
    // Solo cifre, ordinate per densità visiva: il riflesso resta "numerico"
    cyber:     " ·:1742356908"
  };

  // Pre-compila array di glifi raw e HTML-safe per evitare escaping runtime
  const COMPILED_SETS = {};
  for (const [key, str] of Object.entries(CHARSETS)) {
    const glyphs = Array.from(str);
    const htmlGlyphs = glyphs.map((ch) => {
      if (ch === '&') return '&amp;';
      if (ch === '<') return '&lt;';
      if (ch === '>') return '&gt;';
      return ch;
    });
    COMPILED_SETS[key] = { raw: glyphs, html: htmlGlyphs, len: glyphs.length };
  }

  // Matrice ordinata Bayer 4x4 normalizzata in [-0.5, +0.5]
  const BAYER_4X4 = new Float32Array([
     0 / 16 - 0.5,  8 / 16 - 0.5,  2 / 16 - 0.5, 10 / 16 - 0.5,
    12 / 16 - 0.5,  4 / 16 - 0.5, 14 / 16 - 0.5,  6 / 16 - 0.5,
     3 / 16 - 0.5, 11 / 16 - 0.5,  1 / 16 - 0.5,  9 / 16 - 0.5,
    15 / 16 - 0.5,  7 / 16 - 0.5, 13 / 16 - 0.5,  5 / 16 - 0.5
  ]);

  class AsciiEngine {
    constructor() {
      this.cols = 140;
      this.rows = 56;
      this.cellAspect = 0.56; // larghezza / altezza cella carattere
      this.lum = new Float32Array(this.cols * this.rows);
      this.pal = new Uint8Array(this.cols * this.rows);
      this.ovr = new Uint16Array(this.cols * this.rows);
      this.lastPlainText = '';
    }

    resize(cols, rows, cellAspect) {
      this.cols = cols;
      this.rows = rows;
      if (cellAspect) this.cellAspect = cellAspect;
      const total = cols * rows;
      if (this.lum.length !== total) {
        this.lum = new Float32Array(total);
        this.pal = new Uint8Array(total);
        this.ovr = new Uint16Array(total);
      }
    }

    clear() {
      this.lum.fill(0);
      this.pal.fill(0);
      this.ovr.fill(0);
    }

    clearOverrides() {
      this.ovr.fill(0);
    }

    worldToCell(wx, wy, fitScale = 1.0) {
      const worldHalfW = (this.cols * this.cellAspect) / this.rows;
      const col = Math.round(((wx * fitScale) / (2.0 * worldHalfW) + 0.5) * this.cols - 0.5);
      const row = Math.round((0.5 - (wy * fitScale) / 2.0) * this.rows - 0.5);
      return [col, row];
    }

    stampChar(col, row, ch, palIdx = 14) {
      if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return;
      const idx = row * this.cols + col;
      this.ovr[idx] = ch.charCodeAt(0);
      this.pal[idx] = palIdx & 31;
    }

    stampText(col, row, text, palIdx = 14) {
      if (row < 0 || row >= this.rows) return;
      for (let i = 0; i < text.length; i++) {
        const c = col + i;
        if (c >= 0 && c < this.cols) {
          const idx = row * this.cols + c;
          this.ovr[idx] = text.charCodeAt(i);
          this.pal[idx] = palIdx & 31;
        }
      }
    }

    /**
     * Converte i buffer (lum, pal) in testo ASCII puro e, se richiesto,
     * in HTML con run di colore compattate (<b class="pX">...</b>).
     */
    render(options) {
      const {
        charset = 'engraving',
        contrast = 1.05,
        edges = true,
        dither = false,
        ditherStrength = 1.25, // ampiezza della mezzatinta in livelli di glifo
        invert = false,
        colored = true
      } = options;

      const set = COMPILED_SETS[charset] || COMPILED_SETS.engraving;
      const rawArr = set.raw;
      const htmlArr = set.html;
      const maxIdx = set.len - 1;

      const cols = this.cols;
      const rows = this.rows;
      const lum = this.lum;
      const pal = this.pal;
      const ovr = this.ovr;
      const invAspect = 1.0 / Math.max(0.35, this.cellAspect);

      // Soglia gradiente Sobel per sostituzione glifo direzionale
      const useDirectional = edges && charset !== 'blocks' && charset !== 'braille';
      const edgeThreshold = 0.34;

      const plainLines = new Array(rows);
      const htmlLines = colored ? new Array(rows) : null;

      for (let y = 0; y < rows; y++) {
        const rowOff = y * cols;
        const bayerY = (y & 3) << 2;
        let plainRow = '';
        let htmlRow = '';
        let activePal = -1;

        const yInBounds = useDirectional && y > 0 && y < rows - 1;

        for (let x = 0; x < cols; x++) {
          const idx = rowOff + x;
          let v = lum[idx];

          // Applica contrasto centrato con curva morbida sulle alte luci
          if (v > 0) {
            v = Math.pow(Math.min(1, Math.max(0, v)), 1.0 / contrast);
            v = (v - 0.5) * (0.85 + 0.15 * contrast) + 0.5;
          }

          if (dither && v > 0.015 && v < 0.985) {
            const b = BAYER_4X4[bayerY + (x & 3)];
            v += b * (ditherStrength / set.len);
          }

          if (invert) {
            v = 1.0 - v;
          }

          v = v < 0 ? 0 : v > 1 ? 1 : v;

          let chRaw = ' ';
          let chHtml = ' ';
          const ovrCode = ovr[idx];

          if (ovrCode !== 0) {
            chRaw = String.fromCharCode(ovrCode);
            chHtml = chRaw === '&' ? '&amp;' : chRaw === '<' ? '&lt;' : chRaw === '>' ? '&gt;' : chRaw;
          } else if (v > 0.022) {
            let dirChar = null;

            if (yInBounds && x > 0 && x < cols - 1 && v > 0.06 && v < 0.91) {
              const nw = lum[idx - cols - 1];
              const n  = lum[idx - cols];
              const ne = lum[idx - cols + 1];
              const w  = lum[idx - 1];
              const e  = lum[idx + 1];
              const sw = lum[idx + cols - 1];
              const s  = lum[idx + cols];
              const se = lum[idx + cols + 1];

              // Gradiente Sobel corretto per il rapporto d'aspetto della cella
              const gx = ((ne + 2 * e + se) - (nw + 2 * w + sw)) * invAspect * 0.25;
              const gy = ((sw + 2 * s + se) - (nw + 2 * n + ne)) * 0.25;
              const mag = Math.hypot(gx, gy);

              if (mag > edgeThreshold) {
                // Vettore tangente in coordinate schermo (x destra, y basso)
                let tx = -gy;
                let ty = gx;
                if (ty < 0 || (ty === 0 && tx < 0)) {
                  tx = -tx;
                  ty = -ty;
                }
                const angle = Math.atan2(ty, tx); // in [0, PI)
                if (angle < 0.3927 || angle > 2.7489) {
                  dirChar = v > 0.55 ? '=' : (gy > 0 ? '_' : '-');
                } else if (angle < 1.1781) {
                  dirChar = '\\';
                } else if (angle < 1.9635) {
                  dirChar = '|';
                } else {
                  dirChar = '/';
                }
              }
            }

            if (dirChar !== null) {
              chRaw = dirChar;
              chHtml = dirChar;
            } else {
              const gIdx = Math.min(maxIdx, Math.max(0, Math.round(v * maxIdx)));
              chRaw = rawArr[gIdx];
              chHtml = htmlArr[gIdx];
            }
          }

          plainRow += chRaw;

          if (colored) {
            if (chHtml === ' ') {
              htmlRow += ' ';
            } else {
              const p = pal[idx] & 31;
              if (p !== activePal) {
                if (activePal !== -1) htmlRow += '</b>';
                htmlRow += '<b class="p' + p + '">';
                activePal = p;
              }
              htmlRow += chHtml;
            }
          }
        }

        if (colored && activePal !== -1) {
          htmlRow += '</b>';
        }

        plainLines[y] = plainRow;
        if (colored) {
          htmlLines[y] = htmlRow;
        }
      }

      this.lastPlainText = plainLines.join('\n');
      return {
        plain: this.lastPlainText,
        html: colored ? htmlLines.join('\n') : null
      };
    }
  }

  window.AsciiAtelier = window.AsciiAtelier || {};
  window.AsciiAtelier.AsciiEngine = AsciiEngine;
})();
