/**
 * app.js — Controlador principal de TiltBall PWA.
 * Une UI, tema claro/oscuro, persistencia total, niveles, controles y Service Worker.
 */
(function () {
  'use strict';

  var state = window.TiltStorage.load();
  var deferredInstallPrompt = null;
  var saveBadgeTimer = null;

  // Referencias DOM
  var el = {
    metaTheme: document.getElementById('metaThemeColor'),
    canvas: document.getElementById('gameCanvas'),
    levelNameDisplay: document.getElementById('levelNameDisplay'),
    hudLevel: document.getElementById('hudLevel'),
    hudStars: document.getElementById('hudStars'),
    hudTime: document.getElementById('hudTime'),
    activeInputLabel: document.getElementById('activeInputLabel'),
    inputDot: document.getElementById('inputDot'),
    tiltBubble: document.getElementById('tiltBubble'),
    tiltReadout: document.getElementById('tiltReadout'),
    saveBadge: document.getElementById('saveBadge'),

    // Botones header
    btnLevels: document.getElementById('btnLevels'),
    btnInstall: document.getElementById('btnInstall'),
    btnSensorQuick: document.getElementById('btnSensorQuick'),
    btnPause: document.getElementById('btnPause'),
    iconPause: document.getElementById('iconPause'),
    iconPlay: document.getElementById('iconPlay'),
    btnRestart: document.getElementById('btnRestart'),
    btnTheme: document.getElementById('btnTheme'),
    iconSun: document.getElementById('iconSun'),
    iconMoon: document.getElementById('iconMoon'),
    btnSettings: document.getElementById('btnSettings'),

    // Overlays
    overlayStart: document.getElementById('overlayStart'),
    startBadge: document.getElementById('startBadge'),
    startTitle: document.getElementById('startTitle'),
    startSubtitle: document.getElementById('startSubtitle'),
    btnStartResume: document.getElementById('btnStartResume'),
    btnEnableMotion: document.getElementById('btnEnableMotion'),
    btnOpenLevelsFromStart: document.getElementById('btnOpenLevelsFromStart'),

    overlayPause: document.getElementById('overlayPause'),
    pauseTitle: document.getElementById('pauseTitle'),
    pauseSubtitle: document.getElementById('pauseSubtitle'),
    btnResume: document.getElementById('btnResume'),
    btnPauseRestart: document.getElementById('btnPauseRestart'),
    btnPauseCalibrate: document.getElementById('btnPauseCalibrate'),

    overlayWin: document.getElementById('overlayWin'),
    winBadge: document.getElementById('winBadge'),
    winTitle: document.getElementById('winTitle'),
    winStars: document.getElementById('winStars'),
    winTime: document.getElementById('winTime'),
    winBestTime: document.getElementById('winBestTime'),
    winAttempts: document.getElementById('winAttempts'),
    btnNextLevel: document.getElementById('btnNextLevel'),
    btnReplayWin: document.getElementById('btnReplayWin'),
    btnWinLevels: document.getElementById('btnWinLevels'),

    // Dock de controles
    touchJoystickWrap: document.getElementById('touchJoystickWrap'),
    joystickBase: document.getElementById('joystickBase'),
    joystickKnob: document.getElementById('joystickKnob'),
    touchDpadWrap: document.getElementById('touchDpadWrap'),
    dpadCalibrate: document.getElementById('dpadCalibrate'),
    btnToggleTouchStyle: document.getElementById('btnToggleTouchStyle'),
    btnCalibrateDock: document.getElementById('btnCalibrateDock'),

    // Modales
    modalLevels: document.getElementById('modalLevels'),
    levelsGrid: document.getElementById('levelsGrid'),
    levelsProgressSummary: document.getElementById('levelsProgressSummary'),

    modalSettings: document.getElementById('modalSettings'),
    themeSegmented: document.getElementById('themeSegmented'),
    rangeSensitivity: document.getElementById('rangeSensitivity'),
    sensitivityValue: document.getElementById('sensitivityValue'),
    sensorStatusText: document.getElementById('sensorStatusText'),
    btnRequestSensor: document.getElementById('btnRequestSensor'),
    btnCalibrateModal: document.getElementById('btnCalibrateModal'),
    selectShowTouch: document.getElementById('selectShowTouch'),
    selectTouchStyle: document.getElementById('selectTouchStyle'),
    chkMouseFollow: document.getElementById('chkMouseFollow'),
    chkSound: document.getElementById('chkSound'),
    chkHaptics: document.getElementById('chkHaptics'),
    btnResetProgress: document.getElementById('btnResetProgress'),

    toastContainer: document.getElementById('toastContainer')
  };

  function formatTime(ms) {
    var totalTenths = Math.floor(Math.max(0, ms) / 100);
    var tenths = totalTenths % 10;
    var totalSec = Math.floor(totalTenths / 10);
    var secs = totalSec % 60;
    var mins = Math.floor(totalSec / 60);
    return (
      String(mins).padStart(2, '0') + ':' +
      String(secs).padStart(2, '0') + '.' +
      String(tenths)
    );
  }

  function showToast(message) {
    var node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    el.toastContainer.appendChild(node);
    setTimeout(function () {
      node.style.opacity = '0';
      node.style.transition = 'opacity 0.25s ease';
      setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 260);
    }, 2400);
  }

  function flashSavedBadge() {
    if (!el.saveBadge) return;
    el.saveBadge.textContent = 'Guardado ✓';
    el.saveBadge.style.opacity = '1';
    clearTimeout(saveBadgeTimer);
    saveBadgeTimer = setTimeout(function () {
      el.saveBadge.textContent = 'Guardado';
    }, 1100);
  }

  function persistState(showIndicator) {
    if (game) {
      var snap = game.getSnapshot();
      state.session.currentLevel = snap.currentLevel;
      state.session.ball = snap.ball;
      state.session.elapsedMs = snap.elapsedMs;
      state.session.collectedStars = snap.collectedStars;
      state.session.checkpointReached = snap.checkpointReached;
      state.session.attempts = snap.attempts;
    }
    window.TiltStorage.save(state);
    if (showIndicator) flashSavedBadge();
  }

  function applyTheme(theme, saveNow) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    if (el.metaTheme) {
      el.metaTheme.setAttribute('content', state.theme === 'dark' ? '#0b1120' : '#f1f5f9');
    }
    el.iconSun.hidden = state.theme === 'light';
    el.iconMoon.hidden = state.theme === 'dark';

    var segButtons = el.themeSegmented.querySelectorAll('[data-theme-choice]');
    segButtons.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-theme-choice') === state.theme);
    });

    if (game) game.setTheme(state.theme);
    if (saveNow) persistState(true);
  }

  function isTouchDevice() {
    return (
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth <= 820
    );
  }

  function updateTouchControlsVisibility() {
    var mode = state.settings.showTouchControls;
    var style = state.settings.touchControlStyle;
    var show = mode === 'always' || (mode === 'auto' && (isTouchDevice() || window.innerWidth <= 820));

    el.touchJoystickWrap.hidden = !(show && style === 'joystick');
    el.touchDpadWrap.hidden = !(show && style === 'dpad');
  }

  function updateHudHeader() {
    var lvl = game.level;
    var totalLevels = window.TiltLevels.LIST.length;
    el.levelNameDisplay.textContent = 'Nivel ' + lvl.id + ' · ' + lvl.name;
    el.hudLevel.textContent = lvl.id + '/' + totalLevels;
    el.hudStars.textContent = game.collectedStars.length + '/' + lvl.stars.length;
    el.hudTime.textContent = formatTime(game.elapsedMs);
  }

  function updatePauseIcons() {
    var isPaused = game.paused;
    el.iconPause.hidden = isPaused;
    el.iconPlay.hidden = !isPaused;
  }

  function setView(viewName, saveNow) {
    state.session.activeView = viewName;

    el.overlayStart.hidden = viewName !== 'start';
    el.overlayPause.hidden = viewName !== 'paused';
    el.overlayWin.hidden = viewName !== 'win';
    el.modalLevels.hidden = viewName !== 'levels';
    el.modalSettings.hidden = viewName !== 'settings';

    if (viewName === 'playing') {
      state.session.hasStarted = true;
      game.start();
    } else {
      game.pause();
    }

    if (viewName === 'levels') {
      renderLevelsModal();
    }

    updatePauseIcons();
    if (saveNow !== false) persistState(true);
  }

  function renderLevelsModal() {
    var list = window.TiltLevels.LIST;
    var completedCount = 0;
    var totalStars = 0;
    var maxStars = list.length * 3;
    el.levelsGrid.innerHTML = '';

    list.forEach(function (lvl) {
      var stats = state.progress.levels[lvl.id] || { completed: false, bestTime: null, bestStars: 0 };
      if (stats.completed) completedCount++;
      totalStars += stats.bestStars || 0;

      var unlocked = lvl.id <= state.progress.unlockedLevel;
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card' + (lvl.id === game.level.id ? ' current' : '');
      card.disabled = !unlocked;

      var starsStr = '';
      for (var i = 0; i < 3; i++) {
        starsStr += i < (stats.bestStars || 0) ? '★' : '☆';
      }

      card.innerHTML =
        '<div class="level-card-top">' +
          '<span class="level-card-num">NIVEL ' + lvl.id + '</span>' +
          '<span>' + (unlocked ? (stats.completed ? 'Completado' : 'Disponible') : '🔒 Bloqueado') + '</span>' +
        '</div>' +
        '<div class="level-card-title">' + lvl.name + '</div>' +
        '<div class="level-card-desc">' + lvl.description + '</div>' +
        '<div class="level-card-footer">' +
          '<span class="level-stars">' + starsStr + '</span>' +
          '<span class="level-best">' + (stats.bestTime ? formatTime(stats.bestTime) : 'Meta: ' + lvl.parTime + 's') + '</span>' +
        '</div>';

      if (unlocked) {
        card.addEventListener('click', function () {
          selectAndPlayLevel(lvl.id);
        });
      }
      el.levelsGrid.appendChild(card);
    });

    el.levelsProgressSummary.textContent =
      completedCount + ' de ' + list.length + ' completados · ' + totalStars + '/' + maxStars + ' estrellas';
  }

  function selectAndPlayLevel(levelId) {
    state.session.lastWinInfo = null;
    game.loadLevel(levelId, null);
    updateHudHeader();
    setView('playing', true);
    showToast('Nivel ' + levelId + ': ' + game.level.name);
  }

  function showWinOverlay(info) {
    var lvl = window.TiltLevels.getById(info.levelId);
    var prev = state.progress.levels[info.levelId] || { completed: false, bestTime: null, bestStars: 0 };

    // Calcular estrellas ganadas: mínimo 1 por llegar a la meta, +1 si juntó >=2 estrellas o parTime, 3 si juntó todas
    var earnedStars = Math.max(1, info.starsCollected);
    var isNewRecord = !prev.bestTime || info.elapsedMs < prev.bestTime;

    state.progress.levels[info.levelId] = {
      completed: true,
      bestTime: isNewRecord ? info.elapsedMs : prev.bestTime,
      bestStars: Math.max(prev.bestStars || 0, earnedStars)
    };

    var totalLevels = window.TiltLevels.LIST.length;
    if (info.levelId >= state.progress.unlockedLevel && info.levelId < totalLevels) {
      state.progress.unlockedLevel = info.levelId + 1;
    }

    state.session.lastWinInfo = {
      levelId: info.levelId,
      elapsedMs: info.elapsedMs,
      earnedStars: earnedStars,
      bestTime: state.progress.levels[info.levelId].bestTime,
      attempts: info.attempts,
      isNewRecord: isNewRecord
    };

    populateWinCard(state.session.lastWinInfo, lvl);
    setView('win', true);
  }

  function populateWinCard(winInfo, lvl) {
    var totalLevels = window.TiltLevels.LIST.length;
    el.winBadge.textContent = winInfo.isNewRecord ? '¡Nuevo récord!' : '¡Meta alcanzada!';
    el.winTitle.textContent = 'Nivel ' + lvl.id + ' · ' + lvl.name;

    var starsText = '';
    for (var i = 0; i < 3; i++) {
      starsText += i < winInfo.earnedStars ? '★' : '☆';
    }
    el.winStars.textContent = starsText;
    el.winTime.textContent = formatTime(winInfo.elapsedMs);
    el.winBestTime.textContent = formatTime(winInfo.bestTime);
    el.winAttempts.textContent = String(winInfo.attempts || 1);

    if (lvl.id < totalLevels) {
      el.btnNextLevel.textContent = 'Siguiente nivel (' + (lvl.id + 1) + ')';
      el.btnNextLevel.hidden = false;
    } else {
      el.btnNextLevel.textContent = '¡Completaste todos! Jugar Nivel 1';
      el.btnNextLevel.hidden = false;
    }
  }

  // Inicializar motor del juego
  var game = new window.TiltGame(el.canvas, {
    onBeforeFrame: function (dt) {
      var vec = controls.update(dt);
      game.setTiltVector(vec.x, vec.y);

      // Actualizar indicador de burbuja e inclinación
      var bx = vec.x * 9;
      var by = vec.y * 9;
      el.tiltBubble.style.transform = 'translate(calc(-50% + ' + bx.toFixed(1) + 'px), calc(-50% + ' + by.toFixed(1) + 'px))';
      el.tiltReadout.textContent = Math.round(vec.x * 30) + '°, ' + Math.round(vec.y * 30) + '°';
      el.activeInputLabel.textContent = controls.activeSource;
    },
    onHudTick: function (elapsedMs, stars, totalStars) {
      el.hudTime.textContent = formatTime(elapsedMs);
      el.hudStars.textContent = stars + '/' + totalStars;
    },
    onStarCollected: function (stars, total) {
      el.hudStars.textContent = stars + '/' + total;
      showToast('★ Estrella ' + stars + ' de ' + total + ' recolectada');
    },
    onCheckpoint: function () {
      showToast('✓ Punto de control alcanzado');
    },
    onLevelWin: function (info) {
      showWinOverlay(info);
    },
    onStateChange: function (important) {
      persistState(important);
    }
  });

  // Inicializar controles unificados
  var controls = new window.TiltControls({
    canvas: el.canvas,
    joystickBase: el.joystickBase,
    joystickKnob: el.joystickKnob,
    dpadButtons: Array.prototype.slice.call(document.querySelectorAll('.dpad-btn[data-dir]')),
    calibration: state.settings.calibration,
    onSensorStatus: function (status, message) {
      el.sensorStatusText.textContent = message;
      var active = status === 'receiving' || status === 'active';
      el.inputDot.classList.toggle('sensor-on', active);
      el.btnSensorQuick.classList.toggle('active', active);
    },
    onCalibrationChange: function (cal) {
      state.settings.calibration = cal;
      persistState(true);
    }
  });

  // Aplicar preferencias guardadas
  function syncSettingsUI() {
    el.rangeSensitivity.value = String(state.settings.sensitivity);
    el.sensitivityValue.textContent = Number(state.settings.sensitivity).toFixed(1) + 'x';
    el.selectShowTouch.value = state.settings.showTouchControls;
    el.selectTouchStyle.value = state.settings.touchControlStyle;
    el.chkMouseFollow.checked = !!state.settings.mouseFollow;
    el.chkSound.checked = !!state.settings.soundEnabled;
    el.chkHaptics.checked = !!state.settings.hapticsEnabled;

    game.setSensitivity(state.settings.sensitivity);
    controls.setMouseFollow(state.settings.mouseFollow);
    window.TiltAudio.setEnabled(state.settings.soundEnabled);
    window.TiltAudio.setHaptics(state.settings.hapticsEnabled);
    updateTouchControlsVisibility();
  }

  // Restaurar estado exacto de la última sesión
  function restoreSession() {
    applyTheme(state.theme, false);
    syncSettingsUI();

    var savedLevel = Math.min(state.session.currentLevel || 1, state.progress.unlockedLevel || 1);
    game.loadLevel(savedLevel, state.session);
    updateHudHeader();

    // Respetar hash de shortcuts del manifest si se abrió desde acceso directo
    if (window.location.hash === '#levels') {
      setView('levels', false);
      return;
    }

    var view = state.session.activeView || 'start';
    if (view === 'win' && state.session.lastWinInfo) {
      populateWinCard(state.session.lastWinInfo, game.level);
      setView('win', false);
    } else if (view === 'levels' || view === 'settings') {
      setView(view, false);
    } else if (state.session.hasStarted && (view === 'playing' || view === 'paused')) {
      // Si cerró en medio de la partida, restauramos la posición exacta y pausamos de forma segura
      el.pauseTitle.textContent = '¡Bienvenido de nuevo!';
      el.pauseSubtitle.textContent =
        'Restauramos el Nivel ' + game.level.id + ' exactamente donde lo dejaste (' +
        formatTime(game.elapsedMs) + ', ' + game.collectedStars.length + '/' + game.level.stars.length + ' ★).';
      setView('paused', false);
    } else {
      setView('start', false);
    }

    // Iniciar loop de renderizado (en pausa muestra animaciones suaves y lee controles al reanudar)
    game.startLoop();
  }

  // Eventos de UI
  el.btnStartResume.addEventListener('click', function () {
    window.TiltAudio.init();
    setView('playing', true);
  });

  el.btnEnableMotion.addEventListener('click', function () {
    window.TiltAudio.init();
    controls.requestSensorPermission().then(function (ok) {
      if (ok) {
        controls.calibrate();
        showToast('Acelerómetro activado y calibrado');
      } else {
        showToast('Usá teclado, mouse o joystick táctil');
      }
      setView('playing', true);
    });
  });

  el.btnOpenLevelsFromStart.addEventListener('click', function () {
    setView('levels', true);
  });

  el.btnPause.addEventListener('click', function () {
    if (state.session.activeView === 'playing') {
      el.pauseTitle.textContent = 'Juego en pausa';
      el.pauseSubtitle.textContent = 'Tu posición exacta, estrellas, nivel y tema están guardados.';
      setView('paused', true);
    } else {
      setView('playing', true);
    }
  });

  el.btnResume.addEventListener('click', function () {
    window.TiltAudio.init();
    setView('playing', true);
  });

  el.btnRestart.addEventListener('click', function () {
    window.TiltAudio.init();
    state.session.lastWinInfo = null;
    game.restartLevel();
    updateHudHeader();
    setView('playing', true);
    showToast('Nivel reiniciado');
  });

  el.btnPauseRestart.addEventListener('click', function () {
    el.btnRestart.click();
  });

  function handleCalibrate() {
    controls.requestSensorPermission().then(function () {
      controls.calibrate();
      showToast('Inclinación calibrada al ángulo actual');
    });
  }

  el.btnSensorQuick.addEventListener('click', handleCalibrate);
  el.btnPauseCalibrate.addEventListener('click', handleCalibrate);
  el.btnCalibrateDock.addEventListener('click', handleCalibrate);
  el.btnCalibrateModal.addEventListener('click', handleCalibrate);
  el.dpadCalibrate.addEventListener('click', handleCalibrate);

  el.btnRequestSensor.addEventListener('click', function () {
    controls.requestSensorPermission().then(function (ok) {
      showToast(ok ? 'Sensor de inclinación activado' : 'Sensor no disponible o bloqueado');
    });
  });

  el.btnTheme.addEventListener('click', function () {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
    showToast(state.theme === 'dark' ? 'Modo oscuro activado' : 'Modo claro activado');
  });

  el.themeSegmented.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-theme-choice]');
    if (!btn) return;
    applyTheme(btn.getAttribute('data-theme-choice'), true);
  });

  el.btnLevels.addEventListener('click', function () {
    setView('levels', true);
  });

  el.btnSettings.addEventListener('click', function () {
    setView('settings', true);
  });

  el.btnNextLevel.addEventListener('click', function () {
    var total = window.TiltLevels.LIST.length;
    var nextId = game.level.id < total ? game.level.id + 1 : 1;
    selectAndPlayLevel(nextId);
  });

  el.btnReplayWin.addEventListener('click', function () {
    selectAndPlayLevel(game.level.id);
  });

  el.btnWinLevels.addEventListener('click', function () {
    setView('levels', true);
  });

  // Cerrar modales
  document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetView = state.session.hasStarted ? 'paused' : 'start';
      if (targetView === 'paused') {
        el.pauseTitle.textContent = 'Partida lista';
        el.pauseSubtitle.textContent = 'Tocá "Continuar" para retomar exactamente donde estabas.';
      }
      setView(targetView, true);
    });
  });

  [el.modalLevels, el.modalSettings].forEach(function (backdrop) {
    backdrop.addEventListener('click', function (ev) {
      if (ev.target === backdrop) {
        setView(state.session.hasStarted ? 'paused' : 'start', true);
      }
    });
  });

  // Ajustes en tiempo real
  el.rangeSensitivity.addEventListener('input', function () {
    state.settings.sensitivity = parseFloat(el.rangeSensitivity.value) || 1.0;
    el.sensitivityValue.textContent = state.settings.sensitivity.toFixed(1) + 'x';
    game.setSensitivity(state.settings.sensitivity);
    persistState(true);
  });

  el.selectShowTouch.addEventListener('change', function () {
    state.settings.showTouchControls = el.selectShowTouch.value;
    updateTouchControlsVisibility();
    persistState(true);
  });

  el.selectTouchStyle.addEventListener('change', function () {
    state.settings.touchControlStyle = el.selectTouchStyle.value;
    updateTouchControlsVisibility();
    persistState(true);
  });

  el.btnToggleTouchStyle.addEventListener('click', function () {
    state.settings.touchControlStyle = state.settings.touchControlStyle === 'joystick' ? 'dpad' : 'joystick';
    if (state.settings.showTouchControls === 'never') {
      state.settings.showTouchControls = 'always';
    } else if (state.settings.showTouchControls === 'auto' && !isTouchDevice() && window.innerWidth > 820) {
      state.settings.showTouchControls = 'always';
    }
    syncSettingsUI();
    persistState(true);
    showToast(state.settings.touchControlStyle === 'joystick' ? 'Control táctil: Joystick' : 'Control táctil: Cruceta');
  });

  el.chkMouseFollow.addEventListener('change', function () {
    state.settings.mouseFollow = el.chkMouseFollow.checked;
    controls.setMouseFollow(state.settings.mouseFollow);
    persistState(true);
    showToast(state.settings.mouseFollow ? 'Modo Imán con Mouse activado' : 'Modo Imán con Mouse desactivado');
  });

  el.chkSound.addEventListener('change', function () {
    state.settings.soundEnabled = el.chkSound.checked;
    window.TiltAudio.setEnabled(state.settings.soundEnabled);
    persistState(true);
  });

  el.chkHaptics.addEventListener('change', function () {
    state.settings.hapticsEnabled = el.chkHaptics.checked;
    window.TiltAudio.setHaptics(state.settings.hapticsEnabled);
    persistState(true);
  });

  el.btnResetProgress.addEventListener('click', function () {
    if (!window.confirm('¿Seguro que querés borrar todos los niveles desbloqueados, tiempos y ajustes guardados?')) {
      return;
    }
    state = window.TiltStorage.reset();
    restoreSession();
    showToast('Progreso y ajustes restablecidos');
  });

  // Atajos de teclado globales (Espacio = Pausa/Reanudar, R = Reiniciar, Escape = Cerrar/Pausar)
  window.addEventListener('keydown', function (ev) {
    if (ev.code === 'Space') {
      ev.preventDefault();
      if (state.session.activeView === 'playing') {
        el.pauseTitle.textContent = 'Juego en pausa';
        el.pauseSubtitle.textContent = 'Tu posición exacta, estrellas, nivel y tema están guardados.';
        setView('paused', true);
      } else if (state.session.activeView === 'paused' || state.session.activeView === 'start') {
        window.TiltAudio.init();
        setView('playing', true);
      }
    } else if (ev.code === 'KeyR' && !ev.ctrlKey && !ev.metaKey) {
      if (state.session.activeView === 'playing' || state.session.activeView === 'paused') {
        el.btnRestart.click();
      }
    } else if (ev.code === 'Escape') {
      if (state.session.activeView === 'levels' || state.session.activeView === 'settings') {
        setView(state.session.hasStarted ? 'paused' : 'start', true);
      } else if (state.session.activeView === 'playing') {
        setView('paused', true);
      }
    }
  });

  // Guardar siempre al salir, ocultar pestaña o cambiar de app
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      persistState(false);
    }
  });
  window.addEventListener('pagehide', function () {
    persistState(false);
  });
  window.addEventListener('beforeunload', function () {
    persistState(false);
  });

  // Redimensionado responsivo
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      game.resize();
      updateTouchControlsVisibility();
    }, 60);
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () {
      game.resize();
      updateTouchControlsVisibility();
    }, 180);
  });

  // Instalación PWA (beforeinstallprompt)
  window.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault();
    deferredInstallPrompt = ev;
    el.btnInstall.hidden = false;
  });

  el.btnInstall.addEventListener('click', function () {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(function (choice) {
      if (choice.outcome === 'accepted') {
        showToast('¡TiltBall instalado en tu dispositivo!');
      }
      deferredInstallPrompt = null;
      el.btnInstall.hidden = true;
    });
  });

  window.addEventListener('appinstalled', function () {
    el.btnInstall.hidden = true;
    showToast('Aplicación instalada correctamente');
  });

  // Registrar Service Worker para soporte offline
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  // Arrancar restaurando exactamente donde quedó el usuario
  restoreSession();
})();
