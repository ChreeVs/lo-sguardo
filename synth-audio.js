/* ==========================================================================
   ATELIER ASCII — Sintetizzatore Drone Sci-Fi Procedurale (Web Audio API)
   Modula intonazione, filtro, formanti, pan e transienti in base allo sguardo,
   alla dilatazione pupillare, alla morfologia, all'umore e ai battiti di ciglia.
   ========================================================================== */

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  class EyeSynth {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.volume = 0.55;

      // Nodi principali
      this.masterGain = null;
      this.dryGain = null;
      this.wetGain = null;
      this.convolver = null;
      this.panner = null;
      this.lowpass = null;
      this.formant = null;
      this.formantGain = null;

      // Voci oscillatori continui
      this.subOsc = null;
      this.oscA = null;
      this.oscB = null;
      this.oscHarm = null;
      this.harmGain = null;
      this.fmOsc = null;
      this.fmGain = null;

      this.baseFreq = 98.0; // Sol2 profondo cinematografico
      this.lastSaccadeSpeed = 0;
      this.lastChirpAt = 0;
    }

    /**
     * Genera una risposta all'impulso stereo sintetica per un riverbero spaziale denso
     */
    _createSpaceImpulse(ctx, duration = 2.8, decay = 2.6) {
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = ctx.createBuffer(2, length, rate);

      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const env = Math.pow(1 - t, decay) * (1 - Math.exp(-i / (rate * 0.015)));
          const white = Math.random() * 2 - 1;
          // Morbido smorzamento alte frequenze nella coda del riverbero
          lp = lp * 0.72 + white * 0.28;
          data[i] = lp * env * 0.55;
        }
      }
      return impulse;
    }

    _initGraph() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master + Riverbero Convolver
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(ctx.destination);

      this.convolver = ctx.createConvolver();
      this.convolver.buffer = this._createSpaceImpulse(ctx, 2.9, 2.5);

      this.dryGain = ctx.createGain();
      this.dryGain.gain.value = 0.62;
      this.wetGain = ctx.createGain();
      this.wetGain.gain.value = 0.58;

      this.dryGain.connect(this.masterGain);
      this.convolver.connect(this.wetGain);
      this.wetGain.connect(this.masterGain);

      // Panner spaziale legato alla coordinata orizzontale dello sguardo
      this.panner = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      this.panner.connect(this.dryGain);
      this.panner.connect(this.convolver);

      // Filtro Lowpass principale (controllato da pupilla + palpebra)
      this.lowpass = ctx.createBiquadFilter();
      this.lowpass.type = 'lowpass';
      this.lowpass.frequency.value = 520;
      this.lowpass.Q.value = 4.2;
      this.lowpass.connect(this.panner);

      // Filtro Formante parallelo (controllato dallo sguardo verticale)
      this.formant = ctx.createBiquadFilter();
      this.formant.type = 'bandpass';
      this.formant.frequency.value = 780;
      this.formant.Q.value = 5.5;

      this.formantGain = ctx.createGain();
      this.formantGain.gain.value = 0.28;
      this.formant.connect(this.formantGain);
      this.formantGain.connect(this.panner);

      // Sommatore voci
      const voiceBus = ctx.createGain();
      voiceBus.gain.value = 0.24;
      voiceBus.connect(this.lowpass);
      voiceBus.connect(this.formant);

      // 1. Sub-bass sinusoidale (-1 ottava)
      this.subOsc = ctx.createOscillator();
      this.subOsc.type = 'sine';
      this.subOsc.frequency.value = this.baseFreq * 0.5;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.85;
      this.subOsc.connect(subGain);
      subGain.connect(voiceBus);

      // 2. Coppia Sawtooth detunata calda (stile analogico sci-fi)
      this.oscA = ctx.createOscillator();
      this.oscA.type = 'sawtooth';
      this.oscA.frequency.value = this.baseFreq;
      this.oscA.detune.value = -8;

      this.oscB = ctx.createOscillator();
      this.oscB.type = 'sawtooth';
      this.oscB.frequency.value = this.baseFreq;
      this.oscB.detune.value = 9;

      this.oscA.connect(voiceBus);
      this.oscB.connect(voiceBus);

      // 3. Voce armonica variabile (intervallo dipende da umore/morfologia)
      this.oscHarm = ctx.createOscillator();
      this.oscHarm.type = 'triangle';
      this.oscHarm.frequency.value = this.baseFreq * 1.498;
      this.harmGain = ctx.createGain();
      this.harmGain.gain.value = 0.45;
      this.oscHarm.connect(this.harmGain);
      this.harmGain.connect(voiceBus);

      // 4. Modulatore FM per texture rettile (ringhio metallico) o bionica (scanner)
      this.fmOsc = ctx.createOscillator();
      this.fmOsc.type = 'sine';
      this.fmOsc.frequency.value = this.baseFreq * 2.0;
      this.fmGain = ctx.createGain();
      this.fmGain.gain.value = 0; // attivo soprattutto su rettile/bionico/allarmato
      this.fmOsc.connect(this.fmGain);
      this.fmGain.connect(this.oscA.frequency);
      this.fmGain.connect(this.oscB.frequency);

      const now = ctx.currentTime;
      this.subOsc.start(now);
      this.oscA.start(now);
      this.oscB.start(now);
      this.oscHarm.start(now);
      this.fmOsc.start(now);
    }

    async toggle(forceState) {
      this._initGraph();
      if (!this.ctx) return false;

      const next = typeof forceState === 'boolean' ? forceState : !this.enabled;
      this.enabled = next;

      if (this.enabled) {
        if (this.ctx.state === 'suspended') {
          await this.ctx.resume();
        }
        this.masterGain.gain.setTargetAtTime(this.volume * 0.55, this.ctx.currentTime, 0.18);
      } else {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      }
      return this.enabled;
    }

    setVolume(val) {
      this.volume = clamp(val, 0, 1);
      if (this.ctx && this.enabled) {
        this.masterGain.gain.setTargetAtTime(this.volume * 0.55, this.ctx.currentTime, 0.08);
      }
    }

    /**
     * Aggiorna in tempo reale i parametri del sintetizzatore in base allo stato dell'occhio
     */
    updateFromEye(eyeState) {
      if (!this.ctx || !this.enabled) return;

      const now = this.ctx.currentTime;
      const {
        gx = 0,
        gy = 0,
        speed = 0,
        pupil = 0.4,
        blink = 0,
        morph = 'human',
        mood = 'alert'
      } = eyeState;

      // Fondamentale e intervallo armonico in base a umore e morfologia
      let rootBase = 98.0; // G2
      let harmRatio = 1.4983; // Quinta giusta (Vigile)
      let resonance = 4.2;
      let fmDepth = 2.0;
      let fmRatio = 2.0;

      if (mood === 'sleepy') {
        rootBase = 73.42; // D2 profondo e ipnotico
        harmRatio = 1.3348; // Quarta sospesa morbida
        resonance = 2.8;
      } else if (mood === 'alarmed') {
        rootBase = 116.54; // Bb2 teso
        harmRatio = 1.4142; // Tritono sci-fi inquietante
        resonance = 8.2;
        fmDepth = 18.0;
      } else if (mood === 'melancholic') {
        rootBase = 87.31; // F2 caldo malinconico (stile Blade Runner)
        harmRatio = 1.1892; // Terza minore struggente
        resonance = 3.8;
      }

      if (morph === 'reptile') {
        fmDepth += 22.0;
        fmRatio = 1.5;
        resonance = Math.max(resonance, 6.5);
      } else if (morph === 'bionic') {
        fmDepth += 32.0;
        fmRatio = 3.005; // Armoniche cristalline digitali
        harmRatio = mood === 'alarmed' ? 1.4142 : 1.6818;
      }

      // Intonazione modulata dallo sguardo X (glide fluido) + lieve pitch bend su movimento rapido
      const semitoneShift = gx * 4.5 + gy * 1.8;
      const freq = rootBase * Math.pow(2, semitoneShift / 12);

      this.subOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
      this.oscA.frequency.setTargetAtTime(freq, now, 0.06);
      this.oscB.frequency.setTargetAtTime(freq, now, 0.06);
      this.oscHarm.frequency.setTargetAtTime(freq * harmRatio, now, 0.08);
      this.fmOsc.frequency.setTargetAtTime(freq * fmRatio, now, 0.06);
      this.fmGain.gain.setTargetAtTime(fmDepth + speed * 25, now, 0.07);

      // Filtro Lowpass: la dilatazione pupillare apre lo spettro armonico; il battito ciglia lo attutisce!
      const pupilNorm = clamp((pupil - 0.18) / 0.48, 0, 1);
      const openCutoff = 190 + Math.pow(pupilNorm, 1.45) * 2150 + Math.min(600, speed * 320);
      const muffledCutoff = openCutoff * (1.0 - 0.78 * blink);

      this.lowpass.frequency.setTargetAtTime(Math.max(95, muffledCutoff), now, 0.035);
      this.lowpass.Q.setTargetAtTime(resonance, now, 0.08);

      // Filtro Formante vocale legato all'altezza dello sguardo Y
      const vowelFreq = clamp(720 + gy * 950 + pupilNorm * 280, 300, 2200);
      this.formant.frequency.setTargetAtTime(vowelFreq, now, 0.05);

      // Panning stereofonico segue la direzione orizzontale dello sguardo
      if (this.panner.pan) {
        this.panner.pan.setTargetAtTime(clamp(gx * 1.45, -0.88, 0.88), now, 0.05);
      }

      // Micro-chirp telemetrico in modalità Bionico durante scatti rapidi dello sguardo
      if (morph === 'bionic' && speed > 1.35 && now - this.lastChirpAt > 0.22) {
        this.lastChirpAt = now;
        this.playBionicChirp(gx);
      }
    }

    /**
     * Suono tattile del battito di palpebra (organico o servo-ottico bionico)
     */
    playBlinkSound(morph = 'human') {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      if (morph === 'bionic') {
        // Servo-otturatore meccanico sci-fi
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1480, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.075);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.16);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(this.volume * 0.13, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);

        osc.connect(gain);
        gain.connect(this.panner);
        osc.start(now);
        osc.stop(now + 0.19);
      } else {
        // Soffio vellutato + impulso grave morbido
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(morph === 'reptile' ? 165 : 125, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.13);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(this.volume * 0.16, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);

        osc.connect(gain);
        gain.connect(this.panner);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    }

    /**
     * Breve impulso telemetrico aggancio bersaglio (modalità Bionico)
     */
    playBionicChirp(gx = 0) {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const f0 = 1750 + gx * 350;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.setValueAtTime(f0 * 1.25, now + 0.032);

      gain.gain.setValueAtTime(this.volume * 0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.075);

      osc.connect(gain);
      gain.connect(this.convolver);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    /**
     * Nota cristallina riverberata quando una lacrima si stacca e scende
     */
    playTearDropSound() {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1046.5, now); // C6 cristallino
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.55); // G5

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.volume * 0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.95);

      osc.connect(gain);
      gain.connect(this.convolver);
      gain.connect(this.dryGain);
      osc.start(now);
      osc.stop(now + 1.0);
    }
  }

  window.AsciiAtelier = window.AsciiAtelier || {};
  window.AsciiAtelier.EyeSynth = EyeSynth;
})();
