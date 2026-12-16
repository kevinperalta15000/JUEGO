/* === BLOQUE 1: INICIO DEL MÓDULO DE CONTROLES === */
(function (global) {                                     // Función privada del módulo de controles
  'use strict';                                          // Activa modo estricto de JavaScript

  /* === BLOQUE 2: FUNCIÓN DE LÍMITE NUMÉRICO === */
  function clamp(v, min, max) {                          // Limita un número entre mínimo y máximo
    return Math.max(min, Math.min(max, v));              // Devuelve el valor dentro del rango
  }                                                      // Fin de clamp

  /* === BLOQUE 3: CONSTRUCTOR Y VARIABLES DE CONTROL === */
  function TiltControls(options) {                       // Crea el gestor de todos los controles
    this.canvas = options.canvas;                        // Guarda referencia al tablero canvas
    this.joystickBase = options.joystickBase;            // Guarda la base circular del joystick
    this.joystickKnob = options.joystickKnob;            // Guarda la bolita móvil del joystick
    this.dpadButtons = options.dpadButtons || [];        // Guarda botones de la cruceta táctil
    this.onSensorStatus = options.onSensorStatus || function () {}; // Aviso de estado del sensor
    this.onCalibrationChange = options.onCalibrationChange || function () {}; // Aviso al calibrar

    this.keys = { up: false, down: false, left: false, right: false, shift: false }; // Teclas pulsadas
    this.dpad = { up: false, down: false, left: false, right: false };               // Cruceta pulsada
    this.keyVector = { x: 0, y: 0 };                     // Fuerza suavizada de teclado/cruceta

    this.joyActive = false;                              // Indica si el dedo está en el joystick
    this.joyPointerId = null;                            // ID del dedo que mueve el joystick
    this.joyVector = { x: 0, y: 0 };                     // Dirección actual del joystick (-1 a 1)

    this.dragActive = false;                             // Indica si se arrastra sobre el tablero
    this.dragPointerId = null;                           // ID del puntero que arrastra
    this.dragOrigin = { x: 0, y: 0 };                    // Punto donde empezó el arrastre
    this.dragVector = { x: 0, y: 0 };                    // Dirección generada por el arrastre

    this.mouseFollowEnabled = false;                     // Si está activo el Modo Imán con Mouse
    this.mouseFollowActive = false;                      // Si el cursor está dentro del tablero
    this.mouseFollowVector = { x: 0, y: 0 };             // Dirección hacia el cursor del mouse

    this.sensorSupported = ('DeviceOrientationEvent' in global) || ('DeviceMotionEvent' in global); // ¿Tiene sensor?
    this.tiltActive = !!options.tiltEnabled;             // true = usa inclinación | false = usa joystick
    this.sensorListenersAttached = false;                // Evita registrar el sensor dos veces
    this.sensorReceiving = false;                        // true cuando llegan datos reales del celular
    this.rawBeta = 0;                                    // Inclinación bruta adelante/atrás (grados)
    this.rawGamma = 0;                                   // Inclinación bruta izquierda/derecha (grados)
    this.calibration = {                                 // Ángulo guardado como centro (0°)
      beta: (options.calibration && Number(options.calibration.beta)) || 0,   // Centro eje Y
      gamma: (options.calibration && Number(options.calibration.gamma)) || 0  // Centro eje X
    };                                                   // Fin de calibration
    this.sensorVector = { x: 0, y: 0 };                  // Fuerza suavizada del acelerómetro
    this.sensorLastEventAt = 0;                          // Última vez que llegó señal de orientación

    this.output = { x: 0, y: 0 };                        // Vector final que recibe la física
    this.activeSource = this.tiltActive                  // Texto inicial del control activo
      ? 'Modo Inclinación activado (joystick oculto)'    // Mensaje si inclinación está prendida
      : 'Modo Joystick / Teclado activo';                // Mensaje si inclinación está apagada

    this._onOrientationBound = this._handleOrientation.bind(this); // Enlaza evento orientación
    this._onMotionBound = this._handleMotion.bind(this);           // Enlaza evento movimiento

    this._bindKeyboard();                                // Activa lectura de flechas y WASD
    this._bindJoystick();                                // Activa arrastre del joystick táctil
    this._bindDpad();                                    // Activa botones de la cruceta
    this._bindCanvasPointer();                           // Activa arrastre/imán sobre el tablero
    this._syncSensorInitialState();                      // Revisa el estado inicial del sensor
  }                                                      // Fin del constructor TiltControls

  /* === BLOQUE 4: ALTERNAR INCLINACIÓN Y MODO IMÁN === */
  TiltControls.prototype.setTiltEnabled = function (enabled) { // Enciende o apaga la inclinación
    this.tiltActive = !!enabled;                         // Guarda el nuevo estado booleano
    if (!this.tiltActive) {                              // Si se desactivó la inclinación
      this.sensorVector.x = 0;                           // Anula fuerza horizontal del sensor
      this.sensorVector.y = 0;                           // Anula fuerza vertical del sensor
      this.activeSource = 'Modo Joystick / Teclado activo'; // Cambia etiqueta de estado
      this.onSensorStatus('disabled', 'Inclinación desactivada. Usando joystick debajo, táctil o teclado.'); // Avisa UI
    } else {                                             // Si se activó la inclinación
      this.joyActive = false;                            // Suelta cualquier toque del joystick
      this.joyVector.x = 0;                              // Pone joystick X en cero
      this.joyVector.y = 0;                              // Pone joystick Y en cero
      if (this.joystickKnob) {                           // Si existe la bolita del joystick
        this.joystickKnob.style.transform = 'translate(0px, 0px)'; // La centra visualmente
      }                                                  // Fin de centrado visual
      this.activeSource = this.sensorReceiving           // Actualiza mensaje según señal real
        ? 'Control: Inclinación del celular (Acelerómetro)'
        : 'Inclinación activa (joystick oculto · incliná el celular o usá flechas)';
      if (this.sensorSupported && !this.sensorListenersAttached) { // Si soporta sensor y falta conectar
        var needsPermission =                            // Revisa si es iOS 13+ (pide permiso)
          typeof DeviceOrientationEvent !== 'undefined' &&
          typeof DeviceOrientationEvent.requestPermission === 'function';
        if (!needsPermission) {                          // Si no requiere ventana de permiso
          this._attachSensorListeners();                 // Empieza a escuchar el acelerómetro
        }                                                // Fin de chequeo iOS
      }                                                  // Fin de conexión automática
      this.onSensorStatus(                               // Informa el estado actual a los ajustes
        this.sensorReceiving ? 'receiving' : 'active',
        this.sensorSupported
          ? 'Inclinación activada (joystick oculto). Incliná tu celular para mover la pelota.'
          : 'Modo inclinación activado (joystick oculto). En PC podés usar flechas o WASD.'
      );                                                 // Fin de onSensorStatus
    }                                                    // Fin del if/else
  };                                                     // Fin de setTiltEnabled

  TiltControls.prototype.setMouseFollow = function (enabled) { // Activa o apaga Modo Imán
    this.mouseFollowEnabled = !!enabled;                 // Guarda el estado
    if (!enabled) {                                      // Si se apagó
      this.mouseFollowActive = false;                    // Detiene seguimiento
      this.mouseFollowVector.x = 0;                      // Limpia eje X
      this.mouseFollowVector.y = 0;                      // Limpia eje Y
    }                                                    // Fin del if
  };                                                     // Fin de setMouseFollow

  /* === BLOQUE 5: ACELERÓMETRO, PERMISOS Y CALIBRACIÓN === */
  TiltControls.prototype.getScreenAngle = function () {  // Obtiene rotación de la pantalla
    if (screen && screen.orientation && typeof screen.orientation.angle === 'number') { // API moderna
      return screen.orientation.angle;                   // Devuelve 0, 90, 180 o 270 grados
    }                                                    // Fin de API moderna
    if (typeof global.orientation === 'number') {        // Respaldo para navegadores viejos
      return global.orientation;                         // Devuelve orientación clásica
    }                                                    // Fin de respaldo
    return 0;                                            // Por defecto asume pantalla vertical
  };                                                     // Fin de getScreenAngle

  TiltControls.prototype._syncSensorInitialState = function () { // Estado inicial del sensor
    if (!this.sensorSupported) {                         // Si no hay acelerómetro en el equipo
      this.onSensorStatus('no-support', 'Sin sensor de inclinación en este equipo (usá joystick, teclado o mouse).');
      return;                                            // Termina aquí
    }                                                    // Fin sin soporte
    if (!this.tiltActive) {                              // Si el usuario dejó inclinación apagada
      this.onSensorStatus('disabled', 'Inclinación desactivada. Tocá el botón de inclinación para usar el acelerómetro.');
      return;                                            // No escucha el sensor todavía
    }                                                    // Fin si está apagada
    var needsPermission =                                // Revisa si iOS pide permiso manual
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function';

    if (needsPermission) {                               // Si es iPhone/iPad
      this.onSensorStatus('needs-permission', 'Tocá el botón de inclinación para permitir el acelerómetro en iOS.');
    } else {                                             // Si es Android u otro navegador directo
      this._attachSensorListeners();                     // Conecta los sensores al instante
      this.onSensorStatus('active', 'Inclinación activada (joystick oculto). Incliná el celular.');
    }                                                    // Fin del if/else
  };                                                     // Fin de _syncSensorInitialState

  TiltControls.prototype.requestSensorPermission = function () { // Solicita permiso de inclinación
    var self = this;                                     // Guarda referencia a este objeto
    if (!this.sensorSupported) {                         // Si el equipo no tiene acelerómetro
      this.onSensorStatus('no-support', 'Este navegador o PC no expone acelerómetro.');
      return Promise.resolve(false);                     // Devuelve promesa en falso
    }                                                    // Fin sin soporte

    if (                                                 // Comprueba si existe requestPermission (iOS)
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {                                                  // Inicio bloque iOS
      return DeviceOrientationEvent.requestPermission()  // Muestra diálogo de permiso en iOS
        .then(function (state) {                         // Recibe respuesta del usuario
          if (state === 'granted') {                     // Si aceptó el permiso
            self._attachSensorListeners();               // Activa lectura del sensor
            self.onSensorStatus('active', 'Acelerómetro activado. ¡Incliná tu dispositivo!');
            return true;                                 // Devuelve éxito
          }                                              // Fin si aceptó
          self.onSensorStatus('denied', 'Permiso de inclinación denegado. Podés usar el joystick táctil.');
          return false;                                  // Devuelve denegado
        })                                               // Fin de then
        .catch(function () {                             // Si falló (ej. página sin HTTPS)
          self.onSensorStatus('denied', 'No se pudo activar el sensor (requiere HTTPS en móviles).');
          return false;                                  // Devuelve fallo
        });                                              // Fin de catch
    }                                                    // Fin bloque iOS

    this._attachSensorListeners();                       // En Android/PC conecta directamente
    this.onSensorStatus('active', 'Inclinación activada. Incliná el celular para mover la pelota.');
    return Promise.resolve(true);                        // Devuelve éxito inmediato
  };                                                     // Fin de requestSensorPermission

  TiltControls.prototype._attachSensorListeners = function () { // Conecta eventos del celular
    if (this.sensorListenersAttached) return;            // Si ya estaban conectados, no repite
    this.sensorListenersAttached = true;                 // Marca como conectados
    global.addEventListener('deviceorientation', this._onOrientationBound, true); // Escucha ángulos
    global.addEventListener('devicemotion', this._onMotionBound, true);           // Escucha gravedad
  };                                                     // Fin de _attachSensorListeners

  TiltControls.prototype._handleOrientation = function (ev) { // Lee ángulos de inclinación
    if (ev.beta === null || ev.gamma === null) return;   // Ignora eventos sin datos reales
    this.rawBeta = ev.beta;                              // Guarda ángulo adelante/atrás
    this.rawGamma = ev.gamma;                            // Guarda ángulo izquierda/derecha
    this.sensorLastEventAt = performance.now();          // Registra hora de la lectura

    if (!this.tiltActive) return;                        // Si inclinación está apagada, ignora

    if (!this.sensorReceiving) {                         // Si es la primera lectura válida
      this.sensorReceiving = true;                       // Marca que el sensor funciona
      this.onSensorStatus('receiving', 'Acelerómetro activo y recibiendo inclinación en vivo.');
    }                                                    // Fin primera lectura

    var relGamma = this.rawGamma - this.calibration.gamma; // Resta el centro calibrado en X
    var relBeta = this.rawBeta - this.calibration.beta;    // Resta el centro calibrado en Y

    var angle = this.getScreenAngle();                   // Consulta rotación de la pantalla
    var tx = relGamma;                                   // Eje horizontal en vertical
    var ty = relBeta;                                    // Eje vertical en vertical
    if (angle === 90) {                                  // Si giró 90° a la izquierda
      tx = relBeta;                                      // Intercambia ejes
      ty = -relGamma;                                    // Invierte eje vertical
    } else if (angle === -90 || angle === 270) {         // Si giró 90° a la derecha
      tx = -relBeta;                                     // Intercambia e invierte X
      ty = relGamma;                                     // Asigna Y
    } else if (angle === 180) {                          // Si está boca abajo
      tx = -relGamma;                                    // Invierte X
      ty = -relBeta;                                     // Invierte Y
    }                                                    // Fin compensación de giro

    var maxDeg = 28;                                     // Inclinación máxima útil (28 grados)
    var nx = Math.abs(tx) < 1.2 ? 0 : clamp(tx / maxDeg, -1, 1); // Normaliza X con zona muerta
    var ny = Math.abs(ty) < 1.2 ? 0 : clamp(ty / maxDeg, -1, 1); // Normaliza Y con zona muerta

    this.sensorVector.x += (nx - this.sensorVector.x) * 0.35; // Suaviza movimiento en X
    this.sensorVector.y += (ny - this.sensorVector.y) * 0.35; // Suaviza movimiento en Y
  };                                                     // Fin de _handleOrientation

  TiltControls.prototype._handleMotion = function (ev) { // Respaldo si falta orientación
    if (!this.tiltActive) return;                        // Ignora si inclinación está apagada
    if (performance.now() - this.sensorLastEventAt < 600) return; // Prioriza orientación si llegó
    var acc = ev.accelerationIncludingGravity;           // Lee vector de gravedad del celular
    if (!acc || (acc.x === null && acc.y === null)) return; // Sale si no trae números

    if (!this.sensorReceiving) {                         // Primera señal del acelerómetro
      this.sensorReceiving = true;                       // Marca sensor activo
      this.onSensorStatus('receiving', 'Acelerómetro (Motion) activo y recibiendo datos.');
    }                                                    // Fin primera señal

    var nx = clamp(-(acc.x || 0) / 5.5, -1, 1);          // Convierte gravedad X a [-1, 1]
    var ny = clamp((acc.y || 0) / 5.5, -1, 1);           // Convierte gravedad Y a [-1, 1]
    this.sensorVector.x += (nx - this.sensorVector.x) * 0.3; // Suaviza X
    this.sensorVector.y += (ny - this.sensorVector.y) * 0.3; // Suaviza Y
  };                                                     // Fin de _handleMotion

  TiltControls.prototype.calibrate = function () {       // Fija la postura actual como 0°
    this.calibration.beta = this.rawBeta;                // Guarda ángulo actual en Y
    this.calibration.gamma = this.rawGamma;              // Guarda ángulo actual en X
    this.sensorVector.x = 0;                             // Detiene empuje X al calibrar
    this.sensorVector.y = 0;                             // Detiene empuje Y al calibrar
    this.onCalibrationChange({                           // Avisa para guardar en localStorage
      beta: Math.round(this.calibration.beta * 10) / 10, // Redondea a 1 decimal
      gamma: Math.round(this.calibration.gamma * 10) / 10 // Redondea a 1 decimal
    });                                                  // Fin del aviso
    return this.calibration;                             // Devuelve la nueva calibración
  };                                                     // Fin de calibrate

  /* === BLOQUE 6: TECLADO PARA NOTEBOOK / PC === */
  TiltControls.prototype._bindKeyboard = function () {   // Escucha flechas, WASD y Shift
    var self = this;                                     // Guarda referencia a controles
    var setKey = function (code, pressed, ev) {          // Marca una tecla como activa o suelta
      var handled = true;                                // Asume que es tecla del juego
      switch (code) {                                    // Revisa qué tecla se tocó
        case 'ArrowUp':                                  // Flecha arriba
        case 'KeyW':                                     // Tecla W
          self.keys.up = pressed;                        // Actualiza dirección arriba
          break;                                         // Fin del caso
        case 'ArrowDown':                                // Flecha abajo
        case 'KeyS':                                     // Tecla S
          self.keys.down = pressed;                      // Actualiza dirección abajo
          break;                                         // Fin del caso
        case 'ArrowLeft':                                // Flecha izquierda
        case 'KeyA':                                     // Tecla A
          self.keys.left = pressed;                      // Actualiza dirección izquierda
          break;                                         // Fin del caso
        case 'ArrowRight':                               // Flecha derecha
        case 'KeyD':                                     // Tecla D
          self.keys.right = pressed;                     // Actualiza dirección derecha
          break;                                         // Fin del caso
        case 'ShiftLeft':                                // Shift izquierdo
        case 'ShiftRight':                               // Shift derecho
          self.keys.shift = pressed;                     // Activa o desactiva modo precisión
          break;                                         // Fin del caso
        default:                                         // Cualquier otra tecla
          handled = false;                               // No pertenece al movimiento
      }                                                  // Fin del switch
      if (handled && ev && code.indexOf('Arrow') === 0) { // Si era una flecha del teclado
        ev.preventDefault();                             // Evita que la página haga scroll
      }                                                  // Fin de preventDefault
    };                                                   // Fin de setKey

    global.addEventListener('keydown', function (ev) {   // Cuando se presiona una tecla
      setKey(ev.code, true, ev);                         // La marca como presionada
    });                                                  // Fin de keydown
    global.addEventListener('keyup', function (ev) {     // Cuando se suelta una tecla
      setKey(ev.code, false, ev);                        // La marca como suelta
    });                                                  // Fin de keyup
    global.addEventListener('blur', function () {        // Si el usuario cambia de ventana
      self.keys = { up: false, down: false, left: false, right: false, shift: false }; // Suelta todo
    });                                                  // Fin de blur
  };                                                     // Fin de _bindKeyboard

  /* === BLOQUE 7: JOYSTICK TÁCTIL ANALÓGICO === */
  TiltControls.prototype._bindJoystick = function () {   // Maneja arrastre del joystick circular
    if (!this.joystickBase || !this.joystickKnob) return; // Sale si no existen en HTML
    var self = this;                                     // Guarda referencia

    var updateKnob = function (clientX, clientY) {       // Mueve la bolita según el dedo/mouse
      var rect = self.joystickBase.getBoundingClientRect(); // Lee posición y tamaño de la base
      var maxRadius = Math.max(28, rect.width * 0.31);   // Radio máximo de recorrido de la bolita
      var cx = rect.left + rect.width / 2;               // Centro horizontal de la base
      var cy = rect.top + rect.height / 2;               // Centro vertical de la base
      var dx = clientX - cx;                             // Distancia horizontal desde el centro
      var dy = clientY - cy;                             // Distancia vertical desde el centro
      var dist = Math.hypot(dx, dy);                     // Distancia diagonal total
      if (dist > maxRadius) {                            // Si el dedo salió del borde circular
        dx = (dx / dist) * maxRadius;                    // Recorta X al borde
        dy = (dy / dist) * maxRadius;                    // Recorta Y al borde
      }                                                  // Fin de límite circular
      self.joystickKnob.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)'; // Dibuja posición
      self.joyVector.x = clamp(dx / maxRadius, -1, 1);   // Convierte a fuerza X (-1 a 1)
      self.joyVector.y = clamp(dy / maxRadius, -1, 1);   // Convierte a fuerza Y (-1 a 1)
    };                                                   // Fin de updateKnob

    var resetKnob = function () {                        // Devuelve el joystick al centro
      self.joyActive = false;                            // Marca inactivo
      self.joyPointerId = null;                          // Libera el ID de toque
      self.joyVector.x = 0;                              // Fuerza X en cero
      self.joyVector.y = 0;                              // Fuerza Y en cero
      self.joystickKnob.style.transform = 'translate(0px, 0px)'; // Centra la bolita
    };                                                   // Fin de resetKnob

    this.joystickBase.addEventListener('pointerdown', function (ev) { // Al apoyar dedo o clic
      ev.preventDefault();                               // Evita scroll de pantalla
      self.joyActive = true;                             // Marca joystick activo
      self.joyPointerId = ev.pointerId;                  // Guarda qué dedo lo controla
      if (self.joystickBase.setPointerCapture) {         // Captura el dedo aunque salga del borde
        try { self.joystickBase.setPointerCapture(ev.pointerId); } catch (e) {}
      }                                                  // Fin captura
      updateKnob(ev.clientX, ev.clientY);                // Actualiza posición inicial
    });                                                  // Fin pointerdown

    this.joystickBase.addEventListener('pointermove', function (ev) { // Al deslizar el dedo
      if (!self.joyActive || ev.pointerId !== self.joyPointerId) return; // Solo sigue ese dedo
      ev.preventDefault();                               // Evita gestos del navegador
      updateKnob(ev.clientX, ev.clientY);                // Mueve bolita y vector
    });                                                  // Fin pointermove

    this.joystickBase.addEventListener('pointerup', function (ev) { // Al levantar el dedo
      if (ev.pointerId === self.joyPointerId) resetKnob(); // Vuelve al centro
    });                                                  // Fin pointerup
    this.joystickBase.addEventListener('pointercancel', resetKnob); // Si se interrumpe el toque
  };                                                     // Fin de _bindJoystick

  /* === BLOQUE 8: CRUCETA TÁCTIL (D-PAD) === */
  TiltControls.prototype._bindDpad = function () {       // Conecta los 4 botones de flecha
    var self = this;                                     // Guarda referencia
    this.dpadButtons.forEach(function (btn) {            // Recorre cada botón de la cruceta
      var dir = btn.getAttribute('data-dir');            // Lee dirección ('up', 'down', etc.)
      if (!dir) return;                                  // Ignora si no tiene dirección
      var press = function (ev) {                        // Al mantener apretado
        ev.preventDefault();                             // Evita zoom/selección
        self.dpad[dir] = true;                           // Activa esa dirección
        btn.classList.add('pressed');                    // Pinta botón presionado
      };                                                 // Fin de press
      var release = function () {                        // Al soltar el botón
        self.dpad[dir] = false;                          // Desactiva dirección
        btn.classList.remove('pressed');                 // Quita estilo presionado
      };                                                 // Fin de release
      btn.addEventListener('pointerdown', press);        // Evento tocar
      btn.addEventListener('pointerup', release);        // Evento soltar
      btn.addEventListener('pointerleave', release);     // Evento salir del botón
      btn.addEventListener('pointercancel', release);    // Evento toque cancelado
    });                                                  // Fin forEach
  };                                                     // Fin de _bindDpad

  /* === BLOQUE 9: ARRASTRE Y MODO IMÁN EN EL TABLERO === */
  TiltControls.prototype._bindCanvasPointer = function () { // Control directo sobre el canvas
    if (!this.canvas) return;                            // Sale si falta el canvas
    var self = this;                                     // Guarda referencia
    var dragMaxPx = 95;                                  // Distancia de arrastre para fuerza máxima

    this.canvas.addEventListener('pointerdown', function (ev) { // Al tocar/hacer clic en tablero
      if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return; // Solo clic izq
      ev.preventDefault();                               // Evita arrastrar imagen/scroll
      self.dragActive = true;                            // Activa arrastre
      self.dragPointerId = ev.pointerId;                 // Guarda ID de puntero
      self.dragOrigin.x = ev.clientX;                    // Guarda punto inicial X
      self.dragOrigin.y = ev.clientY;                    // Guarda punto inicial Y
      self.dragVector.x = 0;                             // Fuerza inicial X = 0
      self.dragVector.y = 0;                             // Fuerza inicial Y = 0
      if (self.canvas.setPointerCapture) {               // Mantiene seguimiento fuera del borde
        try { self.canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      }                                                  // Fin captura
    });                                                  // Fin pointerdown

    this.canvas.addEventListener('pointermove', function (ev) { // Al mover dedo o cursor
      if (self.dragActive && ev.pointerId === self.dragPointerId) { // Si está arrastrando
        ev.preventDefault();                             // Evita scroll
        var dx = ev.clientX - self.dragOrigin.x;         // Diferencia horizontal desde el toque
        var dy = ev.clientY - self.dragOrigin.y;         // Diferencia vertical desde el toque
        var dist = Math.hypot(dx, dy);                   // Distancia total arrastrada
        if (dist > dragMaxPx) {                          // Limita al radio máximo
          dx = (dx / dist) * dragMaxPx;                  // Recorta X
          dy = (dy / dist) * dragMaxPx;                  // Recorta Y
        }                                                // Fin límite
        self.dragVector.x = clamp(dx / dragMaxPx, -1, 1); // Fuerza X (-1 a 1)
        self.dragVector.y = clamp(dy / dragMaxPx, -1, 1); // Fuerza Y (-1 a 1)
      } else if (self.mouseFollowEnabled && ev.pointerType === 'mouse') { // Si Modo Imán está activo
        var rect = self.canvas.getBoundingClientRect();  // Mide el tamaño del tablero
        var nx = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;  // Posición X relativa (-1 a 1)
        var ny = ((ev.clientY - rect.top) / rect.height - 0.5) * 2;  // Posición Y relativa (-1 a 1)
        self.mouseFollowActive = true;                   // Marca mouse activo dentro del tablero
        self.mouseFollowVector.x = clamp(nx * 1.15, -1, 1); // Aplica inclinación hacia cursor X
        self.mouseFollowVector.y = clamp(ny * 1.15, -1, 1); // Aplica inclinación hacia cursor Y
      }                                                  // Fin if/else
    });                                                  // Fin pointermove

    var endDrag = function (ev) {                        // Finaliza el arrastre sobre el tablero
      if (self.dragActive && (!ev || ev.pointerId === self.dragPointerId)) { // Si es el mismo puntero
        self.dragActive = false;                         // Desactiva arrastre
        self.dragPointerId = null;                       // Limpia ID
        self.dragVector.x = 0;                           // Fuerza X en 0
        self.dragVector.y = 0;                           // Fuerza Y en 0
      }                                                  // Fin if
    };                                                   // Fin endDrag

    this.canvas.addEventListener('pointerup', endDrag);  // Al soltar clic/dedo
    this.canvas.addEventListener('pointercancel', endDrag); // Al cancelarse toque
    this.canvas.addEventListener('pointerleave', function () { // Si el mouse sale del tablero
      self.mouseFollowActive = false;                    // Apaga empuje del imán
      self.mouseFollowVector.x = 0;                      // Limpia X
      self.mouseFollowVector.y = 0;                      // Limpia Y
    });                                                  // Fin pointerleave
  };                                                     // Fin de _bindCanvasPointer

  /* === BLOQUE 10: ELECCIÓN FINAL DE CONTROL EN CADA FRAME === */
  TiltControls.prototype.update = function (dt) {        // Calcula el vector final de inclinación
    var targetKX = (this.keys.right || this.dpad.right ? 1 : 0) - (this.keys.left || this.dpad.left ? 1 : 0); // Meta X teclado
    var targetKY = (this.keys.down || this.dpad.down ? 1 : 0) - (this.keys.up || this.dpad.up ? 1 : 0);       // Meta Y teclado
    if (targetKX !== 0 && targetKY !== 0) {              // Si se pulsan dos teclas en diagonal
      targetKX *= 0.7071;                                // Normaliza X (1 / raíz de 2)
      targetKY *= 0.7071;                                // Normaliza Y para misma velocidad
    }                                                    // Fin normalización diagonal
    if (this.keys.shift) {                               // Si mantiene Shift apretado
      targetKX *= 0.45;                                  // Reduce fuerza X para precisión
      targetKY *= 0.45;                                  // Reduce fuerza Y para precisión
    }                                                    // Fin modo precisión
    var ramp = Math.min(1, dt * 11);                     // Velocidad de suavizado de teclado
    this.keyVector.x += (targetKX - this.keyVector.x) * ramp; // Acerca suavemente X a la meta
    this.keyVector.y += (targetKY - this.keyVector.y) * ramp; // Acerca suavemente Y a la meta

    var keyMag = Math.hypot(this.keyVector.x, this.keyVector.y);       // Magnitud teclado
    var joyMag = Math.hypot(this.joyVector.x, this.joyVector.y);       // Magnitud joystick
    var dragMag = Math.hypot(this.dragVector.x, this.dragVector.y);    // Magnitud arrastre
    var sensorMag = Math.hypot(this.sensorVector.x, this.sensorVector.y); // Magnitud acelerómetro

    var ox = 0;                                          // Salida horizontal elegida
    var oy = 0;                                          // Salida vertical elegida

    if (!this.tiltActive && this.joyActive && joyMag > 0.03) { // 1° Prioridad: Joystick (si visible)
      ox = this.joyVector.x;                             // Usa X del joystick
      oy = this.joyVector.y;                             // Usa Y del joystick
      this.activeSource = 'Control: Joystick táctil';    // Texto de estado
    } else if (this.dragActive && dragMag > 0.03) {      // 2° Prioridad: Arrastre en tablero
      ox = this.dragVector.x;                            // Usa X del arrastre
      oy = this.dragVector.y;                            // Usa Y del arrastre
      this.activeSource = 'Control: Arrastre sobre tablero'; // Texto de estado
    } else if (keyMag > 0.03) {                          // 3° Prioridad: Teclado o Cruceta
      ox = this.keyVector.x;                             // Usa X de teclado/cruceta
      oy = this.keyVector.y;                             // Usa Y de teclado/cruceta
      var usingDpad = this.dpad.up || this.dpad.down || this.dpad.left || this.dpad.right; // ¿Cruceta?
      this.activeSource = usingDpad                      // Elige texto descriptivo
        ? 'Control: Cruceta táctil'
        : (this.keys.shift ? 'Control: Teclado (modo precisión)' : 'Control: Teclado (Flechas / WASD)');
    } else if (this.mouseFollowEnabled && this.mouseFollowActive) { // 4° Prioridad: Modo Imán
      ox = this.mouseFollowVector.x;                     // Usa X del mouse
      oy = this.mouseFollowVector.y;                     // Usa Y del mouse
      this.activeSource = 'Control: Imán con Mouse';     // Texto de estado
    } else if (this.tiltActive && this.sensorReceiving) { // 5° Prioridad: Acelerómetro activo
      ox = this.sensorVector.x;                          // Usa X del celular
      oy = this.sensorVector.y;                          // Usa Y del celular
      this.activeSource = sensorMag > 0.04               // Texto si inclina o si está recto
        ? 'Control: Inclinación del celular (Acelerómetro)'
        : 'Inclinación activa (centrado · joystick oculto)';
    } else {                                             // Ningún control en movimiento
      ox = 0;                                            // Fuerza X quieta
      oy = 0;                                            // Fuerza Y quieta
      this.activeSource = this.tiltActive                // Texto de espera según modo activo
        ? 'Inclinación activa (joystick oculto · incliná o usá flechas)'
        : 'Modo Joystick / Teclado activo';
    }                                                    // Fin elección de prioridad

    this.output.x = clamp(ox, -1, 1);                    // Asegura salida X en [-1, 1]
    this.output.y = clamp(oy, -1, 1);                    // Asegura salida Y en [-1, 1]
    return this.output;                                  // Entrega vector final al juego
  };                                                     // Fin de update

  global.TiltControls = TiltControls;                    // Publica TiltControls en window
})(window);                                              // Ejecuta el módulo con window
