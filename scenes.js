/* ==========================================================================
   ATELIER ASCII — Opere Procedurali & Anatomia 3D dell'Occhio Vivente
   ========================================================================== */

(function () {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  /* ========================================================================
     OPERA 01 — L'OCCHIO VIVENTE
     Morfologie (Umano, Rettile, Bionico HUD), Stati Emotivi & Lacrime ASCII
     ======================================================================== */
  class EyeScene {
    constructor() {
      this.gx = 0;
      this.gy = 0;
      this.prevGx = 0;
      this.prevGy = 0;
      this.gazeSpeed = 0;

      // Sguardo autonomo (saccadi + fissazioni)
      this.autoTargetX = 0;
      this.autoTargetY = 0;
      this.nextSaccadeAt = 1.6;

      // Battito palpebre
      this.blinkPhase = -1;
      this.blinkDuration = 0.26;
      this.nextBlinkAt = 2.8;
      this.pendingDoubleBlink = false;

      // Riflesso pupillare dinamico
      this.pupilCurrent = 0.40;
      this.flashReflex = 0;
      this.postBlinkDilate = 0;

      // Pesi continui di morphing morfologico (somma = 1)
      this.wHuman = 1.0;
      this.wReptile = 0.0;
      this.wBionic = 0.0;

      // Parametri posturali ed espressivi interpolati per gli stati d'animo
      this.lidOpenMult = 1.0;
      this.lidDroopTop = 0.0;
      this.lidSadTilt = 0.0;
      this.meniscusBoost = 0.0;
      // Sollevamento palpebra inferiore (sguardo "sorridente"); 0 = invariato
      this.lidLowerRaise = 0.0;

      // Sistema fisico lacrime ASCII
      this.tears = [];
      this.nextAutoTearAt = 3.2;

      // Callback sonori opzionali collegati da app.js
      this.onBlink = null;
      this.onTearDetach = null;
    }

    triggerBlink(doubleBlink = false, withFlash = false, customDuration = null) {
      this.blinkPhase = 0;
      this.blinkDuration = customDuration || (0.25 + Math.random() * 0.05);
      this.pendingDoubleBlink = doubleBlink;
      if (withFlash) {
        this.flashReflex = 0.12;
      }
      if (typeof this.onBlink === 'function') {
        this.onBlink();
      }
    }

    triggerTear() {
      if (this.tears.length >= 3) return;
      this.tears.push({
        age: 0,
        x0: -0.14 + (Math.random() - 0.5) * 0.24,
        dropY: 0,
        vy: 0,
        detached: false
      });
    }

    getAudioState(config) {
      return {
        gx: this.gx,
        gy: this.gy,
        speed: this.gazeSpeed,
        pupil: this.pupilCurrent,
        blink: this.getBlinkAmount(),
        morph: (config && config.eyeMorph) || 'human',
        mood: (config && config.eyeMood) || 'alert'
      };
    }

    update(dt, t, pointer, config) {
      const morph = (config && config.eyeMorph) || 'human';
      const mood = (config && config.eyeMood) || 'alert';

      // 1. Interpolazione fluida dei pesi morfologici
      const mAlpha = 1 - Math.exp(-5.5 * dt);
      this.wHuman   += ((morph === 'human'   ? 1 : 0) - this.wHuman)   * mAlpha;
      this.wReptile += ((morph === 'reptile' ? 1 : 0) - this.wReptile) * mAlpha;
      this.wBionic  += ((morph === 'bionic'  ? 1 : 0) - this.wBionic)  * mAlpha;

      // 2. Parametri target in base allo stato d'animo
      let targetOpenMult = 1.0;
      let targetDroop = 0.0;
      let targetSadTilt = 0.0;
      let targetMeniscus = 0.0;
      let stiffness = 15.0;
      let tremorAmp = 0.006;
      let pupilMoodOffset = 0.0;
      let baseBlinkDur = 0.26;

      if (mood === 'sleepy') {
        targetOpenMult = 0.62;
        targetDroop = 0.21;
        stiffness = 3.4;
        tremorAmp = 0.003;
        pupilMoodOffset = -0.05;
        baseBlinkDur = 0.66;
      } else if (mood === 'alarmed') {
        targetOpenMult = 1.28;
        targetDroop = -0.085; // Scleral show superiore tipico dell'allarme
        stiffness = 28.0;
        tremorAmp = 0.017;
        pupilMoodOffset = -0.07 + 0.05 * Math.sin(t * 9.0);
        baseBlinkDur = 0.17;
      } else if (mood === 'melancholic') {
        targetOpenMult = 0.88;
        targetDroop = 0.065;
        targetSadTilt = 0.095; // Inclinazione dolente del canto mediale
        targetMeniscus = 1.0;
        stiffness = 6.5;
        tremorAmp = 0.008;
        pupilMoodOffset = 0.07;
        baseBlinkDur = 0.42;
      }

      const eAlpha = 1 - Math.exp(-4.5 * dt);
      this.lidOpenMult   += (targetOpenMult - this.lidOpenMult)   * eAlpha;
      this.lidDroopTop   += (targetDroop    - this.lidDroopTop)   * eAlpha;
      this.lidSadTilt    += (targetSadTilt  - this.lidSadTilt)    * eAlpha;
      this.meniscusBoost += (targetMeniscus - this.meniscusBoost) * eAlpha;

      // Generazione periodica lacrime nello stato Malinconico
      if (mood === 'melancholic') {
        if (t >= this.nextAutoTearAt) {
          this.triggerTear();
          this.nextAutoTearAt = t + 4.8 + Math.random() * 2.5;
        }
      } else {
        this.nextAutoTearAt = Math.max(this.nextAutoTearAt, t + 1.2);
      }

      // 3. Aggiornamento fisica delle lacrime attive
      for (let i = this.tears.length - 1; i >= 0; i--) {
        const tear = this.tears[i];
        tear.age += dt;
        if (tear.age >= 1.05) {
          if (!tear.detached) {
            tear.detached = true;
            if (typeof this.onTearDetach === 'function') {
              this.onTearDetach();
            }
          }
          tear.vy = Math.min(0.55, tear.vy + 0.46 * dt);
          tear.dropY += tear.vy * dt;
        }
        if (tear.dropY > 1.25 || tear.age > 5.0) {
          this.tears.splice(i, 1);
        }
      }

      // 4. Ciclo battito ciglia adattato all'umore
      if (this.blinkPhase >= 0) {
        this.blinkPhase += dt / this.blinkDuration;
        if (this.blinkPhase >= 1) {
          this.blinkPhase = -1;
          this.postBlinkDilate = 0.055;
          if (this.pendingDoubleBlink) {
            this.pendingDoubleBlink = false;
            this.nextBlinkAt = t + 0.14;
          } else {
            const minWait = mood === 'sleepy' ? 1.8 : mood === 'alarmed' ? 1.5 : 2.6;
            const spanWait = mood === 'sleepy' ? 2.2 : mood === 'alarmed' ? 2.0 : 3.8;
            this.nextBlinkAt = t + minWait + Math.random() * spanWait;
          }
        }
      } else if (t >= this.nextBlinkAt) {
        const dbl = mood === 'alarmed' ? Math.random() < 0.35 : Math.random() < 0.16;
        this.triggerBlink(dbl, false, baseBlinkDur);
      }

      // Decadimento riflessi pupillari
      this.flashReflex *= Math.exp(-dt * 3.2);
      this.postBlinkDilate *= Math.exp(-dt * 2.6);

      // 5. Selezione bersaglio sguardo: cursore vs saccadi autonome
      const pointerFresh = pointer.active && (t - pointer.lastMove < 4.5);
      let tx = 0;
      let ty = 0;

      if (config.gazeMode === 'cursor' && pointerFresh) {
        tx = clamp(pointer.nx * 0.56, -0.52, 0.52);
        ty = clamp(-pointer.ny * 0.38, -0.33, 0.33);
      } else {
        if (t >= this.nextSaccadeAt) {
          const prevX = this.autoTargetX;
          const prevY = this.autoTargetY;
          if (Math.random() < 0.30) {
            this.autoTargetX = (Math.random() - 0.5) * 0.06;
            this.autoTargetY = mood === 'sleepy' ? -0.10 : (Math.random() - 0.5) * 0.05;
          } else {
            const rangeX = mood === 'alarmed' ? 0.52 : 0.45;
            const rangeY = mood === 'sleepy' ? 0.15 : 0.26;
            this.autoTargetX = (Math.random() * 2 - 1) * rangeX;
            this.autoTargetY = (Math.random() * 2 - 1) * rangeY - (mood === 'melancholic' ? 0.07 : 0);
          }
          const jump = Math.hypot(this.autoTargetX - prevX, this.autoTargetY - prevY);
          if (jump > 0.38 && this.blinkPhase < 0 && Math.random() < 0.32) {
            this.triggerBlink(false, false, baseBlinkDur);
          }
          const holdMin = mood === 'alarmed' ? 0.38 : mood === 'sleepy' ? 1.6 : 0.85;
          const holdSpan = mood === 'alarmed' ? 0.85 : 2.3;
          this.nextSaccadeAt = t + holdMin + Math.random() * holdSpan;
        }
        tx = this.autoTargetX;
        ty = this.autoTargetY;
      }

      // Tremore fisiologico / adrenalina / dondolio sonnolento
      tx += tremorAmp * Math.sin(t * (mood === 'alarmed' ? 19.3 : 7.3)) + tremorAmp * 0.6 * Math.cos(t * 13.1);
      ty += tremorAmp * Math.cos(t * (mood === 'alarmed' ? 17.1 : 6.1));
      if (mood === 'sleepy') {
        ty -= 0.06 + 0.04 * Math.sin(t * 1.1);
      }

      // Inseguimento fluido smorzato e misura velocità angolare dello sguardo (per audio!)
      this.prevGx = this.gx;
      this.prevGy = this.gy;
      const alpha = 1 - Math.exp(-stiffness * dt);
      this.gx += (tx - this.gx) * alpha;
      this.gy += (ty - this.gy) * alpha;

      const instSpeed = Math.hypot(this.gx - this.prevGx, this.gy - this.prevGy) / Math.max(0.001, dt);
      this.gazeSpeed = this.gazeSpeed * 0.82 + instSpeed * 0.18;

      // Pupilla reattiva
      const gazeCenterProximity = 1.0 - clamp(Math.hypot(this.gx, this.gy) * 1.4, 0, 1);
      const hippus = 0.014 * Math.sin(t * 1.7) + 0.007 * Math.cos(t * 3.1);
      const targetPupil = clamp(
        config.pupilSize + pupilMoodOffset + hippus + this.postBlinkDilate - this.flashReflex - gazeCenterProximity * 0.02,
        0.16,
        0.68
      );
      this.pupilCurrent += (targetPupil - this.pupilCurrent) * (1 - Math.exp(-8 * dt));
    }

    getBlinkAmount() {
      const p = this.blinkPhase;
      if (p < 0) return 0;
      if (p < 0.30) {
        const u = p / 0.30;
        return u * u * (3 - 2 * u);
      }
      if (p < 0.40) {
        return 1.0;
      }
      const u = (p - 0.40) / 0.60;
      return Math.pow(1 - u, 2.2);
    }

    _evalLowerLidAt(xNorm, gy, b) {
      const clampedX = clamp(xNorm, -1, 1);
      const dome = Math.max(0, 1 - clampedX * clampedX);
      const medialBeak = clampedX < -0.70
        ? 0.045 * Math.sin(((clampedX + 0.70) / -0.30) * Math.PI)
        : 0;
      const yLoOpen = (-0.345 * Math.pow(dome, 0.86) * (0.85 + 0.15 * this.lidOpenMult) + this.lidLowerRaise * Math.pow(dome, 0.9))
        + 0.034 * clampedX + gy * 0.11 - medialBeak;
      const yClosed = -0.105 * Math.pow(dome, 0.80) + 0.015 * clampedX + gy * 0.08;
      return yClosed + (yLoOpen - yClosed) * (1 - b * 0.84);
    }

    render(engine, t, pointer, config) {
      const cols = engine.cols;
      const rows = engine.rows;
      const lumBuf = engine.lum;
      const palBuf = engine.pal;

      const worldHalfW = (cols * engine.cellAspect) / rows;
      const fitScale = Math.min(1.0, worldHalfW / 1.24) * (this.fitMul || 1);

      const b = this.getBlinkAmount();
      const gx = this.gx;
      const gy = this.gy;
      const gz = Math.sqrt(Math.max(0.12, 1 - gx * gx - gy * gy));

      // Base ortonormale dello sguardo 3D: Right, Up, Gaze
      const rLen = Math.hypot(gz, gx) || 1;
      const rx = gz / rLen;
      const ry = 0;
      const rz = -gx / rLen;

      const ux = ry * gz - rz * gy;
      const uy = rz * gx - rx * gz;
      const uz = rx * gy - ry * gx;

      const rIris = 0.415;
      const rPupil = rIris * this.pupilCurrent;
      const rEye = 0.82;
      const eyeHalfW = 0.96;

      // Parametri fessura verticale rettile/felina
      const hSlit = rIris * 0.87;
      const wSlit = rIris * (0.042 + 0.62 * Math.pow(this.pupilCurrent, 1.85));

      // Onda di scansione laser per modalità Bionico
      const scanWaveY = Math.sin(t * 2.05) * 0.56;

      // Pre-calcola posizione mondo delle lacrime attive
      const activeTears = this.tears.map((tear) => {
        const yBase = this._evalLowerLidAt(tear.x0 / eyeHalfW, gy, b);
        const swell = smoothstep(0, 1.05, tear.age);
        const meander = tear.detached ? -0.035 * Math.sin(tear.dropY * 5.0) : 0;
        const wx = tear.x0 + meander;
        const wy = yBase + 0.012 - 0.024 * swell - tear.dropY;
        return {
          wx,
          wy,
          yBase,
          swell,
          detached: tear.detached,
          dropY: tear.dropY
        };
      });

      for (let row = 0; row < rows; row++) {
        const yScreen = (0.5 - (row + 0.5) / rows) * 2.0 / fitScale;
        const rowOff = row * cols;

        for (let col = 0; col < cols; col++) {
          const uScreen = (((col + 0.5) / cols) - 0.5) * 2.0 * worldHalfW / fitScale;
          const idx = rowOff + col;

          const x = uScreen / eyeHalfW;
          const absX = Math.abs(x);

          // Controlla eventuale scia/goccia di lacrima anche sotto l'orbita inferiore
          const orbitDist = Math.hypot(uScreen * 0.78, (yScreen - 0.03) * 1.26);
          const inTearCorridor = activeTears.length > 0 && Math.abs(uScreen + 0.14) < 0.35 && yScreen < 0.1 && yScreen > -1.35;

          if (orbitDist > 1.22 && !inTearCorridor) {
            lumBuf[idx] = 0;
            palBuf[idx] = 0;
            continue;
          }
          const vignette = smoothstep(1.20, 0.48, orbitDist);

          let yUp = 0;
          let yLo = 0;
          const clampedX = clamp(x, -1.08, 1.08);
          const dome = Math.max(0, 1 - clampedX * clampedX);

          // Inclinazione espressiva (es. dolore/malinconia solleva il lato mediale interno)
          const sadCurve = this.lidSadTilt * (-clampedX * 0.65 + 0.25);

          // Piega palpebrale superiore
          const creaseDome = Math.max(0, 1 - (clampedX * 0.89) * (clampedX * 0.89));
          const yCrease = 0.60 * Math.pow(creaseDome, 0.74) + 0.055 - 0.022 * clampedX + gy * 0.09 + sadCurve * 0.85;

          if (absX < 1.0) {
            const medialBeak = x < -0.70
              ? 0.045 * Math.sin(((x + 0.70) / -0.30) * Math.PI)
              : 0;

            const yUpOpen = (0.435 * Math.pow(dome, 0.76) * this.lidOpenMult - this.lidDroopTop * Math.pow(dome, 0.5))
              - 0.025 * x + gy * 0.23 - medialBeak * 0.35 + sadCurve;
            const yLoOpen = (-0.345 * Math.pow(dome, 0.86) * (0.85 + 0.15 * this.lidOpenMult) + this.lidLowerRaise * Math.pow(dome, 0.9))
              + 0.034 * x + gy * 0.11 - medialBeak;
            const yClosed = -0.105 * Math.pow(dome, 0.80) + 0.015 * x + gy * 0.08;

            yUp = yClosed + (yUpOpen - yClosed) * (1 - b);
            yLo = yClosed + (yLoOpen - yClosed) * (1 - b * 0.84);
          }

          const insideAperture = absX < 0.995 && (yUp - yLo > 0.012) && yScreen > yLo && yScreen < yUp;
          let lum = 0;
          let pal = 0;

          if (insideAperture) {
            // 1. Caruncola lacrimale & plica semilunare
            if (x < -0.78) {
              const tCar = (x + 0.995) / 0.215;
              const carWave = 0.5 + 0.5 * Math.cos((yScreen - (yUp + yLo) * 0.5) * 14.0);
              const specDot = Math.exp(-Math.pow((x + 0.88) * 28, 2) - Math.pow((yScreen - (yUp + yLo) * 0.52) * 28, 2));
              const plicaShadow = smoothstep(0.75, 1.0, tCar) * 0.22;
              lum = clamp((0.13 + 0.11 * carWave - plicaShadow * 0.6) + specDot * 0.3, 0.04, 0.6);
              pal = specDot > 0.5 ? 7 : 15;
            } else {
              // 2. Intersezione sfera oculare 3D
              const sx = uScreen - 0.035;
              const sy = yScreen;
              const r2 = sx * sx + sy * sy;
              const sz = Math.sqrt(Math.max(0.015, rEye * rEye - r2));
              const nx = sx / rEye;
              const ny = sy / rEye;
              const nz = sz / rEye;

              const ix = nx * rx + ny * ry + nz * rz;
              const iy = nx * ux + ny * uy + nz * uz;
              const iz = nx * gx + ny * gy + nz * gz;
              const rho = iz > 0 ? Math.hypot(ix, iy) : 2.0;

              const lidAO = smoothstep(0.0, 0.145, yUp - yScreen);
              const cornerAO = smoothstep(0.0, 0.20, 1.0 - absX);

              if (rho < rIris) {
                // Metrica pupillare ibrida: circolare (Umano/Bionico) <-> fessura verticale (Rettile)
                const dRound = rho / Math.max(0.02, rPupil);
                const vyNorm = iy / hSlit;
                const halfWAtY = Math.max(0.005, wSlit * Math.max(0, 1 - vyNorm * vyNorm));
                const dSlit = Math.abs(iy) >= hSlit
                  ? (1.0 + (Math.abs(iy) - hSlit) * 14.0)
                  : (Math.abs(ix) / halfWAtY);

                const dPupil = dRound * (1 - this.wReptile) + dSlit * this.wReptile;

                if (dPupil < 1.0) {
                  // Interno pupilla + orletto pupillare + eventuale sensore ottico Bionico
                  const ruff = smoothstep(0.82, 1.0, dPupil);
                  lum = ruff * (0.26 + 0.18 * this.wReptile) * (0.4 + 0.6 * lidAO);
                  pal = ruff > 0.38 ? 12 : 0;

                  if (this.wBionic > 0.05) {
                    const coreGlow = Math.exp(-Math.pow(rho * 26, 2));
                    const innerRing = Math.exp(-Math.pow((rho - rPupil * 0.55) * 48, 2)) * 0.45;
                    const bioSensor = (coreGlow * 0.88 + innerRing) * this.wBionic;
                    if (bioSensor > lum) {
                      lum = bioSensor;
                      pal = coreGlow > 0.45 ? 14 : 15;
                    }
                  }
                } else {
                  // Stroma dell'iride: organico + rettile + lame ottiche bioniche
                  const trRound = (rho - rPupil) / Math.max(0.04, rIris - rPupil);
                  const trSlit = clamp((rho - Math.min(rho, halfWAtY)) / Math.max(0.05, rIris - halfWAtY), 0, 1);
                  const tr = clamp(trRound * (1 - this.wReptile * 0.65) + trSlit * (this.wReptile * 0.65), 0, 1);
                  const theta = Math.atan2(iy, ix);

                  const f1 = Math.sin(theta * 28 + 0.38 * Math.sin(theta * 6 + tr * 2.8));
                  const f2 = Math.cos(theta * 48 - 0.30 * Math.cos(theta * 10 - tr * 3.8));
                  const f3 = Math.sin(theta * 16 + tr * 4.5);

                  const cryptWave = 0.5 + 0.5 * Math.sin(theta * 11 + 1.1 * Math.sin(tr * 7.5));
                  const crypt = Math.pow(cryptWave, 3.4) * Math.exp(-Math.pow((tr - 0.52) * 4.5, 2));

                  const colPos = 0.31 + 0.042 * Math.sin(theta * 11) + 0.022 * Math.cos(theta * 19);
                  const collarette = Math.exp(-Math.pow((tr - colPos) * 9.0, 2));
                  const limbal = 1.0 - 0.86 * smoothstep(0.80, 0.98, tr);
                  const caustic = 0.72 + 0.46 * clamp(ix * 0.88 - iy * 0.92 + 0.24, -0.30, 0.95);

                  let stroma = 0.48 + 0.20 * f1 + 0.13 * f2 + 0.07 * f3 + 0.32 * collarette - 0.24 * crypt;

                  // Lame meccaniche diaframma + anelli telemetrici in modalità Bionico
                  if (this.wBionic > 0.02) {
                    const bladeAngle = theta * 8 + tr * 3.6 * (1.25 - this.pupilCurrent);
                    const bladeEdge = Math.exp(-Math.pow(Math.sin(bladeAngle) * 4.5, 2));
                    const techRings = (Math.abs(tr - 0.34) < 0.028 || Math.abs(tr - 0.68) < 0.024) ? 0.42 : 0;
                    const bioStroma = 0.34 + 0.44 * bladeEdge + techRings;
                    stroma = stroma * (1 - this.wBionic * 0.78) + bioStroma * (this.wBionic * 0.78);
                  }

                  // Texture screziata dorata/rettile vicino alla fessura
                  if (this.wReptile > 0.02) {
                    const veinGold = Math.pow(0.5 + 0.5 * Math.cos(theta * 20 + Math.sin(tr * 12) * 2.0), 3.0) * 0.28;
                    stroma += veinGold * this.wReptile;
                  }

                  lum = stroma * caustic * limbal * (0.42 + 0.58 * lidAO);

                  if (tr > 0.85) {
                    pal = 8;
                  } else if ((collarette > 0.48 && tr < 0.44) || (this.wReptile > 0.5 && dPupil < 1.35 && lum > 0.52)) {
                    pal = 12;
                  } else if (lum > 0.62) {
                    pal = 11;
                  } else if (lum > 0.36) {
                    pal = 10;
                  } else {
                    pal = 9;
                  }
                }
              } else {
                // --- SCLERA & MENISCO LACRIMALE ---
                const limbalSoft = smoothstep(rIris, rIris + 0.028, rho);
                const ndotl = Math.max(0.14, nx * -0.30 + ny * 0.36 + nz * 0.88);

                let vein = 0;
                if (rho > 0.57) {
                  const vWave = Math.abs(Math.sin(iy * 24 + 0.75 * Math.sin(ix * 17)));
                  if (vWave < 0.085) {
                    vein = (0.085 - vWave) * 1.6 * smoothstep(0.57, 0.74, rho);
                  }
                }

                // Griglia sferica sottile sulla sclera bionica; ombra ambrata esterna su rettile
                const bioGrid = this.wBionic > 0.05
                  ? (Math.abs(Math.sin(ix * 22)) < 0.06 || Math.abs(Math.sin(iy * 22)) < 0.06 ? 0.14 * this.wBionic : 0)
                  : 0;
                const reptileDarkSclera = 1.0 - 0.32 * this.wReptile * smoothstep(rIris, 0.78, rho);

                // Menisco lacrimale inferiore (più gonfio e brillante in stato malinconico o pre-lacrima)
                const extraWet = this.meniscusBoost + (activeTears.length > 0 ? 0.75 : 0);
                const meniscusWidth = 46 - 18 * clamp(extraWet, 0, 1.4);
                const meniscus = Math.exp(-Math.pow((yScreen - yLo) * meniscusWidth, 2)) * (0.26 + 0.32 * extraWet);

                lum = (0.17 + 0.67 * ndotl)
                  * (0.30 + 0.70 * lidAO)
                  * (0.42 + 0.58 * cornerAO)
                  * (0.35 + 0.65 * limbalSoft)
                  * reptileDarkSclera
                  - vein - bioGrid + meniscus;

                if (meniscus > 0.32) {
                  pal = 13;
                } else if (vein > 0.045) {
                  pal = 15;
                } else if (this.wBionic > 0.55 && bioGrid > 0.04) {
                  pal = 9;
                } else if (lum > 0.60) {
                  pal = 7;
                } else if (lum > 0.36) {
                  pal = 6;
                } else {
                  pal = 5;
                }
              }

              // 3. Onda laser di scansione orizzontale (modalità Bionico)
              if (this.wBionic > 0.08) {
                const dScan = Math.abs(yScreen - scanWaveY);
                if (dScan < 0.022) {
                  const laser = (1 - dScan / 0.022) * 0.65 * this.wBionic;
                  lum = Math.max(lum, laser + 0.25);
                  pal = laser > 0.35 ? 12 : 11;
                }
              }

              // 4. Riflessi Speculari Corneali
              if (yUp - yScreen > 0.014) {
                const corneaBulge = smoothstep(0.50, 0.30, rho);
                const cnx = nx + gx * 0.26 * corneaBulge;
                const cny = ny + gy * 0.26 * corneaBulge;

                const d1 = Math.hypot((cnx + 0.23) * 1.05, (cny - 0.25) * 1.22);
                if (d1 < 0.092) {
                  lum = 0.99;
                  pal = 14;
                } else if (d1 < 0.132) {
                  const halo = smoothstep(0.132, 0.092, d1);
                  lum = Math.max(lum, 0.55 + 0.38 * halo);
                  pal = halo > 0.45 ? 13 : pal;
                }

                const d2 = Math.hypot(cnx - 0.21, cny + 0.19);
                if (d2 < 0.040) {
                  lum = Math.max(lum, 0.93);
                  pal = 14;
                }
              }
            }
          } else if (orbitDist <= 1.22) {
            // --- ESTERNO RIMA: PALPEBRE, SQUAME RETTILE / PANNELLI BIONICI & CIGLIA ---
            const lidRefUp = absX < 1.0 ? yUp : -0.02 * absX + gy * 0.06;
            const lidRefLo = absX < 1.0 ? yLo : -0.02 * absX + gy * 0.06;

            // Texture epidermica: liscia umana, squame romboidali su rettile, giunti tech su bionico
            let skinMod = 1.0;
            if (this.wReptile > 0.05) {
              const s1 = Math.sin((uScreen + yScreen * 1.2) * 34);
              const s2 = Math.sin((uScreen - yScreen * 1.2) * 34);
              const scales = 0.72 + 0.42 * Math.max(0, s1 * s2);
              skinMod = skinMod * (1 - this.wReptile) + scales * this.wReptile;
            }

            if (yScreen >= (yUp + yLo) * 0.5 || (absX >= 1.0 && yScreen >= 0)) {
              if (yScreen < yCrease && absX < 1.06) {
                const span = Math.max(0.06, yCrease - lidRefUp);
                const lt = clamp((yScreen - lidRefUp) / span, 0, 1);
                const cyl = Math.sin(lt * Math.PI);
                const lightX = 0.82 - 0.22 * clampedX;
                lum = (0.11 + 0.33 * cyl * lightX) * skinMod * vignette;
                pal = lum > 0.28 ? 4 : lum > 0.16 ? 3 : 2;
              } else {
                const above = yScreen - yCrease;
                const browHighlight = Math.exp(-Math.pow((above - 0.14) * 5.2, 2));
                const browTex = 0.92 + 0.08 * Math.sin(uScreen * 36 - yScreen * 14 * Math.sign(uScreen + 0.1));
                lum = (0.07 + 0.28 * browHighlight * (0.85 - 0.18 * clampedX)) * browTex * skinMod * vignette;
                pal = lum > 0.23 ? 4 : lum > 0.12 ? 3 : 2;
              }

              if (absX < 1.06) {
                const dCrease = Math.abs(yScreen - yCrease);
                if (dCrease < 0.036) {
                  const groove = smoothstep(0.0, 0.036, dCrease);
                  lum *= (0.14 + 0.86 * groove);
                  if (groove < 0.55) pal = 1;
                }
              }

              if (absX < 1.02) {
                const dy = yScreen - lidRefUp;
                if (dy >= -0.01 && dy < 0.038) {
                  lum = 0.025;
                  pal = 1;
                } else if (this.wReptile < 0.6 && b < 0.65 && dy >= 0.038 && dy < 0.155 * (1 - b * 0.85) && absX < 0.96) {
                  const lashCurveX = x - dy * x * 1.35;
                  const lashWave = Math.sin(lashCurveX * 44);
                  const taper = 1 - dy / (0.155 * (1 - b * 0.85));
                  if (lashWave > 1.0 - 0.42 * taper) {
                    lum *= 0.20;
                    pal = 1;
                  }
                }
              }
            } else {
              const dyLo = lidRefLo - yScreen;

              if (absX < 0.99 && dyLo >= 0 && dyLo < 0.028) {
                lum = (0.38 * (1 - b * 0.45) * (1 - absX * 0.35)) * vignette;
                pal = 4;
              } else {
                const puff = Math.exp(-Math.pow((dyLo - 0.10) * 8.5, 2));
                const trough = 1.0 - 0.42 * Math.exp(-Math.pow((dyLo - 0.23) * 14.0, 2));
                lum = (0.06 + 0.22 * puff) * trough * skinMod * vignette;
                pal = lum > 0.17 ? 3 : lum > 0.08 ? 2 : 0;
              }

              if (this.wReptile < 0.6 && b >= 0.45 && absX < 0.95 && dyLo > 0.01 && dyLo < 0.13 * b) {
                const sweepX = x + dyLo * x * 1.1;
                const lashClose = Math.sin(sweepX * 42);
                const taper = 1 - dyLo / (0.13 * b);
                if (lashClose > 1.0 - 0.48 * taper) {
                  lum = 0.02;
                  pal = 1;
                }
              } else if (this.wReptile < 0.6 && b < 0.6 && absX < 0.92 && dyLo > 0.028 && dyLo < 0.088) {
                const lowLash = Math.sin((x + dyLo * x * 1.4) * 34);
                if (lowLash > 0.84) {
                  lum *= 0.35;
                  pal = 1;
                }
              }

              if (b > 0.72 && absX < 1.01 && Math.abs(yScreen - lidRefUp) < 0.026) {
                lum = 0.02;
                pal = 1;
              }
            }

            if (lum < 0.03) pal = 0;
          }

          // --- SOVRAPPOSIZIONE FISICA LACRIMA ASCII (Goccia a pera + Scia bagnata + Riflesso) ---
          for (let ti = 0; ti < activeTears.length; ti++) {
            const trObj = activeTears[ti];

            // Scia umida lucente lasciata dalla lacrima lungo la guancia
            if (trObj.detached && yScreen < trObj.yBase && yScreen > trObj.wy + 0.03) {
              const trailDx = Math.abs(uScreen - trObj.wx);
              if (trailDx < 0.022) {
                const trailFade = smoothstep(trObj.wy + 0.95, trObj.wy, yScreen);
                const shimmer = 0.32 + 0.16 * Math.sin(yScreen * 45 - t * 6);
                const tLum = shimmer * (1 - trailDx / 0.022) * (0.45 + 0.55 * trailFade);
                if (tLum > lum) {
                  lum = tLum;
                  pal = 13;
                }
              }
            }

            // Corpo della goccia (profilo a pera: bulbo tondo inferiore + coda affusolata superiore)
            const dyDrop = yScreen - trObj.wy;
            const rBulb = (0.018 + 0.036 * trObj.swell);
            const tailH = rBulb * 2.3;

            if (dyDrop > -rBulb * 1.08 && dyDrop < tailH) {
              let halfWidth = 0;
              if (dyDrop <= 0) {
                halfWidth = Math.sqrt(Math.max(0, rBulb * rBulb - dyDrop * dyDrop));
              } else {
                const uTail = 1 - dyDrop / tailH;
                halfWidth = rBulb * Math.pow(Math.max(0, uTail), 1.45);
              }

              const dxDrop = uScreen - trObj.wx;
              const absDx = Math.abs(dxDrop);
              if (absDx < halfWidth) {
                const edgeNorm = absDx / Math.max(0.004, halfWidth);
                // Rifrazione: bordo superiore scuro vitreo, pancia inferiore lucente + punto speculare
                const specTear = Math.hypot(dxDrop + rBulb * 0.28, dyDrop + rBulb * 0.30) < rBulb * 0.38;
                if (specTear) {
                  lum = 0.99;
                  pal = 14;
                } else if (edgeNorm > 0.78) {
                  lum = 0.74;
                  pal = 13;
                } else if (dyDrop > rBulb * 0.45) {
                  lum = Math.max(lum * 0.5, 0.24);
                  pal = 8;
                } else {
                  lum = 0.58 + 0.22 * (-dyDrop / rBulb);
                  pal = 11;
                }
              }
            }
          }

          lumBuf[idx] = clamp(lum, 0, 1);
          palBuf[idx] = pal;
        }
      }

      // --- TELEMETRIA CYBER-HUD, MIRINO E SCANSIONE LASER SUL CURSORE (Modalità Bionico) ---
      if (this.wBionic > 0.45) {
        this._stampBionicHud(engine, t, pointer, fitScale, worldHalfW);
      }
    }

    _stampBionicHud(engine, t, pointer, fitScale, worldHalfW) {
      const gxStr = (this.gx >= 0 ? '+' : '') + this.gx.toFixed(2);
      const gyStr = (this.gy >= 0 ? '+' : '') + this.gy.toFixed(2);
      const apStr = Math.round(this.pupilCurrent * 100) + '%';
      const rng = (1.15 - Math.hypot(this.gx, this.gy) * 0.65).toFixed(2);

      // Cornici telemetriche attorno al campo orbitale
      const [cLeft, rTop]    = engine.worldToCell(-1.08,  0.76, fitScale);
      const [cRight, rBot]   = engine.worldToCell( 1.08, -0.74, fitScale);

      const topLeftTxt  = `┌── OPTIC-MK4 // SCAN`;
      const topRightTxt = `AZ:${gxStr} EL:${gyStr} ──┐`;
      const botLeftTxt  = `└── APERTURE:${apStr} · RNG:${rng}m`;
      const botRightTxt = pointer.active ? `LOCK: ACTIVE ──┘` : `LOCK: AUTO ──┘`;

      engine.stampText(Math.max(1, cLeft), Math.max(1, rTop), topLeftTxt, 11);
      engine.stampText(Math.min(engine.cols - topRightTxt.length - 1, cRight - topRightTxt.length), Math.max(1, rTop), topRightTxt, 11);
      engine.stampText(Math.max(1, cLeft), Math.min(engine.rows - 2, rBot), botLeftTxt, 10);
      engine.stampText(Math.min(engine.cols - botRightTxt.length - 1, cRight - botRightTxt.length), Math.min(engine.rows - 2, rBot), botRightTxt, 12);

      // Tacche telemetriche rotanti attorno all'iride (se l'occhio è aperto)
      if (this.getBlinkAmount() < 0.55) {
        const pupilWx = 0.035 + this.gx * 0.72;
        const pupilWy = this.gy * 0.72;

        for (let k = 0; k < 8; k++) {
          const ang = k * (Math.PI / 4) + t * 0.45;
          const ringX = pupilWx + Math.cos(ang) * 0.46;
          const ringY = pupilWy + Math.sin(ang) * 0.46;
          if (Math.abs(ringY) < 0.34) {
            const [tc, tr] = engine.worldToCell(ringX, ringY, fitScale);
            engine.stampChar(tc, tr, (k & 1) === 0 ? '+' : '·', 12);
          }
        }

        // Raggio laser impulsato + Mirino telemetrico agganciato al cursore!
        const targetWx = pointer.active
          ? pointer.nx * worldHalfW / fitScale
          : this.gx * 1.65;
        const targetWy = pointer.active
          ? -pointer.ny / fitScale
          : this.gy * 1.65;

        const [pCol, pRow] = engine.worldToCell(pupilWx, pupilWy, fitScale);
        const [tCol, tRow] = engine.worldToCell(targetWx, targetWy, fitScale);

        // Vettore scansione laser punteggiato dal sensore pupillare al bersaglio
        const steps = Math.max(Math.abs(tCol - pCol), Math.abs(tRow - pRow));
        if (steps > 4) {
          const phaseShift = Math.floor(t * 24);
          for (let s = 3; s < steps - 3; s++) {
            if (((s - phaseShift) & 3) === 0) {
              const lc = Math.round(pCol + ((tCol - pCol) * s) / steps);
              const lr = Math.round(pRow + ((tRow - pRow) * s) / steps);
              const pulseHighlight = ((s - phaseShift) & 7) === 0;
              engine.stampChar(lc, lr, pulseHighlight ? '*' : '·', pulseHighlight ? 14 : 15);
            }
          }
        }

        // Box di aggancio bersaglio sul cursore
        engine.stampText(tCol - 2, tRow - 1, '┌─┬─┐', 12);
        engine.stampText(tCol - 2, tRow,     '├─┼─┤', 14);
        engine.stampText(tCol - 2, tRow + 1, '└─┴─┘', 12);
        const coordTag = `[${(targetWx >= 0 ? '+' : '') + targetWx.toFixed(2)},${(targetWy >= 0 ? '+' : '') + targetWy.toFixed(2)}]`;
        engine.stampText(tCol + 4, tRow, coordTag, 11);
      }
    }
  }

  /* ========================================================================
     OPERA 02 — SINGOLARITÀ (Buco Nero Relativistico con Lensing Gravitazionale)
     ======================================================================== */
  class BlackHoleScene {
    constructor() {
      this.tiltX = 0.16;
      this.tiltY = 0.0;
    }

    update(dt, t, pointer) {
      const tx = pointer.active ? (0.16 + pointer.ny * 0.32) : (0.17 + 0.07 * Math.sin(t * 0.45));
      const ty = pointer.active ? (pointer.nx * 0.35) : (0.14 * Math.cos(t * 0.32));
      const a = 1 - Math.exp(-5 * dt);
      this.tiltX += (tx - this.tiltX) * a;
      this.tiltY += (ty - this.tiltY) * a;
    }

    render(engine, t) {
      const cols = engine.cols;
      const rows = engine.rows;
      const lumBuf = engine.lum;
      const palBuf = engine.pal;
      const worldHalfW = (cols * engine.cellAspect) / rows;
      const fit = Math.min(1.0, worldHalfW / 1.3);

      const cosR = Math.cos(this.tiltY * 0.45);
      const sinR = Math.sin(this.tiltY * 0.45);
      const pitch = clamp(this.tiltX, -0.42, 0.48);
      const rShadow = 0.27;

      for (let row = 0; row < rows; row++) {
        const wy = (0.5 - (row + 0.5) / rows) * 2.0 / fit;
        const rowOff = row * cols;

        for (let col = 0; col < cols; col++) {
          const wx = (((col + 0.5) / cols) - 0.5) * 2.0 * worldHalfW / fit;
          const idx = rowOff + col;

          // Coordinate ruotate secondo l'inclinazione interattiva
          const x = wx * cosR - wy * sinR;
          const y = wx * sinR + wy * cosR;
          const r = Math.hypot(x, y);

          // Orizzonte degli eventi (ombra di Schwarzschild)
          // Il disco frontale può passare davanti alla metà inferiore/superiore!
          const diskFrontY = y + pitch * 0.05;
          const frontR = Math.hypot(x, diskFrontY / Math.max(0.11, Math.abs(pitch) + 0.09));
          const isFrontCrossing = (pitch >= 0 ? y < 0.04 : y > -0.04) && frontR > rShadow * 1.18 && frontR < 1.18;

          if (r < rShadow && !isFrontCrossing) {
            lumBuf[idx] = 0;
            palBuf[idx] = 0;
            continue;
          }

          let lum = 0;
          let pal = 6;

          // Anello fotonico incandescente rasente l'ombra
          const photonRing = Math.exp(-Math.pow((r - rShadow * 1.04) * 34, 2));
          lum += photonRing * 0.92;

          // Disco di accrescimento primario + immagine secondaria deflessa dalla gravità
          const bend = (rShadow * rShadow) / Math.max(0.04, r * r);
          const yPrimary = y / Math.max(0.11, Math.abs(pitch) + 0.09);
          const rDisk1 = Math.hypot(x, yPrimary * (1 - bend * 0.55));

          // Lensing gravitazionale: il retro del disco appare incurvato sopra e sotto l'orizzonte!
          const lensedDist = Math.abs(r - rShadow * 1.24 - 0.16 * Math.pow(Math.abs(y) / Math.max(0.1, r), 1.5));
          const lensedGlow = r > rShadow ? Math.exp(-Math.pow(lensedDist * 8.5, 2)) * Math.pow(Math.abs(y) / (r + 0.05), 1.4) : 0;

          if (rDisk1 > rShadow * 1.12 && rDisk1 < 1.25) {
            const angle = Math.atan2(yPrimary, x);
            const swirl = Math.sin(angle * 5 - t * 3.4 + 6.5 / (rDisk1 + 0.15));
            const swirl2 = Math.cos(angle * 11 - t * 5.2 + 10.0 / (rDisk1 + 0.2));
            const radialProfile = smoothstep(rShadow * 1.12, rShadow * 1.48, rDisk1)
              * smoothstep(1.25, 0.42, rDisk1);

            // Effetto Doppler relativistico: il lato sinistro in avvicinamento brilla di più
            const doppler = 0.68 - 0.44 * (x / (rDisk1 + 0.1));
            const diskIntensity = radialProfile * (0.62 + 0.24 * swirl + 0.14 * swirl2) * doppler;

            // Occlusione parziale dietro l'ombra per la metà posteriore
            const behindMask = (pitch >= 0 && y > 0 && r < rShadow * 1.02) ? 0 : 1;
            lum += diskIntensity * behindMask * 0.95;
          }

          lum += lensedGlow * (0.68 - 0.28 * (x / (r + 0.2)));

          // Campo stellare deflesso sullo sfondo
          if (lum < 0.08 && r > rShadow * 1.15) {
            const deflect = 1.0 - (rShadow * rShadow) / (r * r);
            const sx = Math.floor((wx * deflect + 10) * 26);
            const sy = Math.floor((wy * deflect + 10) * 26);
            const h = hash2(sx, sy);
            if (h > 0.993) {
              const twinkle = 0.55 + 0.45 * Math.sin(t * 3.0 + h * 80);
              lum = Math.max(lum, twinkle * 0.65);
              pal = 7;
            }
          }

          // Mappatura colore relativistica (blu/bianco lato avvicinamento, ambra/rosso recessione)
          if (lum > 0.86) {
            pal = 14;
          } else if (x < -0.08 && lum > 0.35) {
            pal = lum > 0.60 ? 11 : 10;
          } else if (x > 0.12 && lum > 0.22) {
            pal = lum > 0.48 ? 12 : 15;
          } else if (lum > 0.42) {
            pal = 12;
          } else if (lum > 0.14) {
            pal = 9;
          } else {
            pal = 0;
          }

          lumBuf[idx] = clamp(lum, 0, 1);
          palBuf[idx] = pal;
        }
      }
    }
  }

  /* ========================================================================
     OPERA 03 — MEDUSA ABISSALE (Bioluminescenza Pulsante & Tentacoli Fluidi)
     ======================================================================== */
  class JellyfishScene {
    constructor() {
      this.cx = 0;
      this.cy = 0.15;
      this.vx = 0;
      this.vy = 0;
      this.angle = 0;
    }

    update(dt, t, pointer) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.3);
      const tx = pointer.active ? clamp(pointer.nx * 0.65, -0.7, 0.7) : 0.32 * Math.sin(t * 0.38);
      const ty = pointer.active ? clamp(-pointer.ny * 0.45 + 0.12, -0.35, 0.48) : (0.16 + 0.14 * Math.cos(t * 0.52));

      const boost = 1.6 + 1.8 * pulse;
      const ax = (tx - this.cx) * boost;
      const ay = (ty - this.cy) * boost;
      this.vx = (this.vx + ax * dt) * Math.exp(-2.8 * dt);
      this.vy = (this.vy + ay * dt) * Math.exp(-2.8 * dt);
      this.cx += this.vx * dt;
      this.cy += this.vy * dt;

      const targetAngle = clamp(-this.vx * 0.85, -0.55, 0.55);
      this.angle += (targetAngle - this.angle) * (1 - Math.exp(-5 * dt));
    }

    render(engine, t) {
      const cols = engine.cols;
      const rows = engine.rows;
      const lumBuf = engine.lum;
      const palBuf = engine.pal;
      const worldHalfW = (cols * engine.cellAspect) / rows;
      const fit = Math.min(1.0, worldHalfW / 1.2);

      const cosA = Math.cos(this.angle);
      const sinA = Math.sin(this.angle);

      // Contrazione ritmica dell'ombrella
      const beat = Math.sin(t * 2.3);
      const bellW = 0.44 - 0.065 * beat;
      const bellH = 0.34 + 0.055 * beat;

      for (let row = 0; row < rows; row++) {
        const wy = (0.5 - (row + 0.5) / rows) * 2.0 / fit;
        const rowOff = row * cols;

        for (let col = 0; col < cols; col++) {
          const wx = (((col + 0.5) / cols) - 0.5) * 2.0 * worldHalfW / fit;
          const idx = rowOff + col;

          // Coordinate locali centrate sull'ombrella della medusa
          const dx = wx - this.cx;
          const dy = wy - this.cy;
          const lx = dx * cosA - dy * sinA;
          const ly = dx * sinA + dy * cosA;

          let lum = 0;
          let pal = 0;

          // 1. Ombrella traslucida (cupola superiore con margine lobato)
          const marginWave = -0.04 + 0.024 * Math.cos(lx * 26) - 0.06 * (lx * lx) / (bellW * bellW);
          if (ly >= marginWave - 0.03 && ly < bellH * 1.15 && Math.abs(lx) < bellW * 1.15) {
            const nx = lx / bellW;
            const ny = (ly - marginWave) / bellH;
            const dBell = Math.hypot(nx, ny);

            if (dBell <= 1.02 && ny >= -0.05) {
              // Effetto Fresnel: bordi brillanti bioluminescenti, interno vitreo
              const rim = Math.pow(clamp(dBell, 0, 1), 2.4);
              const canals = Math.pow(0.5 + 0.5 * Math.cos(Math.atan2(ny, nx) * 16), 4.0) * 0.28;
              const marginGlow = Math.exp(-Math.pow(ny * 12, 2)) * 0.45;
              // Gonadi interne a ferro di cavallo calde
              const gonad = Math.exp(-Math.pow((dBell - 0.42) * 7.5, 2)) * (ny > 0.15 ? 0.42 : 0);

              lum = 0.12 + 0.58 * rim + canals + marginGlow + gonad;
              if (lum > 0.80) pal = 14;
              else if (gonad > 0.20) pal = 12;
              else if (lum > 0.48) pal = 11;
              else pal = 10;
            }
          }

          // 2. Braccia orali increspate centrali & filamenti tentacolari
          if (ly < 0.04 && ly > -1.35 && Math.abs(lx) < 0.68) {
            const depth = 0.04 - ly; // distanza sotto l'ombrella
            const drag = -this.vx * depth * 0.65;

            // 8 tentacoli sottili esterni
            for (let k = -3.5; k <= 3.5; k += 1.0) {
              const base = (k / 3.5) * bellW * 0.86;
              const wave = 0.055 * Math.sin(depth * 7.5 - t * 3.8 + k * 1.3) * Math.min(1, depth * 2.2);
              const txPos = base + wave + drag;
              const distT = Math.abs(lx - txPos);
              const maxLen = 0.92 + 0.24 * Math.cos(k * 1.7);

              if (depth < maxLen && distT < 0.022) {
                const fade = (1 - depth / maxLen) * (1 - distT / 0.022);
                const spark = 0.75 + 0.25 * Math.sin(depth * 18 - t * 6 + k);
                const tLum = fade * spark * 0.72;
                if (tLum > lum) {
                  lum = tLum;
                  pal = tLum > 0.52 ? 11 : 9;
                }
              }
            }

            // Braccia orali centrali arricciate
            const oralLen = 0.68;
            if (depth < oralLen) {
              const oralCenter = drag * 0.7 + 0.04 * Math.sin(depth * 9 - t * 3.1);
              const oralWidth = 0.13 * (1 - depth / oralLen * 0.65);
              const dOral = Math.abs(lx - oralCenter);
              if (dOral < oralWidth) {
                const frill = 0.55 + 0.45 * Math.sin(depth * 32 - t * 4.5 + lx * 28);
                const oLum = (1 - dOral / oralWidth) * (1 - depth / oralLen * 0.5) * frill * 0.76;
                if (oLum > lum) {
                  lum = oLum;
                  pal = frill > 0.78 ? 12 : 15;
                }
              }
            }
          }

          // 3. Plancton bioluminescente abissale in sospensione
          if (lum < 0.06) {
            const driftY = wy - t * 0.07;
            const driftX = wx + 0.04 * Math.sin(wy * 3 + t * 0.4);
            const gx = Math.floor((driftX + 10) * 14);
            const gy = Math.floor((driftY + 20) * 14);
            const h = hash2(gx, gy);
            if (h > 0.986) {
              const fx = (driftX + 10) * 14 - gx - 0.5;
              const fy = (driftY + 20) * 14 - gy - 0.5;
              const pr = Math.hypot(fx, fy);
              if (pr < 0.28) {
                const glow = (1 - pr / 0.28) * (0.4 + 0.6 * Math.sin(t * 2.5 + h * 50));
                lum = Math.max(lum, glow * 0.55);
                pal = h > 0.994 ? 11 : 9;
              }
            }
          }

          lumBuf[idx] = clamp(lum, 0, 1);
          palBuf[idx] = pal;
        }
      }
    }
  }

  /* ========================================================================
     OPERA 04 — SCULTURA 3D (Raymarching SDF Nodo Trifoglio Toroidale)
     ======================================================================== */
  class SculptureScene {
    constructor() {
      this.rotX = 0.4;
      this.rotY = 0.0;
    }

    update(dt, t, pointer) {
      if (pointer.active && (t - pointer.lastMove < 3.5)) {
        const tx = pointer.ny * 1.1;
        const ty = pointer.nx * 1.8 + t * 0.35;
        const a = 1 - Math.exp(-6 * dt);
        this.rotX += (tx - this.rotX) * a;
        this.rotY += (ty - this.rotY) * a;
      } else {
        this.rotX += (0.42 * Math.sin(t * 0.45) - this.rotX) * (1 - Math.exp(-3 * dt));
        this.rotY += dt * 0.65;
      }
    }

    // SDF Nodo Toroidale (2,3) morbido e veloce
    sdf(px, py, pz, t) {
      const rXY = Math.hypot(px, py);
      const phi = Math.atan2(py, px);

      // Due rami del nodo (p=2, q=3) valutati su phi e phi + PI
      let minD = 99;
      for (let branch = 0; branch < 2; branch++) {
        const a = (phi + branch * Math.PI) * 1.5; // 3/2 * phi
        const ringR = 0.56 + 0.17 * Math.cos(a + t * 0.8);
        const ringZ = 0.22 * Math.sin(a + t * 0.8);
        const tube = 0.135 + 0.02 * Math.sin(a * 2 - t * 1.5);
        const d = Math.hypot(rXY - ringR, pz - ringZ) - tube;
        if (d < minD) minD = d;
      }
      return minD * 0.82;
    }

    render(engine, t) {
      const cols = engine.cols;
      const rows = engine.rows;
      const lumBuf = engine.lum;
      const palBuf = engine.pal;
      const worldHalfW = (cols * engine.cellAspect) / rows;
      const fit = Math.min(1.0, worldHalfW / 1.22);

      const cx = Math.cos(this.rotX), sx = Math.sin(this.rotX);
      const cy = Math.cos(this.rotY), sy = Math.sin(this.rotY);

      const rotPoint = (x, y, z) => {
        // Ruota attorno Y poi X
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y2 = y * cx - z1 * sx;
        const z2 = y * sx + z1 * cx;
        return [x1, y2, z2];
      };

      const camZ = 2.25;
      const fov = 1.45;

      for (let row = 0; row < rows; row++) {
        const wy = (0.5 - (row + 0.5) / rows) * 2.0 / fit;
        const rowOff = row * cols;

        for (let col = 0; col < cols; col++) {
          const wx = (((col + 0.5) / cols) - 0.5) * 2.0 * worldHalfW / fit;
          const idx = rowOff + col;

          // Scarta raggi lontani dal bounding sphere del nodo
          if (wx * wx + wy * wy > 1.25) {
            lumBuf[idx] = 0;
            palBuf[idx] = 0;
            continue;
          }

          const invLen = 1 / Math.hypot(wx, wy, fov);
          const rdx = wx * invLen;
          const rdy = wy * invLen;
          const rdz = -fov * invLen;

          let dist = 0.95;
          let hit = false;
          let hx = 0, hy = 0, hz = 0;

          for (let step = 0; step < 26; step++) {
            const px = rdx * dist;
            const py = rdy * dist;
            const pz = camZ + rdz * dist;
            const [qx, qy, qz] = rotPoint(px, py, pz);
            const d = this.sdf(qx, qy, qz, t);
            if (d < 0.004) {
              hit = true;
              hx = qx; hy = qy; hz = qz;
              break;
            }
            dist += d;
            if (dist > 3.5) break;
          }

          if (!hit) {
            lumBuf[idx] = 0;
            palBuf[idx] = 0;
            continue;
          }

          // Normale tramite differenze finite nello spazio oggetto
          const eps = 0.006;
          const d0 = this.sdf(hx, hy, hz, t);
          const nx = this.sdf(hx + eps, hy, hz, t) - d0;
          const ny = this.sdf(hx, hy + eps, hz, t) - d0;
          const nz = this.sdf(hx, hy, hz + eps, t) - d0;
          const nLen = Math.hypot(nx, ny, nz) || 1;

          // Riporta la normale in spazio camera per l'illuminazione
          const onx = nx / nLen, ony = ny / nLen, onz = nz / nLen;
          // Inversa di rotPoint (trasposta: X^-1 poi Y^-1)
          const y1 = ony * cx + onz * sx;
          const z1 = -ony * sx + onz * cx;
          const wnx = onx * cy - z1 * sy;
          const wny = y1;
          const wnz = onx * sy + z1 * cy;

          const diff1 = Math.max(0, wnx * -0.48 + wny * 0.62 + wnz * 0.62);
          const diff2 = Math.max(0, wnx * 0.65 + wny * -0.45 + wnz * 0.25) * 0.30;
          const fresnel = Math.pow(1 - Math.max(0, wnz), 2.5) * 0.42;

          // Speculare Blinn-Phong
          const hxHalf = -0.48, hyHalf = 0.62, hzHalf = 0.62 + 1.0;
          const hLen = Math.hypot(hxHalf, hyHalf, hzHalf);
          const spec = Math.pow(Math.max(0, (wnx * hxHalf + wny * hyHalf + wnz * hzHalf) / hLen), 26) * 0.78;

          const lum = clamp(0.06 + diff1 * 0.68 + diff2 + fresnel + spec, 0, 1);

          let pal = 10;
          if (spec > 0.38) pal = 14;
          else if (fresnel > 0.24) pal = 12;
          else if (lum > 0.58) pal = 11;
          else if (lum > 0.30) pal = 10;
          else pal = 8;

          lumBuf[idx] = lum;
          palBuf[idx] = pal;
        }
      }
    }
  }

  /* ========================================================================
     OPERA 05 — SPECCHIO LIVE (Webcam / Immagine / Video -> ASCII + Fallback)
     ======================================================================== */
  class LiveMirrorScene {
    constructor() {
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      this.sourceEl = null; // <video> o <img>
      this.isMirror = true;
    }

    setSource(el, mirror = true) {
      this.sourceEl = el;
      this.isMirror = mirror;
    }

    update() {}

    render(engine, t, pointer) {
      const cols = engine.cols;
      const rows = engine.rows;
      const lumBuf = engine.lum;
      const palBuf = engine.pal;

      const src = this.sourceEl;
      const srcReady = src && (
        (src.tagName === 'VIDEO' && src.readyState >= 2 && src.videoWidth > 0) ||
        (src.tagName === 'IMG' && src.complete && src.naturalWidth > 0)
      );

      if (srcReady) {
        if (this.canvas.width !== cols || this.canvas.height !== rows) {
          this.canvas.width = cols;
          this.canvas.height = rows;
        }

        const sw = src.videoWidth || src.naturalWidth;
        const sh = src.videoHeight || src.naturalHeight;
        const targetAspect = (cols * engine.cellAspect) / rows;
        const srcAspect = sw / sh;

        // Crop "cover" centrato mantenendo le proporzioni reali
        let sx = 0, sy = 0, cw = sw, ch = sh;
        if (srcAspect > targetAspect) {
          cw = sh * targetAspect;
          sx = (sw - cw) * 0.5;
        } else {
          ch = sw / targetAspect;
          sy = (sh - ch) * 0.5;
        }

        this.ctx.save();
        if (this.isMirror) {
          this.ctx.translate(cols, 0);
          this.ctx.scale(-1, 1);
        }
        this.ctx.drawImage(src, sx, sy, cw, ch, 0, 0, cols, rows);
        this.ctx.restore();

        const data = this.ctx.getImageData(0, 0, cols, rows).data;
        const total = cols * rows;

        for (let i = 0; i < total; i++) {
          const p = i * 4;
          const r = data[p] / 255;
          const g = data[p + 1] / 255;
          const b = data[p + 2] / 255;
          const a = data[p + 3] / 255;

          const l = (0.299 * r + 0.587 * g + 0.114 * b) * a;
          lumBuf[i] = l;

          // Quantizza il tono/saturazione nei 16 registri cromatici dell'Atelier
          if (l > 0.88) {
            palBuf[i] = 14;
          } else if (r > g * 1.25 && r > b * 1.25) {
            palBuf[i] = l > 0.45 ? 12 : 15;
          } else if (b > r * 1.15 || g > r * 1.15) {
            palBuf[i] = l > 0.58 ? 11 : l > 0.30 ? 10 : 9;
          } else {
            palBuf[i] = l > 0.62 ? 7 : l > 0.36 ? 4 : l > 0.16 ? 3 : 1;
          }
        }
        return;
      }

      // Pattern interferometrico ipnotico in attesa di attivazione camera o file
      const worldHalfW = (cols * engine.cellAspect) / rows;
      const px = pointer.active ? pointer.nx * worldHalfW : 0.4 * Math.cos(t * 0.8);
      const py = pointer.active ? -pointer.ny : 0.3 * Math.sin(t * 0.9);

      for (let row = 0; row < rows; row++) {
        const y = (0.5 - (row + 0.5) / rows) * 2.0;
        const rowOff = row * cols;

        for (let col = 0; col < cols; col++) {
          const x = (((col + 0.5) / cols) - 0.5) * 2.0 * worldHalfW;
          const idx = rowOff + col;

          const d1 = Math.hypot(x - px, y - py);
          const d2 = Math.hypot(x + px * 0.6, y + py * 0.6);
          const wave = 0.5 + 0.26 * Math.sin(d1 * 16 - t * 3.8) + 0.24 * Math.cos(d2 * 13 - t * 2.9);
          const mask = smoothstep(1.45, 0.25, Math.hypot(x * 0.72, y * 0.9));
          const lum = clamp(wave * mask * 0.85, 0, 1);

          lumBuf[idx] = lum;
          palBuf[idx] = lum > 0.66 ? 11 : lum > 0.38 ? 10 : lum > 0.15 ? 9 : 0;
        }
      }
    }
  }

  window.AsciiAtelier = window.AsciiAtelier || {};
  window.AsciiAtelier.Scenes = {
    EyeScene,
    BlackHoleScene,
    JellyfishScene,
    SculptureScene,
    LiveMirrorScene
  };
})();
