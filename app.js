/* ==========================================================================
   ATELIER ASCII — Orchestrazione Interattiva, Metriche & Loop 60 FPS
   ========================================================================== */

(function () {
  'use strict';

  const { AsciiEngine, Scenes, EyeSynth } = window.AsciiAtelier;

  const SCENE_META = {
    eye: {
      index: 'ATELIER ASCII // OPERA 01',
      title: "L'Occhio Vivente",
      modeTag: 'SGUARDO INTERATTIVO'
    },
    blackhole: {
      index: 'ATELIER ASCII // OPERA 02',
      title: 'Singolarità Relativistica',
      modeTag: 'LENSING GRAVITAZIONALE'
    },
    jellyfish: {
      index: 'ATELIER ASCII // OPERA 03',
      title: 'Medusa Abissale',
      modeTag: 'BIOLUMINESCENZA FLUIDA'
    },
    sculpture: {
      index: 'ATELIER ASCII // OPERA 04',
      title: 'Nodo Toroidale 3D',
      modeTag: 'RAYMARCHING SDF'
    },
    live: {
      index: 'ATELIER ASCII // OPERA 05',
      title: 'Specchio Live',
      modeTag: 'CAMERA & MEDIA -> ASCII'
    }
  };

  // Elementi DOM principali
  const htmlEl         = document.documentElement;
  const bodyEl         = document.body;
  const stageEl        = document.getElementById('stage');
  const asciiOutput    = document.getElementById('ascii-output');
  const fontProbe      = document.getElementById('font-probe');
  const crtOverlay     = document.getElementById('crt-overlay');

  const sceneIndexEl   = document.getElementById('scene-index-label');
  const sceneTitleEl   = document.getElementById('scene-title');
  const telemetryEl    = document.getElementById('hud-telemetry');

  const controlPanel   = document.getElementById('control-panel');
  const btnTogglePanel = document.getElementById('btn-toggle-panel');
  const btnClosePanel  = document.getElementById('btn-close-panel');
  const btnHideUi      = document.getElementById('btn-hide-ui');
  const btnRestoreUi   = document.getElementById('btn-restore-ui');
  const btnCopy        = document.getElementById('btn-copy');
  const copyLabel      = document.getElementById('copy-label');
  const btnDownload    = document.getElementById('btn-download');
  const btnPause       = document.getElementById('btn-pause');
  const pauseLabel     = document.getElementById('pause-label');
  const btnBlinkDock   = document.getElementById('btn-blink-dock');
  const btnBlinkPanel  = document.getElementById('btn-blink-panel');
  const btnTearDock    = document.getElementById('btn-tear-dock');
  const btnTearPanel   = document.getElementById('btn-tear-panel');

  const eyeQuickBar    = document.getElementById('eye-quick-bar');
  const btnAudioTop    = document.getElementById('btn-audio-top');
  const btnAudioPanel  = document.getElementById('btn-audio-panel');
  const audioLed       = document.getElementById('audio-led');
  const audioLabel     = document.getElementById('audio-label');
  const audioPanelLbl  = document.getElementById('audio-panel-label');
  const inputVolume    = document.getElementById('input-volume');
  const valVolume      = document.getElementById('val-volume');

  const eyeControlsSec = document.getElementById('eye-controls-section');
  const inputPupil     = document.getElementById('input-pupil');
  const valPupil       = document.getElementById('val-pupil');
  const selectCharset  = document.getElementById('select-charset');
  const inputCols      = document.getElementById('input-cols');
  const valCols        = document.getElementById('val-cols');
  const inputContrast  = document.getElementById('input-contrast');
  const valContrast    = document.getElementById('val-contrast');
  const checkEdges     = document.getElementById('check-edges');
  const checkDither    = document.getElementById('check-dither');
  const checkCrt       = document.getElementById('check-crt');
  const checkInvert    = document.getElementById('check-invert');

  const liveMediaBar   = document.getElementById('live-media-bar');
  const btnStartWebcam = document.getElementById('btn-start-webcam');
  const btnUploadMedia = document.getElementById('btn-upload-media');
  const liveStatusText = document.getElementById('live-status-text');
  const webcamVideo    = document.getElementById('webcam-video');
  const mediaInput     = document.getElementById('media-input');

  // Istanza motore, sintetizzatore e scene
  const engine = new AsciiEngine();
  const synth = new EyeSynth();
  const scenes = {
    eye:       new Scenes.EyeScene(),
    blackhole: new Scenes.BlackHoleScene(),
    jellyfish: new Scenes.JellyfishScene(),
    sculpture: new Scenes.SculptureScene(),
    live:      new Scenes.LiveMirrorScene()
  };

  // Stato applicazione
  const state = {
    activeScene: 'eye',
    theme: 'iride',
    irisHue: 'cyan',
    charset: 'engraving',
    cols: window.innerWidth < 680 ? 96 : 140,
    contrast: 1.05,
    edges: true,
    dither: false,
    crt: true,
    invert: false,
    paused: false,
    gazeMode: 'cursor',
    pupilSize: 0.40,
    eyeMorph: 'human',
    eyeMood: 'alert',
    webcamStream: null,
    uploadedUrl: null
  };

  // Collega eventi dell'occhio al sintetizzatore sonoro
  scenes.eye.onBlink = () => synth.playBlinkSound(state.eyeMorph);
  scenes.eye.onTearDetach = () => synth.playTearDropSound();

  inputCols.value = String(state.cols);
  valCols.textContent = String(state.cols);

  // Metriche font monospace misurate dal DOM reale
  const metrics = {
    charWFactor: 0.60,
    lineHFactor: 1.06,
    cellAspect: 0.566
  };

  // Stato puntatore normalizzato in [-1, +1]
  const pointer = {
    nx: 0,
    ny: 0,
    active: false,
    lastMove: -10
  };

  let simTime = 0;
  let lastFrameMs = performance.now();
  let fpsSmooth = 60;
  let frameCounter = 0;

  /* ------------------------------------------------------------------------
     Calibrazione Metriche Font & Griglia Responsiva
     ------------------------------------------------------------------------ */
  function measureFontMetrics() {
    const rect = fontProbe.getBoundingClientRect();
    const probeLen = fontProbe.textContent.length || 40;
    if (rect.width > 0 && rect.height > 0) {
      metrics.charWFactor = (rect.width / probeLen) / 20;
      metrics.lineHFactor = rect.height / 20;
      metrics.cellAspect = metrics.charWFactor / metrics.lineHFactor;
    }
  }

  function recalculateLayout() {
    measureFontMetrics();

    const style = window.getComputedStyle(stageEl);
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

    const availW = Math.max(200, stageEl.clientWidth - padX);
    const availH = Math.max(160, stageEl.clientHeight - padY);
    const stageAspect = Math.min(2.25, Math.max(0.72, availW / availH));

    const cols = state.cols;
    const rows = Math.min(115, Math.max(28, Math.round((cols * metrics.cellAspect) / stageAspect)));

    const fontW = availW / (cols * metrics.charWFactor);
    const fontH = availH / (rows * metrics.lineHFactor);
    const fontSize = Math.max(4.5, Math.min(fontW, fontH) * 0.985);

    asciiOutput.style.fontSize = fontSize.toFixed(2) + 'px';
    engine.resize(cols, rows, metrics.cellAspect);
    updateTelemetry();

    if (state.paused) {
      renderSingleFrame();
    }
  }

  /* ------------------------------------------------------------------------
     Aggiornamento Interfaccia & Telemetria
     ------------------------------------------------------------------------ */
  function updateTelemetry() {
    const meta = SCENE_META[state.activeScene];
    let modeLabel = meta.modeTag;
    if (state.activeScene === 'eye') {
      const morphNames = { human: 'UMANO', reptile: 'RETTILE', bionic: 'BIONICO HUD' };
      const moodNames = { alert: 'VIGILE', sleepy: 'ASSONNATO', alarmed: 'ALLARMATO', melancholic: 'MALINCONICO' };
      modeLabel = `${morphNames[state.eyeMorph]} · ${moodNames[state.eyeMood]}`;
    }
    const fpsText = state.paused ? 'PAUSA' : Math.round(fpsSmooth) + ' FPS';
    telemetryEl.textContent = `${engine.cols}×${engine.rows} CHARS · ${fpsText} · ${modeLabel}`;
  }

  function setScene(sceneKey) {
    if (!scenes[sceneKey]) return;
    state.activeScene = sceneKey;

    const meta = SCENE_META[sceneKey];
    sceneIndexEl.textContent = meta.index;
    sceneTitleEl.textContent = meta.title;

    document.querySelectorAll('.scene-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scene === sceneKey);
    });

    const isEye = sceneKey === 'eye';
    eyeControlsSec.classList.toggle('hidden', !isEye);
    eyeQuickBar.classList.toggle('hidden', !isEye);
    btnBlinkDock.classList.toggle('hidden', !isEye);
    btnTearDock.classList.toggle('hidden', !isEye);
    liveMediaBar.classList.toggle('hidden', sceneKey !== 'live');

    updateTelemetry();
    if (state.paused) {
      renderSingleFrame();
    }
  }

  function setTheme(themeName) {
    state.theme = themeName;
    htmlEl.setAttribute('data-theme', themeName);
    document.querySelectorAll('.theme-card').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeChoice === themeName);
    });
    if (state.paused) {
      renderSingleFrame();
    }
  }

  /* ------------------------------------------------------------------------
     Gestione Puntatore, Clic e Drag & Drop File
     ------------------------------------------------------------------------ */
  function updatePointerFromClient(clientX, clientY) {
    pointer.nx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointer.ny = (clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    pointer.active = true;
    pointer.lastMove = simTime;
  }

  window.addEventListener('pointermove', (e) => {
    updatePointerFromClient(e.clientX, e.clientY);
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches.length > 0) {
      updatePointerFromClient(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: true });

  stageEl.addEventListener('click', (e) => {
    if (e.target.closest('.live-media-bar') || e.target.closest('.eye-quick-bar')) return;
    const sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;

    if (state.activeScene === 'eye') {
      scenes.eye.triggerBlink(e.detail >= 2, true);
    }
  });

  // Trascina un'immagine o un video sulla finestra per convertirlo in ASCII!
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) {
      loadUserMediaFile(file);
    }
  });

  /* ------------------------------------------------------------------------
     Webcam & Caricamento Immagini/Video (Opera 05)
     ------------------------------------------------------------------------ */
  function stopWebcam() {
    if (state.webcamStream) {
      state.webcamStream.getTracks().forEach((tr) => tr.stop());
      state.webcamStream = null;
    }
    webcamVideo.srcObject = null;
    btnStartWebcam.innerHTML = '<span>◉ Attiva Webcam</span>';
  }

  async function toggleWebcam() {
    if (state.webcamStream) {
      stopWebcam();
      scenes.live.setSource(null);
      liveStatusText.textContent = 'Webcam disattivata';
      return;
    }

    try {
      liveStatusText.textContent = 'Richiesta accesso fotocamera...';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });
      state.webcamStream = stream;
      webcamVideo.srcObject = stream;
      await webcamVideo.play();
      scenes.live.setSource(webcamVideo, true);
      btnStartWebcam.innerHTML = '<span>■ Ferma Webcam</span>';
      liveStatusText.textContent = 'Flusso webcam attivo in tempo reale';
    } catch (err) {
      liveStatusText.textContent = 'Camera non disponibile: puoi caricare una foto o video';
    }
  }

  function loadUserMediaFile(file) {
    stopWebcam();
    if (state.uploadedUrl) {
      URL.revokeObjectURL(state.uploadedUrl);
    }
    const url = URL.createObjectURL(file);
    state.uploadedUrl = url;
    setScene('live');

    if (file.type.startsWith('video/')) {
      webcamVideo.srcObject = null;
      webcamVideo.src = url;
      webcamVideo.play().catch(() => {});
      scenes.live.setSource(webcamVideo, false);
      liveStatusText.textContent = `Video: ${file.name}`;
    } else if (file.type.startsWith('image/')) {
      const img = new Image();
      img.onload = () => {
        scenes.live.setSource(img, false);
        liveStatusText.textContent = `Immagine: ${file.name}`;
        if (state.paused) renderSingleFrame();
      };
      img.src = url;
    }
  }

  btnStartWebcam.addEventListener('click', toggleWebcam);
  btnUploadMedia.addEventListener('click', () => mediaInput.click());
  mediaInput.addEventListener('change', () => {
    if (mediaInput.files && mediaInput.files[0]) {
      loadUserMediaFile(mediaInput.files[0]);
    }
  });

  /* ------------------------------------------------------------------------
     Collegamento Controlli UI & Scorciatoie Tastiera
     ------------------------------------------------------------------------ */
  document.querySelectorAll('.scene-pill').forEach((btn) => {
    btn.addEventListener('click', () => setScene(btn.dataset.scene));
  });

  document.querySelectorAll('.theme-card').forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.themeChoice));
  });

  document.querySelectorAll('[data-gaze]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.gazeMode = btn.dataset.gaze;
      document.querySelectorAll('[data-gaze]').forEach((b) => {
        b.classList.toggle('active', b.dataset.gaze === state.gazeMode);
      });
      updateTelemetry();
    });
  });

  document.querySelectorAll('[data-morph]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.eyeMorph = btn.dataset.morph;
      document.querySelectorAll('[data-morph]').forEach((b) => {
        b.classList.toggle('active', b.dataset.morph === state.eyeMorph);
      });
      if (state.eyeMorph === 'bionic') {
        synth.playBionicChirp(0);
      }
      updateTelemetry();
    });
  });

  document.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.eyeMood = btn.dataset.mood;
      document.querySelectorAll('[data-mood]').forEach((b) => {
        b.classList.toggle('active', b.dataset.mood === state.eyeMood);
      });
      if (state.eyeMood === 'melancholic') {
        scenes.eye.triggerTear();
      }
      updateTelemetry();
    });
  });

  async function toggleAudioDrone() {
    const active = await synth.toggle();
    audioLed.classList.toggle('on', active);
    btnAudioTop.classList.toggle('hud-btn-accent', active);
    btnAudioPanel.classList.toggle('hud-btn-accent', active);
    audioLabel.textContent = active ? 'Drone Sci-Fi: ON' : 'Drone Sci-Fi: OFF';
    audioPanelLbl.textContent = active ? '🔊 Disattiva Drone Sonoro [M]' : '🔊 Attiva Drone Sonoro [M]';
  }

  btnAudioTop.addEventListener('click', toggleAudioDrone);
  btnAudioPanel.addEventListener('click', toggleAudioDrone);

  inputVolume.addEventListener('input', () => {
    const v = parseInt(inputVolume.value, 10);
    valVolume.textContent = v + '%';
    synth.setVolume(v / 100);
  });

  document.querySelectorAll('[data-iris]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.irisHue = btn.dataset.iris;
      htmlEl.setAttribute('data-iris', state.irisHue);
      document.querySelectorAll('[data-iris]').forEach((b) => {
        b.classList.toggle('active', b.dataset.iris === state.irisHue);
      });
      if (state.theme !== 'iride') {
        setTheme('iride');
      }
    });
  });

  inputPupil.addEventListener('input', () => {
    const v = parseInt(inputPupil.value, 10);
    state.pupilSize = v / 100;
    valPupil.textContent = v + '%';
  });

  selectCharset.addEventListener('change', () => {
    state.charset = selectCharset.value;
    if (state.paused) renderSingleFrame();
  });

  inputCols.addEventListener('input', () => {
    state.cols = parseInt(inputCols.value, 10);
    valCols.textContent = String(state.cols);
    recalculateLayout();
  });

  inputContrast.addEventListener('input', () => {
    const v = parseInt(inputContrast.value, 10) / 100;
    state.contrast = v;
    valContrast.textContent = v.toFixed(2);
    if (state.paused) renderSingleFrame();
  });

  checkEdges.addEventListener('change', () => {
    state.edges = checkEdges.checked;
    if (state.paused) renderSingleFrame();
  });

  checkDither.addEventListener('change', () => {
    state.dither = checkDither.checked;
    if (state.paused) renderSingleFrame();
  });

  checkCrt.addEventListener('change', () => {
    state.crt = checkCrt.checked;
    crtOverlay.classList.toggle('off', !state.crt);
  });

  checkInvert.addEventListener('change', () => {
    state.invert = checkInvert.checked;
    if (state.paused) renderSingleFrame();
  });

  function togglePanel(force) {
    const isOpen = typeof force === 'boolean' ? force : !controlPanel.classList.contains('open');
    controlPanel.classList.toggle('open', isOpen);
    btnTogglePanel.setAttribute('aria-expanded', String(isOpen));
  }

  function toggleUiHidden(force) {
    const hidden = typeof force === 'boolean' ? force : !bodyEl.classList.contains('ui-hidden');
    bodyEl.classList.toggle('ui-hidden', hidden);
    btnRestoreUi.classList.toggle('hidden', !hidden);
    recalculateLayout();
  }

  function togglePause() {
    state.paused = !state.paused;
    pauseLabel.textContent = state.paused ? '▶' : '❚❚';
    updateTelemetry();
  }

  async function copyAsciiFrame() {
    if (!engine.lastPlainText) return;
    try {
      await navigator.clipboard.writeText(engine.lastPlainText);
      copyLabel.textContent = '✓ Copiato!';
      setTimeout(() => {
        copyLabel.textContent = 'Copia ASCII';
      }, 1600);
    } catch (_) {
      copyLabel.textContent = 'Seleziona testo';
      setTimeout(() => {
        copyLabel.textContent = 'Copia ASCII';
      }, 1600);
    }
  }

  function downloadAsciiTxt() {
    if (!engine.lastPlainText) return;
    const blob = new Blob([engine.lastPlainText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atelier-ascii-${state.activeScene}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  btnTogglePanel.addEventListener('click', () => togglePanel());
  btnClosePanel.addEventListener('click', () => togglePanel(false));
  btnHideUi.addEventListener('click', () => toggleUiHidden(true));
  btnRestoreUi.addEventListener('click', () => toggleUiHidden(false));
  btnCopy.addEventListener('click', copyAsciiFrame);
  btnDownload.addEventListener('click', downloadAsciiTxt);
  btnPause.addEventListener('click', togglePause);

  const triggerEyeBlink = () => scenes.eye.triggerBlink(false, true);
  btnBlinkDock.addEventListener('click', triggerEyeBlink);
  btnBlinkPanel.addEventListener('click', triggerEyeBlink);

  const triggerEyeTear = () => {
    if (state.activeScene !== 'eye') setScene('eye');
    scenes.eye.triggerTear();
  };
  btnTearDock.addEventListener('click', triggerEyeTear);
  btnTearPanel.addEventListener('click', triggerEyeTear);

  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    const k = e.key.toLowerCase();
    if (e.code === 'Space') {
      if (state.activeScene === 'eye') {
        e.preventDefault();
        scenes.eye.triggerBlink(false, true);
      }
    } else if (k === '1') setScene('eye');
    else if (k === '2') setScene('blackhole');
    else if (k === '3') setScene('jellyfish');
    else if (k === '4') setScene('sculpture');
    else if (k === '5') setScene('live');
    else if (k === 'l') triggerEyeTear();
    else if (k === 'm') toggleAudioDrone();
    else if (k === 'c') togglePanel();
    else if (k === 'h') toggleUiHidden();
    else if (k === 'p') togglePause();
    else if (k === 'k') copyAsciiFrame();
    else if (e.key === 'Escape') {
      if (bodyEl.classList.contains('ui-hidden')) toggleUiHidden(false);
      else togglePanel(false);
    }
  });

  window.addEventListener('resize', recalculateLayout);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(recalculateLayout);
  }

  /* ------------------------------------------------------------------------
     Ciclo Principale di Rendering ASCII
     ------------------------------------------------------------------------ */
  function renderSingleFrame() {
    engine.clearOverrides();
    const currentScene = scenes[state.activeScene];
    currentScene.render(engine, simTime, pointer, state);

    const colored = state.theme === 'iride';
    const out = engine.render({
      charset: state.charset,
      contrast: state.contrast,
      edges: state.edges,
      dither: state.dither,
      invert: state.invert,
      colored
    });

    if (colored && out.html !== null) {
      asciiOutput.innerHTML = out.html;
    } else {
      asciiOutput.textContent = out.plain;
    }
  }

  function tick(nowMs) {
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    if (!state.paused) {
      simTime += rawDt;
      const instFps = 1 / rawDt;
      fpsSmooth = fpsSmooth * 0.92 + instFps * 0.08;

      const currentScene = scenes[state.activeScene];
      currentScene.update(rawDt, simTime, pointer, state);
      renderSingleFrame();

      // Modula il sintetizzatore Drone Sci-Fi in tempo reale
      if (synth.enabled) {
        if (state.activeScene === 'eye') {
          synth.updateFromEye(scenes.eye.getAudioState(state));
        } else {
          synth.updateFromEye({
            gx: pointer.nx * 0.45,
            gy: -pointer.ny * 0.30,
            speed: 0.25,
            pupil: 0.45,
            blink: 0,
            morph: 'human',
            mood: 'alert'
          });
        }
      }

      frameCounter++;
      if ((frameCounter & 15) === 0) {
        updateTelemetry();
      }
    }

    requestAnimationFrame(tick);
  }

  // Avvio iniziale
  recalculateLayout();
  renderSingleFrame();
  requestAnimationFrame(tick);
})();
