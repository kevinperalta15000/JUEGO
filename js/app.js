/* === BLOQUE 1: INICIO DEL CONTROLADOR PRINCIPAL === */
(function () {                                           // Función privada para aislar la app
  'use strict';                                          // Activa modo estricto de JavaScript

  /* === BLOQUE 2: ESTADO Y ELEMENTOS DEL HTML === */
  var state = window.TiltStorage.load();                 // Carga última partida y ajustes guardados
  var deferredInstallPrompt = null;                      // Guarda evento para instalar PWA luego
  var saveBadgeTimer = null;                             // Temporizador para el aviso "Guardado ✓"

  var el = {                                             // Referencias a todos los elementos HTML
    metaTheme: document.getElementById('metaThemeColor'),         // Color de barra del celular
    canvas: document.getElementById('gameCanvas'),                // Tablero donde se dibuja el juego
    levelNameDisplay: document.getElementById('levelNameDisplay'), // Nombre del nivel en cabecera
    hudLevel: document.getElementById('hudLevel'),                // Texto "1/6" de nivel
    hudStars: document.getElementById('hudStars'),                // Texto "0/3" de estrellas
    hudTime: document.getElementById('hudTime'),                  // Cronómetro en cabecera
    activeInputLabel: document.getElementById('activeInputLabel'), // Texto del control en uso
    inputDot: document.getElementById('inputDot'),                // Punto luminoso de estado
    tiltBubble: document.getElementById('tiltBubble'),            // Burbuja móvil de inclinación
    tiltReadout: document.getElementById('tiltReadout'),          // Texto de grados (ej. 10°, 0°)
    saveBadge: document.getElementById('saveBadge'),              // Pastilla verde "Guardado"

    btnLevels: document.getElementById('btnLevels'),              // Botón para abrir selector de niveles
    btnInstall: document.getElementById('btnInstall'),            // Botón para instalar la PWA
    btnSensorQuick: document.getElementById('btnSensorQuick'),    // Botón izq: inclinación / joystick
    btnPause: document.getElementById('btnPause'),                // Botón pausar o reanudar
    iconPause: document.getElementById('iconPause'),              // Ícono de pausa (||)
    iconPlay: document.getElementById('iconPlay'),                // Ícono de reanudar (▶)
    btnRestart: document.getElementById('btnRestart'),            // Botón reiniciar nivel
    btnTheme: document.getElementById('btnTheme'),                // Botón modo claro / oscuro
    iconSun: document.getElementById('iconSun'),                  // Ícono de sol
    iconMoon: document.getElementById('iconMoon'),                // Ícono de luna
    btnSettings: document.getElementById('btnSettings'),          // Botón abrir ajustes

    overlayStart: document.getElementById('overlayStart'),        // Pantalla de bienvenida
    startBadge: document.getElementById('startBadge'),            // Etiqueta superior de bienvenida
    startTitle: document.getElementById('startTitle'),            // Título de bienvenida
    startSubtitle: document.getElementById('startSubtitle'),      // Subtítulo de bienvenida
    btnStartResume: document.getElementById('btnStartResume'),    // Botón "Jugar"
    btnEnableMotion: document.getElementById('btnEnableMotion'),  // Botón "Activar Inclinación"
    btnOpenLevelsFromStart: document.getElementById('btnOpenLevelsFromStart'), // Botón "Elegir nivel"

    overlayPause: document.getElementById('overlayPause'),        // Pantalla de pausa
    pauseTitle: document.getElementById('pauseTitle'),            // Título de pausa
    pauseSubtitle: document.getElementById('pauseSubtitle'),      // Subtítulo de pausa
    btnResume: document.getElementById('btnResume'),              // Botón "Continuar"
    btnPauseRestart: document.getElementById('btnPauseRestart'),  // Botón reiniciar desde pausa
    btnPauseCalibrate: document.getElementById('btnPauseCalibrate'), // Botón calibrar desde pausa

    overlayWin: document.getElementById('overlayWin'),            // Pantalla de nivel ganado
    winBadge: document.getElementById('winBadge'),                // Etiqueta "¡Meta alcanzada!"
    winTitle: document.getElementById('winTitle'),                // Nombre del nivel ganado
    winStars: document.getElementById('winStars'),                // Estrellas ganadas (★★★)
    winTime: document.getElementById('winTime'),                  // Tiempo logrado
    winBestTime: document.getElementById('winBestTime'),          // Mejor tiempo histórico
    winAttempts: document.getElementById('winAttempts'),          // Cantidad de intentos
    btnNextLevel: document.getElementById('btnNextLevel'),        // Botón pasar al siguiente nivel
    btnReplayWin: document.getElementById('btnReplayWin'),        // Botón repetir nivel
    btnWinLevels: document.getElementById('btnWinLevels'),        // Botón abrir niveles al ganar

    touchJoystickWrap: document.getElementById('touchJoystickWrap'), // Contenedor del joystick
    joystickBase: document.getElementById('joystickBase'),        // Círculo base del joystick
    joystickKnob: document.getElementById('joystickKnob'),        // Bolita móvil del joystick
    touchDpadWrap: document.getElementById('touchDpadWrap'),      // Contenedor de la cruceta
    dpadCalibrate: document.getElementById('dpadCalibrate'),      // Botón central de la cruceta
    btnToggleTouchStyle: document.getElementById('btnToggleTouchStyle'), // Alternar joystick/cruceta
    btnCalibrateDock: document.getElementById('btnCalibrateDock'), // Calibrar desde barra inferior

    modalLevels: document.getElementById('modalLevels'),          // Ventana de niveles
    levelsGrid: document.getElementById('levelsGrid'),            // Grilla de tarjetas de nivel
    levelsProgressSummary: document.getElementById('levelsProgressSummary'), // Resumen de avance

    modalSettings: document.getElementById('modalSettings'),      // Ventana de ajustes
    themeSegmented: document.getElementById('themeSegmented'),    // Selector claro/oscuro en ajustes
    rangeSensitivity: document.getElementById('rangeSensitivity'), // Barra de sensibilidad
    sensitivityValue: document.getElementById('sensitivityValue'), // Texto "1.0x"
    sensorStatusText: document.getElementById('sensorStatusText'), // Estado del acelerómetro
    btnRequestSensor: document.getElementById('btnRequestSensor'), // Botón activar/desactivar sensor
    btnCalibrateModal: document.getElementById('btnCalibrateModal'), // Botón calibrar en ajustes
    selectShowTouch: document.getElementById('selectShowTouch'),  // Menú mostrar control táctil
    selectTouchStyle: document.getElementById('selectTouchStyle'), // Menú joystick o cruceta
    chkMouseFollow: document.getElementById('chkMouseFollow'),    // Casilla Modo Imán con Mouse
    chkSound: document.getElementById('chkSound'),                // Casilla efectos de sonido
    chkHaptics: document.getElementById('chkHaptics'),            // Casilla vibración celular
    btnResetProgress: document.getElementById('btnResetProgress'), // Botón borrar progreso

    toastContainer: document.getElementById('toastContainer')     // Caja de mensajes flotantes
  };                                                     // Fin objeto el

  /* === BLOQUE 3: UTILIDADES (RELOJ, AVISOS Y GUARDADO) === */
  function formatTime(ms) {                              // Convierte milisegundos a MM:SS.d
    var totalTenths = Math.floor(Math.max(0, ms) / 100); // Calcula décimas totales
    var tenths = totalTenths % 10;                       // Obtiene la décima (0..9)
    var totalSec = Math.floor(totalTenths / 10);         // Calcula segundos totales
    var secs = totalSec % 60;                            // Segundos del minuto (0..59)
    var mins = Math.floor(totalSec / 60);                // Minutos completos
    return (                                             // Devuelve texto con ceros adelante
      String(mins).padStart(2, '0') + ':' +
      String(secs).padStart(2, '0') + '.' +
      String(tenths)
    );                                                   // Fin return
  }                                                      // Fin de formatTime

  function showToast(message) {                          // Muestra un aviso breve arriba
    var node = document.createElement('div');            // Crea etiqueta div
    node.className = 'toast';                            // Aplica clase visual
    node.textContent = message;                          // Escribe el mensaje
    el.toastContainer.appendChild(node);                 // Lo muestra en pantalla
    setTimeout(function () {                             // Espera 2.4 segundos
      node.style.opacity = '0';                          // Desvanece suavemente
      node.style.transition = 'opacity 0.25s ease';      // Animación de salida
      setTimeout(function () {                           // Espera a que desaparezca
        if (node.parentNode) node.parentNode.removeChild(node); // Lo quita del HTML
      }, 260);                                           // Fin espera borrado
    }, 2400);                                            // Fin espera visible
  }                                                      // Fin de showToast

  function flashSavedBadge() {                           // Parpadea "Guardado ✓" al guardar
    if (!el.saveBadge) return;                           // Sale si falta el elemento
    el.saveBadge.textContent = 'Guardado ✓';             // Muestra tilde de confirmación
    el.saveBadge.style.opacity = '1';                    // Asegura visibilidad
    clearTimeout(saveBadgeTimer);                        // Reinicia temporizador previo
    saveBadgeTimer = setTimeout(function () {            // Después de 1.1 segundos
      el.saveBadge.textContent = 'Guardado';             // Vuelve al texto normal
    }, 1100);                                            // Fin temporizador
  }                                                      // Fin de flashSavedBadge

  function persistState(showIndicator) {                 // Guarda toda la app en localStorage
    if (game) {                                          // Si el motor ya está creado
      var snap = game.getSnapshot();                     // Toma foto exacta del tablero
      state.session.currentLevel = snap.currentLevel;    // Guarda nivel actual
      state.session.ball = snap.ball;                    // Guarda posición y velocidad de pelota
      state.session.elapsedMs = snap.elapsedMs;          // Guarda tiempo jugado
      state.session.collectedStars = snap.collectedStars; // Guarda estrellas agarradas
      state.session.checkpointReached = snap.checkpointReached; // Guarda estado checkpoint
      state.session.attempts = snap.attempts;            // Guarda cantidad de intentos
    }                                                    // Fin copia de sesión
    window.TiltStorage.save(state);                      // Escribe todo en localStorage
    if (showIndicator) flashSavedBadge();                // Muestra "Guardado ✓" si corresponde
  }                                                      // Fin de persistState

  /* === BLOQUE 4: TEMA CLARO/OSCURO Y BOTÓN INCLINACIÓN === */
  function applyTheme(theme, saveNow) {                  // Aplica modo claro u oscuro
    state.theme = theme === 'light' ? 'light' : 'dark';  // Valida y guarda tema elegido
    document.documentElement.setAttribute('data-theme', state.theme); // Cambia paleta CSS
    if (el.metaTheme) {                                  // Actualiza color de barra del móvil
      el.metaTheme.setAttribute('content', state.theme === 'dark' ? '#0b1120' : '#f1f5f9');
    }                                                    // Fin meta theme-color
    el.iconSun.hidden = state.theme === 'light';         // Muestra sol solo en modo oscuro
    el.iconMoon.hidden = state.theme === 'dark';         // Muestra luna solo en modo claro

    var segButtons = el.themeSegmented.querySelectorAll('[data-theme-choice]'); // Botones en ajustes
    segButtons.forEach(function (btn) {                  // Recorre botones Claro/Oscuro
      btn.classList.toggle('active', btn.getAttribute('data-theme-choice') === state.theme); // Marca activo
    });                                                  // Fin forEach

    if (game) game.setTheme(state.theme);                // Redibuja el tablero con nuevos colores
    if (saveNow) persistState(true);                     // Guarda el tema elegido
  }                                                      // Fin de applyTheme

  function updateTouchControlsVisibility() {             // Muestra u oculta el joystick inferior
    var tiltOn = !!state.settings.tiltEnabled;           // Revisa si inclinación está activa
    var mode = state.settings.showTouchControls;         // Preferencia de visibilidad
    var style = state.settings.touchControlStyle;        // 'joystick' o 'dpad'

    var show = !tiltOn && mode !== 'never';              // Si inclinación está ON, desaparece el joystick

    el.touchJoystickWrap.hidden = !(show && style === 'joystick'); // Muestra/oculta joystick
    el.touchDpadWrap.hidden = !(show && style === 'dpad');         // Muestra/oculta cruceta
    document.body.classList.toggle('tilt-mode-active', !show);     // Agranda tablero si no hay joystick

    if (game) {                                          // Reajusta tamaño del canvas suavemente
      setTimeout(function () {                           // Espera 30 ms a que CSS cambie tamaño
        game.resize();                                   // Recalcula resolución HiDPI
      }, 30);                                            // Fin espera
    }                                                    // Fin if game
  }                                                      // Fin de updateTouchControlsVisibility

  function applyTiltMode(enabled, saveNow, showFeedback) { // Alterna entre inclinación y joystick
    var isOn = !!enabled;                                // Convierte a verdadero/falso
    state.settings.tiltEnabled = isOn;                   // Guarda la elección en ajustes

    el.btnSensorQuick.classList.toggle('active', isOn);  // Pinta botón izquierdo si está activo
    el.btnSensorQuick.setAttribute('aria-pressed', String(isOn)); // Estado accesible del botón
    el.btnSensorQuick.title = isOn                       // Cambia texto emergente de ayuda
      ? 'Inclinación ACTIVADA (joystick oculto) — Tocá para volver al joystick'
      : 'Inclinación DESACTIVADA (usando joystick) — Tocá para activar inclinación';
    el.inputDot.classList.toggle('sensor-on', isOn);     // Cambia punto de estado a verde

    el.btnRequestSensor.textContent = isOn               // Sincroniza texto del botón en Ajustes
      ? 'Desactivar inclinación (mostrar joystick)'
      : 'Activar inclinación (ocultar joystick)';

    controls.setTiltEnabled(isOn);                       // Activa o apaga lectura del acelerómetro
    updateTouchControlsVisibility();                     // Oculta o vuelve a mostrar el joystick

    if (isOn) {                                          // Si acaba de encender inclinación
      controls.requestSensorPermission().then(function (ok) { // Pide permiso en iOS si hace falta
        if (ok) controls.calibrate();                    // Calibra el centro automáticamente
      });                                                // Fin permiso
      if (showFeedback) showToast('Inclinación activada (joystick oculto)'); // Aviso visual
    } else {                                             // Si apagó inclinación
      if (showFeedback) showToast('Inclinación desactivada (joystick visible)'); // Aviso visual
    }                                                    // Fin if/else

    if (saveNow) persistState(true);                     // Guarda modo elegido en localStorage
  }                                                      // Fin de applyTiltMode

  /* === BLOQUE 5: HUD, VISTAS Y SELECTOR DE NIVELES === */
  function updateHudHeader() {                           // Refresca textos de la barra superior
    var lvl = game.level;                                // Nivel actual
    var totalLevels = window.TiltLevels.LIST.length;     // Total de niveles (6)
    el.levelNameDisplay.textContent = 'Nivel ' + lvl.id + ' · ' + lvl.name; // Título del nivel
    el.hudLevel.textContent = lvl.id + '/' + totalLevels;                   // Indicador "1/6"
    el.hudStars.textContent = game.collectedStars.length + '/' + lvl.stars.length; // Estrellas
    el.hudTime.textContent = formatTime(game.elapsedMs);                    // Reloj
  }                                                      // Fin de updateHudHeader

  function updatePauseIcons() {                          // Alterna ícono Pausa / Play
    var isPaused = game.paused;                          // Consulta si el juego está pausado
    el.iconPause.hidden = isPaused;                      // Oculta || si está pausado
    el.iconPlay.hidden = !isPaused;                      // Muestra ▶ si está pausado
  }                                                      // Fin de updatePauseIcons

  function setView(viewName, saveNow) {                  // Cambia qué pantalla/modal está visible
    state.session.activeView = viewName;                 // Guarda el nombre de la vista actual

    el.overlayStart.hidden = viewName !== 'start';       // Solo visible en inicio
    el.overlayPause.hidden = viewName !== 'paused';      // Solo visible en pausa
    el.overlayWin.hidden = viewName !== 'win';           // Solo visible al ganar
    el.modalLevels.hidden = viewName !== 'levels';       // Solo visible en niveles
    el.modalSettings.hidden = viewName !== 'settings';   // Solo visible en ajustes

    if (viewName === 'playing') {                        // Si pasó a jugar
      state.session.hasStarted = true;                   // Marca que ya inició la partida
      game.start();                                      // Reanuda la física
    } else {                                             // Si abrió pausa, inicio o modal
      game.pause();                                      // Detiene la física
    }                                                    // Fin if/else

    if (viewName === 'levels') {                         // Si abrió el selector de niveles
      renderLevelsModal();                               // Dibuja las tarjetas actualizadas
    }                                                    // Fin if levels

    updatePauseIcons();                                  // Actualiza botón de pausa
    if (saveNow !== false) persistState(true);           // Guarda la vista actual
  }                                                      // Fin de setView

  function renderLevelsModal() {                         // Construye las 6 tarjetas de niveles
    var list = window.TiltLevels.LIST;                   // Lista de los 6 niveles
    var completedCount = 0;                              // Contador de niveles completados
    var totalStars = 0;                                  // Contador de estrellas ganadas
    var maxStars = list.length * 3;                      // Máximo posible (18 estrellas)
    el.levelsGrid.innerHTML = '';                        // Limpia tarjetas anteriores

    list.forEach(function (lvl) {                        // Recorre cada nivel
      var stats = state.progress.levels[lvl.id] || { completed: false, bestTime: null, bestStars: 0 }; // Récord
      if (stats.completed) completedCount++;             // Suma si ya se completó
      totalStars += stats.bestStars || 0;                // Suma estrellas logradas

      var unlocked = lvl.id <= state.progress.unlockedLevel; // ¿Está desbloqueado?
      var card = document.createElement('button');       // Crea botón tarjeta
      card.type = 'button';                              // Evita envío de formulario
      card.className = 'level-card' + (lvl.id === game.level.id ? ' current' : ''); // Resalta actual
      card.disabled = !unlocked;                         // Deshabilita si está bloqueado

      var starsStr = '';                                 // Arma texto tipo "★★☆"
      for (var i = 0; i < 3; i++) {                      // Recorre 3 estrellas
        starsStr += i < (stats.bestStars || 0) ? '★' : '☆'; // Llena o vacía
      }                                                  // Fin for estrellas

      card.innerHTML =                                   // Carga el contenido HTML de la tarjeta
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

      if (unlocked) {                                    // Si está desbloqueado
        card.addEventListener('click', function () {     // Al tocar la tarjeta
          selectAndPlayLevel(lvl.id);                    // Carga y juega ese nivel
        });                                              // Fin click
      }                                                  // Fin if unlocked
      el.levelsGrid.appendChild(card);                   // Agrega la tarjeta a la grilla
    });                                                  // Fin forEach niveles

    el.levelsProgressSummary.textContent =               // Actualiza texto resumen del modal
      completedCount + ' de ' + list.length + ' completados · ' + totalStars + '/' + maxStars + ' estrellas';
  }                                                      // Fin de renderLevelsModal

  function selectAndPlayLevel(levelId) {                 // Carga un nivel limpio y empieza
    state.session.lastWinInfo = null;                    // Limpia resumen de victoria anterior
    game.loadLevel(levelId, null);                       // Carga el nivel desde la salida
    updateHudHeader();                                   // Actualiza cabecera
    setView('playing', true);                            // Inicia juego y guarda
    showToast('Nivel ' + levelId + ': ' + game.level.name); // Muestra aviso
  }                                                      // Fin de selectAndPlayLevel

  /* === BLOQUE 6: VICTORIA Y DESBLOQUEO DE NIVELES === */
  function showWinOverlay(info) {                        // Procesa la llegada a la meta
    var lvl = window.TiltLevels.getById(info.levelId);   // Datos del nivel ganado
    var prev = state.progress.levels[info.levelId] || { completed: false, bestTime: null, bestStars: 0 }; // Anterior

    var earnedStars = Math.max(1, info.starsCollected);  // Da mínimo 1 estrella por terminar
    var isNewRecord = !prev.bestTime || info.elapsedMs < prev.bestTime; // ¿Mejoró el tiempo?

    state.progress.levels[info.levelId] = {              // Actualiza récords del nivel
      completed: true,                                   // Marca completado
      bestTime: isNewRecord ? info.elapsedMs : prev.bestTime, // Guarda mejor tiempo
      bestStars: Math.max(prev.bestStars || 0, earnedStars)   // Guarda mayor cantidad de estrellas
    };                                                   // Fin récords

    var totalLevels = window.TiltLevels.LIST.length;     // Cantidad total de niveles
    if (info.levelId >= state.progress.unlockedLevel && info.levelId < totalLevels) { // ¿Desbloquea otro?
      state.progress.unlockedLevel = info.levelId + 1;   // Desbloquea el siguiente nivel
    }                                                    // Fin desbloqueo

    state.session.lastWinInfo = {                        // Guarda datos de esta victoria
      levelId: info.levelId,                             // Número de nivel
      elapsedMs: info.elapsedMs,                         // Tiempo tardado
      earnedStars: earnedStars,                          // Estrellas ganadas
      bestTime: state.progress.levels[info.levelId].bestTime, // Mejor marca
      attempts: info.attempts,                           // Intentos usados
      isNewRecord: isNewRecord                           // Si fue récord nuevo
    };                                                   // Fin lastWinInfo

    populateWinCard(state.session.lastWinInfo, lvl);     // Llena la tarjeta de victoria
    setView('win', true);                                // Muestra pantalla de victoria y guarda
  }                                                      // Fin de showWinOverlay

  function populateWinCard(winInfo, lvl) {               // Escribe los datos en la pantalla de victoria
    var totalLevels = window.TiltLevels.LIST.length;     // Total de niveles
    el.winBadge.textContent = winInfo.isNewRecord ? '¡Nuevo récord!' : '¡Meta alcanzada!'; // Título chico
    el.winTitle.textContent = 'Nivel ' + lvl.id + ' · ' + lvl.name; // Nombre del nivel

    var starsText = '';                                  // Arma las 3 estrellas visuales
    for (var i = 0; i < 3; i++) {                        // Recorre 3 posiciones
      starsText += i < winInfo.earnedStars ? '★' : '☆';  // Llena o vacía
    }                                                    // Fin for
    el.winStars.textContent = starsText;                 // Muestra estrellas
    el.winTime.textContent = formatTime(winInfo.elapsedMs); // Muestra tiempo de la partida
    el.winBestTime.textContent = formatTime(winInfo.bestTime); // Muestra mejor tiempo
    el.winAttempts.textContent = String(winInfo.attempts || 1); // Muestra intentos

    el.btnNextLevel.textContent = lvl.id < totalLevels   // Texto del botón siguiente nivel
      ? 'Siguiente nivel (' + (lvl.id + 1) + ')'
      : '¡Completaste todos! Jugar Nivel 1';
    el.btnNextLevel.hidden = false;                      // Asegura que el botón sea visible
  }                                                      // Fin de populateWinCard

  /* === BLOQUE 7: CREAR MOTOR DEL JUEGO Y CONTROLES === */
  var game = new window.TiltGame(el.canvas, {            // Crea instancia del motor de física
    onBeforeFrame: function (dt) {                       // Se ejecuta antes de cada cuadro
      var vec = controls.update(dt);                     // Lee controles y obtiene vector (x, y)
      game.setTiltVector(vec.x, vec.y);                  // Pasa inclinación al motor de física

      var bx = vec.x * 9;                                // Desplazamiento X de la burbuja HUD
      var by = vec.y * 9;                                // Desplazamiento Y de la burbuja HUD
      el.tiltBubble.style.transform = 'translate(calc(-50% + ' + bx.toFixed(1) + 'px), calc(-50% + ' + by.toFixed(1) + 'px))'; // Mueve burbuja
      el.tiltReadout.textContent = Math.round(vec.x * 30) + '°, ' + Math.round(vec.y * 30) + '°'; // Muestra grados
      el.activeInputLabel.textContent = controls.activeSource; // Muestra qué control manda
    },                                                   // Fin onBeforeFrame
    onHudTick: function (elapsedMs, stars, totalStars) { // Refresca reloj y estrellas jugando
      el.hudTime.textContent = formatTime(elapsedMs);    // Actualiza cronómetro
      el.hudStars.textContent = stars + '/' + totalStars; // Actualiza contador de estrellas
    },                                                   // Fin onHudTick
    onStarCollected: function (stars, total) {           // Cuando junta una estrella
      el.hudStars.textContent = stars + '/' + total;     // Actualiza HUD
      showToast('★ Estrella ' + stars + ' de ' + total + ' recolectada'); // Aviso
    },                                                   // Fin onStarCollected
    onCheckpoint: function () {                          // Cuando toca el punto de control
      showToast('✓ Punto de control alcanzado');         // Aviso
    },                                                   // Fin onCheckpoint
    onLevelWin: function (info) {                        // Cuando entra en la meta verde
      showWinOverlay(info);                              // Abre resumen de victoria
    },                                                   // Fin onLevelWin
    onStateChange: function (important) {                // Cuando cambia algo importante o cada 500ms
      persistState(important);                           // Guarda en localStorage
    }                                                    // Fin onStateChange
  });                                                    // Fin creación de game

  var controls = new window.TiltControls({               // Crea instancia de controles unificados
    canvas: el.canvas,                                   // Pasa tablero para arrastre/imán
    joystickBase: el.joystickBase,                       // Pasa base del joystick
    joystickKnob: el.joystickKnob,                       // Pasa bolita del joystick
    dpadButtons: Array.prototype.slice.call(document.querySelectorAll('.dpad-btn[data-dir]')), // Cruceta
    calibration: state.settings.calibration,             // Restaura calibración guardada
    tiltEnabled: state.settings.tiltEnabled,             // Restaura si inclinación estaba activa
    onSensorStatus: function (status, message) {         // Cuando cambia estado del sensor
      el.sensorStatusText.textContent = message;         // Muestra mensaje en Ajustes
      var active = !!state.settings.tiltEnabled && (status === 'receiving' || status === 'active'); // ¿Activo?
      el.inputDot.classList.toggle('sensor-on', active); // Pinta punto verde si está activo
    },                                                   // Fin onSensorStatus
    onCalibrationChange: function (cal) {                // Cuando el usuario calibra el celular
      state.settings.calibration = cal;                  // Guarda nuevo centro en estado
      persistState(true);                                // Persiste en localStorage
    }                                                    // Fin onCalibrationChange
  });                                                    // Fin creación de controls

  /* === BLOQUE 8: RESTAURAR SESIÓN AL ABRIR LA APP === */
  function syncSettingsUI() {                            // Sincroniza controles del modal Ajustes
    el.rangeSensitivity.value = String(state.settings.sensitivity); // Valor de la barra
    el.sensitivityValue.textContent = Number(state.settings.sensitivity).toFixed(1) + 'x'; // Etiqueta
    el.selectShowTouch.value = state.settings.showTouchControls;    // Menú visibilidad táctil
    el.selectTouchStyle.value = state.settings.touchControlStyle;   // Menú estilo táctil
    el.chkMouseFollow.checked = !!state.settings.mouseFollow;       // Casilla Modo Imán
    el.chkSound.checked = !!state.settings.soundEnabled;            // Casilla sonido
    el.chkHaptics.checked = !!state.settings.hapticsEnabled;        // Casilla vibración

    game.setSensitivity(state.settings.sensitivity);     // Aplica sensibilidad a la física
    controls.setMouseFollow(state.settings.mouseFollow); // Aplica Modo Imán
    window.TiltAudio.setEnabled(state.settings.soundEnabled); // Aplica sonido
    window.TiltAudio.setHaptics(state.settings.hapticsEnabled); // Aplica vibración
    applyTiltMode(state.settings.tiltEnabled, false, false); // Aplica modo inclinación o joystick
  }                                                      // Fin de syncSettingsUI

  function restoreSession() {                            // Reconstruye la app tal cual se dejó
    applyTheme(state.theme, false);                      // Aplica tema guardado
    syncSettingsUI();                                    // Aplica ajustes y modo inclinación/joystick

    var savedLevel = Math.min(state.session.currentLevel || 1, state.progress.unlockedLevel || 1); // Nivel válido
    game.loadLevel(savedLevel, state.session);           // Restaura pelota, tiempo y estrellas
    updateHudHeader();                                   // Muestra datos en barra superior

    if (window.location.hash === '#levels') {            // Si se abrió desde atajo "Niveles"
      setView('levels', false);                          // Abre selector de niveles
      game.startLoop();                                  // Arranca dibujo
      return;                                            // Termina aquí
    }                                                    // Fin atajo #levels

    var view = state.session.activeView || 'start';      // Recupera última vista abierta
    if (view === 'win' && state.session.lastWinInfo) {   // Si cerró en pantalla de victoria
      populateWinCard(state.session.lastWinInfo, game.level); // Rellena tarjeta
      setView('win', false);                             // Muestra victoria
    } else if (view === 'levels' || view === 'settings') { // Si cerró con un modal abierto
      setView(view, false);                              // Reabre exactamente ese modal
    } else if (state.session.hasStarted && (view === 'playing' || view === 'paused')) { // Si estaba jugando
      el.pauseTitle.textContent = '¡Bienvenido de nuevo!'; // Mensaje de retorno
      el.pauseSubtitle.textContent =                     // Detalla exactamente qué se restauró
        'Restauramos el Nivel ' + game.level.id + ' exactamente donde lo dejaste (' +
        formatTime(game.elapsedMs) + ', ' + game.collectedStars.length + '/' + game.level.stars.length + ' ★).';
      setView('paused', false);                          // Pausa seguro para que no se caiga al abrir
    } else {                                             // Primera vez que entra
      setView('start', false);                           // Muestra bienvenida
    }                                                    // Fin selección de vista

    game.startLoop();                                    // Inicia el bucle de renderizado
  }                                                      // Fin de restoreSession

  /* === BLOQUE 9: EVENTOS DE BOTONES Y TECLADO === */
  el.btnStartResume.addEventListener('click', function () { // Botón "Jugar" de bienvenida
    window.TiltAudio.init();                             // Desbloquea sonido
    setView('playing', true);                            // Empieza a jugar
  });                                                    // Fin click jugar

  el.btnEnableMotion.addEventListener('click', function () { // Botón "Activar Inclinación"
    window.TiltAudio.init();                             // Desbloquea sonido
    applyTiltMode(true, true, true);                     // Activa inclinación y oculta joystick
    setView('playing', true);                            // Empieza a jugar
  });                                                    // Fin click activar inclinación

  el.btnOpenLevelsFromStart.addEventListener('click', function () { // Botón "Elegir nivel"
    setView('levels', true);                             // Abre modal de niveles
  });                                                    // Fin click niveles

  el.btnSensorQuick.addEventListener('click', function () { // Botón izquierdo: inclinación / joystick
    window.TiltAudio.init();                             // Desbloquea sonido
    applyTiltMode(!state.settings.tiltEnabled, true, true); // Invierte entre inclinación y joystick
  });                                                    // Fin click botón izquierdo

  el.btnPause.addEventListener('click', function () {    // Botón Pausa / Reanudar
    if (state.session.activeView === 'playing') {        // Si estaba jugando
      el.pauseTitle.textContent = 'Juego en pausa';      // Título normal de pausa
      el.pauseSubtitle.textContent = 'Tu posición exacta, estrellas, nivel y tema están guardados.';
      setView('paused', true);                           // Pausa y guarda
    } else {                                             // Si estaba pausado
      setView('playing', true);                          // Reanuda el juego
    }                                                    // Fin if/else
  });                                                    // Fin click pausa

  el.btnResume.addEventListener('click', function () {   // Botón "Continuar" en pausa
    window.TiltAudio.init();                             // Desbloquea sonido
    setView('playing', true);                            // Reanuda juego
  });                                                    // Fin click continuar

  el.btnRestart.addEventListener('click', function () {  // Botón Reiniciar nivel
    window.TiltAudio.init();                             // Desbloquea sonido
    state.session.lastWinInfo = null;                    // Limpia victoria previa
    game.restartLevel();                                 // Vuelve pelota a la salida
    updateHudHeader();                                   // Resetea reloj y estrellas en HUD
    setView('playing', true);                            // Empieza a jugar
    showToast('Nivel reiniciado');                       // Aviso
  });                                                    // Fin click reiniciar

  el.btnPauseRestart.addEventListener('click', function () { // Reiniciar desde pantalla de pausa
    el.btnRestart.click();                               // Reutiliza la misma acción
  });                                                    // Fin click reiniciar pausa

  function handleCalibrate() {                           // Calibra la postura actual del celular
    if (!state.settings.tiltEnabled) {                   // Si inclinación estaba apagada
      applyTiltMode(true, true, false);                  // La enciende automáticamente
    }                                                    // Fin if
    controls.requestSensorPermission().then(function () { // Pide permiso si hace falta
      controls.calibrate();                              // Guarda ángulo actual como 0°
      showToast('Inclinación calibrada al ángulo actual'); // Aviso
    });                                                  // Fin promesa
  }                                                      // Fin de handleCalibrate

  el.btnPauseCalibrate.addEventListener('click', handleCalibrate); // Calibrar desde pausa
  el.btnCalibrateDock.addEventListener('click', handleCalibrate);  // Calibrar desde barra inferior
  el.btnCalibrateModal.addEventListener('click', handleCalibrate); // Calibrar desde ajustes
  el.dpadCalibrate.addEventListener('click', handleCalibrate);     // Calibrar desde centro cruceta

  el.btnRequestSensor.addEventListener('click', function () { // Alternar inclinación desde Ajustes
    applyTiltMode(!state.settings.tiltEnabled, true, true); // Cambia modo y guarda
  });                                                    // Fin click sensor ajustes

  el.btnTheme.addEventListener('click', function () {    // Botón sol/luna en barra superior
    applyTheme(state.theme === 'dark' ? 'light' : 'dark', true); // Invierte tema y guarda
    showToast(state.theme === 'dark' ? 'Modo oscuro activado' : 'Modo claro activado'); // Aviso
  });                                                    // Fin click tema

  el.themeSegmented.addEventListener('click', function (ev) { // Selector Claro/Oscuro en Ajustes
    var btn = ev.target.closest('[data-theme-choice]');  // Busca qué botón se tocó
    if (!btn) return;                                    // Ignora clics fuera de botones
    applyTheme(btn.getAttribute('data-theme-choice'), true); // Aplica tema elegido
  });                                                    // Fin click tema ajustes

  el.btnLevels.addEventListener('click', function () {   // Pastilla "Nivel 1/6" en barra superior
    setView('levels', true);                             // Abre selector de niveles
  });                                                    // Fin click niveles

  el.btnSettings.addEventListener('click', function () { // Botón engranaje
    setView('settings', true);                           // Abre modal de ajustes
  });                                                    // Fin click ajustes

  el.btnNextLevel.addEventListener('click', function () { // Botón "Siguiente nivel" al ganar
    var total = window.TiltLevels.LIST.length;           // Total de niveles (6)
    var nextId = game.level.id < total ? game.level.id + 1 : 1; // Pasa al próximo o vuelve al 1
    selectAndPlayLevel(nextId);                          // Carga y juega
  });                                                    // Fin click siguiente

  el.btnReplayWin.addEventListener('click', function () { // Botón "Repetir nivel" al ganar
    selectAndPlayLevel(game.level.id);                   // Reinicia el mismo nivel
  });                                                    // Fin click repetir

  el.btnWinLevels.addEventListener('click', function () { // Botón "Ver niveles" al ganar
    setView('levels', true);                             // Abre selector de niveles
  });                                                    // Fin click ver niveles

  document.querySelectorAll('[data-close-modal]').forEach(function (btn) { // Botones "✕" de modales
    btn.addEventListener('click', function () {          // Al tocar cerrar
      var targetView = state.session.hasStarted ? 'paused' : 'start'; // Vuelve a pausa o inicio
      if (targetView === 'paused') {                     // Actualiza texto de pausa
        el.pauseTitle.textContent = 'Partida lista';
        el.pauseSubtitle.textContent = 'Tocá "Continuar" para retomar exactamente donde estabas.';
      }                                                  // Fin if paused
      setView(targetView, true);                         // Cierra modal y guarda
    });                                                  // Fin click cerrar
  });                                                    // Fin forEach cerrar

  [el.modalLevels, el.modalSettings].forEach(function (backdrop) { // Clic fuera de la tarjeta
    backdrop.addEventListener('click', function (ev) {   // Al tocar el fondo oscuro
      if (ev.target === backdrop) {                      // Solo si tocó el fondo y no adentro
        setView(state.session.hasStarted ? 'paused' : 'start', true); // Cierra el modal
      }                                                  // Fin if
    });                                                  // Fin click fondo
  });                                                    // Fin forEach modales

  el.rangeSensitivity.addEventListener('input', function () { // Al mover barra de sensibilidad
    state.settings.sensitivity = parseFloat(el.rangeSensitivity.value) || 1.0; // Lee número
    el.sensitivityValue.textContent = state.settings.sensitivity.toFixed(1) + 'x'; // Muestra texto
    game.setSensitivity(state.settings.sensitivity);     // Aplica en tiempo real
    persistState(true);                                  // Guarda cambio
  });                                                    // Fin input sensibilidad

  el.selectShowTouch.addEventListener('change', function () { // Menú visibilidad táctil
    state.settings.showTouchControls = el.selectShowTouch.value; // Guarda opción
    if (el.selectShowTouch.value === 'always' && state.settings.tiltEnabled) { // Si pidió mostrar siempre
      applyTiltMode(false, false, false);                // Apaga inclinación para ver el joystick
    }                                                    // Fin if
    updateTouchControlsVisibility();                     // Actualiza visibilidad
    persistState(true);                                  // Guarda cambio
  });                                                    // Fin change visibilidad

  el.selectTouchStyle.addEventListener('change', function () { // Menú joystick o cruceta
    state.settings.touchControlStyle = el.selectTouchStyle.value; // Guarda estilo
    updateTouchControlsVisibility();                     // Muestra el elegido
    persistState(true);                                  // Guarda cambio
  });                                                    // Fin change estilo

  el.btnToggleTouchStyle.addEventListener('click', function () { // Botón rápido cambiar joystick/cruceta
    state.settings.touchControlStyle = state.settings.touchControlStyle === 'joystick' ? 'dpad' : 'joystick'; // Alterna
    if (state.settings.tiltEnabled) {                    // Si estaba en modo inclinación
      state.settings.tiltEnabled = false;                // Pasa a modo táctil para que se vea
    }                                                    // Fin if tilt
    if (state.settings.showTouchControls === 'never') {  // Si estaba oculto manualmente
      state.settings.showTouchControls = 'auto';         // Vuelve a mostrarlo
    }                                                    // Fin if never
    syncSettingsUI();                                    // Refresca controles y visibilidad
    persistState(true);                                  // Guarda cambio
    showToast(state.settings.touchControlStyle === 'joystick' ? 'Control táctil: Joystick' : 'Control táctil: Cruceta');
  });                                                    // Fin click alternar estilo

  el.chkMouseFollow.addEventListener('change', function () { // Casilla Modo Imán con Mouse
    state.settings.mouseFollow = el.chkMouseFollow.checked; // Lee tilde
    controls.setMouseFollow(state.settings.mouseFollow); // Activa o apaga en controles
    persistState(true);                                  // Guarda cambio
    showToast(state.settings.mouseFollow ? 'Modo Imán con Mouse activado' : 'Modo Imán con Mouse desactivado');
  });                                                    // Fin change imán

  el.chkSound.addEventListener('change', function () {   // Casilla efectos de sonido
    state.settings.soundEnabled = el.chkSound.checked;   // Guarda estado
    window.TiltAudio.setEnabled(state.settings.soundEnabled); // Aplica en motor de audio
    persistState(true);                                  // Guarda cambio
  });                                                    // Fin change sonido

  el.chkHaptics.addEventListener('change', function () { // Casilla vibración celular
    state.settings.hapticsEnabled = el.chkHaptics.checked; // Guarda estado
    window.TiltAudio.setHaptics(state.settings.hapticsEnabled); // Aplica en motor de audio
    persistState(true);                                  // Guarda cambio
  });                                                    // Fin change vibración

  el.btnResetProgress.addEventListener('click', function () { // Botón rojo borrar progreso
    if (!window.confirm('¿Seguro que querés borrar todos los niveles desbloqueados, tiempos y ajustes guardados?')) {
      return;                                            // Cancela si el usuario dice No
    }                                                    // Fin confirmación
    state = window.TiltStorage.reset();                  // Borra localStorage y crea estado limpio
    restoreSession();                                    // Reinicia toda la interfaz
    showToast('Progreso y ajustes restablecidos');       // Aviso
  });                                                    // Fin click reset

  window.addEventListener('keydown', function (ev) {     // Atajos de teclado globales
    if (ev.code === 'Space') {                           // Barra espaciadora
      ev.preventDefault();                               // Evita scroll de la página
      if (state.session.activeView === 'playing') {      // Si está jugando, pausa
        el.pauseTitle.textContent = 'Juego en pausa';
        el.pauseSubtitle.textContent = 'Tu posición exacta, estrellas, nivel y tema están guardados.';
        setView('paused', true);                         // Pausa y guarda
      } else if (state.session.activeView === 'paused' || state.session.activeView === 'start') {
        window.TiltAudio.init();                         // Desbloquea sonido
        setView('playing', true);                        // Reanuda o empieza
      }                                                  // Fin if/else espacio
    } else if (ev.code === 'KeyR' && !ev.ctrlKey && !ev.metaKey) { // Tecla R (sin Ctrl)
      if (state.session.activeView === 'playing' || state.session.activeView === 'paused') {
        el.btnRestart.click();                           // Reinicia nivel rápido
      }                                                  // Fin if R
    } else if (ev.code === 'Escape') {                   // Tecla Escape
      if (state.session.activeView === 'levels' || state.session.activeView === 'settings') {
        setView(state.session.hasStarted ? 'paused' : 'start', true); // Cierra modal
      } else if (state.session.activeView === 'playing') {
        setView('paused', true);                         // Pausa partida
      }                                                  // Fin if Escape
    }                                                    // Fin if/else teclas
  });                                                    // Fin keydown global

  /* === BLOQUE 10: GUARDADO AL SALIR, RESPONSIVIDAD Y PWA === */
  document.addEventListener('visibilitychange', function () { // Si cambia de pestaña o app
    if (document.hidden) {                               // Cuando la app pasa a segundo plano
      persistState(false);                               // Guarda la posición exacta
    }                                                    // Fin if hidden
  });                                                    // Fin visibilitychange
  window.addEventListener('pagehide', function () {      // Antes de cerrar página en móviles
    persistState(false);                                 // Guarda estado final
  });                                                    // Fin pagehide
  window.addEventListener('beforeunload', function () {  // Antes de cerrar pestaña en PC
    persistState(false);                                 // Guarda estado final
  });                                                    // Fin beforeunload

  var resizeTimer = null;                                // Temporizador para no redibujar de más
  window.addEventListener('resize', function () {        // Si cambia tamaño de ventana
    clearTimeout(resizeTimer);                           // Cancela espera anterior
    resizeTimer = setTimeout(function () {               // Espera 60 ms a que termine de estirar
      game.resize();                                     // Ajusta resolución del canvas
      updateTouchControlsVisibility();                   // Revisa controles táctiles
    }, 60);                                              // Fin espera
  });                                                    // Fin resize
  window.addEventListener('orientationchange', function () { // Si gira el celular
    setTimeout(function () {                             // Espera 180 ms al giro de pantalla
      game.resize();                                     // Ajusta tablero
      updateTouchControlsVisibility();                   // Revisa controles
    }, 180);                                             // Fin espera
  });                                                    // Fin orientationchange

  window.addEventListener('beforeinstallprompt', function (ev) { // Cuando el navegador permite instalar PWA
    ev.preventDefault();                                 // Detiene aviso automático
    deferredInstallPrompt = ev;                          // Guarda evento para usar nuestro botón
    el.btnInstall.hidden = false;                        // Muestra el botón de instalar
  });                                                    // Fin beforeinstallprompt

  el.btnInstall.addEventListener('click', function () {  // Al tocar el botón de instalar PWA
    if (!deferredInstallPrompt) return;                  // Sale si no hay evento listo
    deferredInstallPrompt.prompt();                      // Muestra ventana de instalación
    deferredInstallPrompt.userChoice.then(function (choice) { // Lee si aceptó o canceló
      if (choice.outcome === 'accepted') {               // Si instaló la app
        showToast('¡TiltBall instalado en tu dispositivo!'); // Aviso
      }                                                  // Fin if accepted
      deferredInstallPrompt = null;                      // Limpia evento usado
      el.btnInstall.hidden = true;                       // Oculta botón de instalar
    });                                                  // Fin userChoice
  });                                                    // Fin click instalar

  window.addEventListener('appinstalled', function () {  // Cuando termina la instalación
    el.btnInstall.hidden = true;                         // Oculta botón
    showToast('Aplicación instalada correctamente');     // Aviso
  });                                                    // Fin appinstalled

  if ('serviceWorker' in navigator) {                    // Si el navegador soporta Service Worker
    window.addEventListener('load', function () {        // Cuando termina de cargar la página
      navigator.serviceWorker.register('./sw.js').catch(function () {}); // Registra sw.js offline
    });                                                  // Fin load
  }                                                      // Fin soporte SW

  restoreSession();                                      // Arranca restaurando exactamente como se dejó
})();                                                    // Ejecuta todo el controlador
