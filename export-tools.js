/* ==========================================================================
   LO SGUARDO — Strumenti di esportazione senza librerie esterne
   - encodeGIF: GIF89a animata (palette a 256 colori, compressione LZW)
   - makeQuantizer: riduce i colori di un fotogramma a una palette condivisa
   - makeZip: archivio ZIP non compresso (per il pacchetto dello sfondo)
   ========================================================================== */
(function () {
  'use strict';

  // ---------------------------------------------------------------- scrittura binaria
  class Bytes {
    constructor(size = 1 << 20) { this.buf = new Uint8Array(size); this.n = 0; }
    grow(k) {
      if (this.n + k <= this.buf.length) return;
      let size = this.buf.length * 2;
      while (size < this.n + k) size *= 2;
      const nb = new Uint8Array(size);
      nb.set(this.buf.subarray(0, this.n));
      this.buf = nb;
    }
    u8(v) { this.grow(1); this.buf[this.n++] = v & 255; }
    u16(v) { this.u8(v); this.u8(v >> 8); }
    u32(v) { this.u16(v & 0xffff); this.u16((v >>> 16) & 0xffff); }
    str(s) { for (let i = 0; i < s.length; i++) this.u8(s.charCodeAt(i)); }
    bytes(a) { this.grow(a.length); this.buf.set(a, this.n); this.n += a.length; }
    result() { return this.buf.slice(0, this.n); }
  }

  // ---------------------------------------------------------------- palette condivisa
  // I canali vengono arrotondati a 5 bit: meno sfumature diverse, palette piu' stabile.
  function makeQuantizer(bg) {
    const pal = [bg.slice()];
    const map = new Map();
    function index(r, g, b) {
      r &= 0xf8; g &= 0xf8; b &= 0xf8;
      const key = (r << 16) | (g << 8) | b;
      let i = map.get(key);
      if (i !== undefined) return i;
      if (pal.length < 256) {
        pal.push([r, g, b]);
        i = pal.length - 1;
      } else {
        let bd = Infinity;
        i = 0;
        for (let k = 0; k < 256; k++) {
          const p = pal[k];
          const d = (p[0] - r) * (p[0] - r) + (p[1] - g) * (p[1] - g) + (p[2] - b) * (p[2] - b);
          if (d < bd) { bd = d; i = k; }
        }
      }
      map.set(key, i);
      return i;
    }
    // Converte un ImageData in indici della palette
    function frame(imageData) {
      const d = imageData.data;
      const outIdx = new Uint8Array(d.length / 4);
      for (let p = 0, q = 0; p < d.length; p += 4, q++) outIdx[q] = index(d[p], d[p + 1], d[p + 2]);
      return outIdx;
    }
    return { pal, frame };
  }

  // ---------------------------------------------------------------- LZW per GIF
  function lzw(out, pixels, minCode) {
    out.u8(minCode);
    const clear = 1 << minCode;
    const eoi = clear + 1;
    let codeSize = minCode + 1;
    let next = eoi + 1;
    let dict = new Map();
    let acc = 0;
    let bits = 0;
    const block = new Uint8Array(255);
    let bl = 0;
    const flushBlock = () => {
      if (!bl) return;
      out.u8(bl);
      out.bytes(block.subarray(0, bl));
      bl = 0;
    };
    const emit = (code) => {
      acc |= code << bits;
      bits += codeSize;
      while (bits >= 8) {
        block[bl++] = acc & 255;
        if (bl === 255) flushBlock();
        acc >>>= 8;
        bits -= 8;
      }
    };
    emit(clear);
    let prefix = pixels[0];
    for (let i = 1; i < pixels.length; i++) {
      const k = pixels[i];
      const key = prefix * 256 + k;
      const v = dict.get(key);
      if (v !== undefined) { prefix = v; continue; }
      emit(prefix);
      if (next === 4096) {
        emit(clear);
        dict = new Map();
        codeSize = minCode + 1;
        next = eoi + 1;
      } else {
        if (next >= (1 << codeSize)) codeSize++;
        dict.set(key, next++);
      }
      prefix = k;
    }
    emit(prefix);
    emit(eoi);
    if (bits > 0) block[bl++] = acc & 255;
    flushBlock();
    out.u8(0);
  }

  // frames: array di Uint8Array (indici), palette: array di [r,g,b], delay in centesimi di secondo
  async function encodeGIF(w, h, frames, palette, delayCs, onProgress) {
    const out = new Bytes(w * h * frames.length / 3 + 4096);
    out.str('GIF89a');
    out.u16(w);
    out.u16(h);
    out.u8(0xf7); // palette globale di 256 colori
    out.u8(0);
    out.u8(0);
    for (let i = 0; i < 256; i++) {
      const c = palette[i] || [0, 0, 0];
      out.u8(c[0]); out.u8(c[1]); out.u8(c[2]);
    }
    // ripetizione infinita
    out.u8(0x21); out.u8(0xff); out.u8(11); out.str('NETSCAPE2.0'); out.u8(3); out.u8(1); out.u16(0); out.u8(0);
    for (let f = 0; f < frames.length; f++) {
      out.u8(0x21); out.u8(0xf9); out.u8(4); out.u8(0); out.u16(delayCs); out.u8(0); out.u8(0);
      out.u8(0x2c); out.u16(0); out.u16(0); out.u16(w); out.u16(h); out.u8(0);
      lzw(out, frames[f], 8);
      if (onProgress) onProgress((f + 1) / frames.length);
      await new Promise((r) => setTimeout(r, 0)); // lascia respirare la pagina
    }
    out.u8(0x3b);
    return new Blob([out.result()], { type: 'image/gif' });
  }

  // ---------------------------------------------------------------- ZIP (senza compressione)
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(a) {
    let c = 0xffffffff;
    for (let i = 0; i < a.length; i++) c = CRC_TABLE[(c ^ a[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // files: [{ name, data: Uint8Array | string }]
  function makeZip(files) {
    const enc = new TextEncoder();
    const out = new Bytes();
    const central = [];
    for (const f of files) {
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const name = enc.encode(f.name);
      const crc = crc32(data);
      const offset = out.n;
      out.u32(0x04034b50); out.u16(20); out.u16(0x0800); out.u16(0); out.u16(0); out.u16(0x21);
      out.u32(crc); out.u32(data.length); out.u32(data.length); out.u16(name.length); out.u16(0);
      out.bytes(name);
      out.bytes(data);
      central.push({ name, crc, size: data.length, offset });
    }
    const cdStart = out.n;
    for (const c of central) {
      out.u32(0x02014b50); out.u16(20); out.u16(20); out.u16(0x0800); out.u16(0); out.u16(0); out.u16(0x21);
      out.u32(c.crc); out.u32(c.size); out.u32(c.size); out.u16(c.name.length); out.u16(0); out.u16(0);
      out.u16(0); out.u16(0); out.u32(0); out.u32(c.offset);
      out.bytes(c.name);
    }
    const cdSize = out.n - cdStart;
    out.u32(0x06054b50); out.u16(0); out.u16(0); out.u16(central.length); out.u16(central.length);
    out.u32(cdSize); out.u32(cdStart); out.u16(0);
    return new Blob([out.result()], { type: 'application/zip' });
  }

  window.SguardoExport = { encodeGIF, makeQuantizer, makeZip, crc32 };
})();
