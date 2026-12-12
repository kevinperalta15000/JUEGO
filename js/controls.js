/**
 * TiltControls — Control unificado para:
 *  1) Acelerómetro / Inclinación del celular (DeviceOrientation + DeviceMotion fallback + calibración)
 *  2) Pantalla táctil (Joystick analógico, Cruceta D-Pad y arrastre directo sobre el tablero)
 *  3) Notebook / PC (Flechas, WASD, Shift precisión, arrastre con mouse y Modo Imán con Mouse)
 */
(function (global) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function TiltControls(options) {
    this.canvas = options.canvas;
    this.joystickBase = options.joystickBase;
    this.joystickKnob = options.joystickKnob;
    this.dpadButtons = options.dpadButtons || [];
    this.onSensorStatus = options.onSensorStatus || function () {};
    this.onCalibrationChange = options.onCalibrationChange || function () {};

    // Estado de teclado y cruceta
    this.keys = { up: false, down: false, left: false, right: false, shift: false };
    this.dpad = { up: false, down: false, left: false, right: false };
    this.keyVector = { x: 0, y: 0 };

    // Estado de joystick táctil
    this.joyActive = false;
    this.joyPointerId = null;
    this.joyVector = { x: 0, y: 0 };

    // Estado de arrastre sobre el canvas (táctil o mouse)
    this.dragActive = false;
    this.dragPointerId = null;
    this.dragOrigin = { x: 0, y: 0 };
    this.dragVector = { x: 0, y: 0 };

    // Modo Imán con Mouse (PC/Notebook)
    this.mouseFollowEnabled = false;
    this.mouseFollowActive = false;
    this.mouseFollowVector = { x: 0, y: 0 };

    // Estado del acelerómetro / giroscopio
    this.sensorSupported = ('DeviceOrientationEvent' in global) || ('DeviceMotionEvent' in global);
    this.sensorEnabled = false;
    this.sensorReceiving = false;
    this.rawBeta = 0;
    this.rawGamma = 0;
    this.calibration = {
      beta: (options.calibration && Number(options.calibration.beta)) || 0,
      gamma: (options.calibration && Number(options.calibration.gamma)) || 0
    };
    this.sensorVector = { x: 0, y: 0 };
    this.sensorLastEventAt = 0;

    // Salida combinada suavizada
    this.output = { x: 0, y: 0 };
    this.activeSource = 'Listo: Flechas / WASD / Táctil / Inclinación';

    this._onOrientationBound = this._handleOrientation.bind(this);
    this._onMotionBound = this._handleMotion.bind(this);

    this._bindKeyboard();
    this._bindJoystick();
    this._bindDpad();
    this._bindCanvasPointer();
    this._tryAutoStartSensor();
  }

  TiltControls.prototype.setMouseFollow = function (enabled) {
    this.mouseFollowEnabled = !!enabled;
    if (!enabled) {
      this.mouseFollowActive = false;
      this.mouseFollowVector.x = 0;
      this.mouseFollowVector.y = 0;
    }
  };

  TiltControls.prototype.getScreenAngle = function () {
    if (screen && screen.orientation && typeof screen.orientation.angle === 'number') {
      return screen.orientation.angle;
    }
    if (typeof global.orientation === 'number') {
      return global.orientation;
    }
    return 0;
  };

  TiltControls.prototype._tryAutoStartSensor = function () {
    if (!this.sensorSupported) {
      this.onSensorStatus('no-support', 'Sin sensor de inclinación en este dispositivo (usá teclado, mouse o táctil).');
      return;
    }
    // En iOS 13+ se requiere permiso explícito desde un click del usuario
    var needsPermission =
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function';

    if (needsPermission) {
      this.onSensorStatus('needs-permission', 'Tocá "Activar sensor" para permitir el acelerómetro en iOS.');
    } else {
      this._attachSensorListeners();
      this.onSensorStatus('listening', 'Escuchando inclinación del dispositivo (si es PC, usá flechas o mouse).');
    }
  };

  TiltControls.prototype.requestSensorPermission = function () {
    var self = this;
    if (!this.sensorSupported) {
      this.onSensorStatus('no-support', 'Este navegador o equipo no expone acelerómetro.');
      return Promise.resolve(false);
    }

    if (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    ) {
      return DeviceOrientationEvent.requestPermission()
        .then(function (state) {
          if (state === 'granted') {
            self._attachSensorListeners();
            self.onSensorStatus('active', 'Acelerómetro activado. ¡Incliná tu dispositivo!');
            return true;
          }
          self.onSensorStatus('denied', 'Permiso de inclinación denegado. Podés usar el joystick táctil.');
          return false;
        })
        .catch(function () {
          self.onSensorStatus('denied', 'No se pudo activar el sensor (requiere HTTPS en móviles).');
          return false;
        });
    }

    this._attachSensorListeners();
    this.onSensorStatus('active', 'Sensor de inclinación activo. Incliná el celular para mover la pelota.');
    return Promise.resolve(true);
  };

  TiltControls.prototype._attachSensorListeners = function () {
    if (this.sensorEnabled) return;
    this.sensorEnabled = true;
    global.addEventListener('deviceorientation', this._onOrientationBound, true);
    global.addEventListener('devicemotion', this._onMotionBound, true);
  };

  TiltControls.prototype._handleOrientation = function (ev) {
    if (ev.beta === null || ev.gamma === null) return;
    this.rawBeta = ev.beta;
    this.rawGamma = ev.gamma;
    this.sensorLastEventAt = performance.now();

    if (!this.sensorReceiving) {
      this.sensorReceiving = true;
      this.onSensorStatus('receiving', 'Acelerómetro activo y recibiendo inclinación en vivo.');
    }

    // Restar calibración guardada
    var relGamma = this.rawGamma - this.calibration.gamma;
    var relBeta = this.rawBeta - this.calibration.beta;

    // Compensar rotación de pantalla (portrait / landscape)
    var angle = this.getScreenAngle();
    var tx = relGamma;
    var ty = relBeta;
    if (angle === 90) {
      tx = relBeta;
      ty = -relGamma;
    } else if (angle === -90 || angle === 270) {
      tx = -relBeta;
      ty = relGamma;
    } else if (angle === 180) {
      tx = -relGamma;
      ty = -relBeta;
    }

    // Normalizar ±30° a [-1, 1] con zona muerta pequeña (1.2°)
    var maxDeg = 28;
    var nx = Math.abs(tx) < 1.2 ? 0 : clamp(tx / maxDeg, -1, 1);
    var ny = Math.abs(ty) < 1.2 ? 0 : clamp(ty / maxDeg, -1, 1);

    // Filtro paso bajo suave
    this.sensorVector.x += (nx - this.sensorVector.x) * 0.35;
    this.sensorVector.y += (ny - this.sensorVector.y) * 0.35;
  };

  TiltControls.prototype._handleMotion = function (ev) {
    // Fallback si deviceorientation no llegó en los últimos 600ms
    if (performance.now() - this.sensorLastEventAt < 600) return;
    var acc = ev.accelerationIncludingGravity;
    if (!acc || (acc.x === null && acc.y === null)) return;

    if (!this.sensorReceiving) {
      this.sensorReceiving = true;
      this.onSensorStatus('receiving', 'Acelerómetro (Motion) activo y recibiendo datos.');
    }

    var nx = clamp(-(acc.x || 0) / 5.5, -1, 1);
    var ny = clamp((acc.y || 0) / 5.5, -1, 1);
    this.sensorVector.x += (nx - this.sensorVector.x) * 0.3;
    this.sensorVector.y += (ny - this.sensorVector.y) * 0.3;
  };

  TiltControls.prototype.calibrate = function () {
    this.calibration.beta = this.rawBeta;
    this.calibration.gamma = this.rawGamma;
    this.sensorVector.x = 0;
    this.sensorVector.y = 0;
    this.onCalibrationChange({
      beta: Math.round(this.calibration.beta * 10) / 10,
      gamma: Math.round(this.calibration.gamma * 10) / 10
    });
    return this.calibration;
  };

  TiltControls.prototype._bindKeyboard = function () {
    var self = this;
    var setKey = function (code, pressed, ev) {
      var handled = true;
      switch (code) {
        case 'ArrowUp':
        case 'KeyW':
          self.keys.up = pressed;
          break;
        case 'ArrowDown':
        case 'KeyS':
          self.keys.down = pressed;
          break;
        case 'ArrowLeft':
        case 'KeyA':
          self.keys.left = pressed;
          break;
        case 'ArrowRight':
        case 'KeyD':
          self.keys.right = pressed;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          self.keys.shift = pressed;
          break;
        default:
          handled = false;
      }
      if (handled && ev && code.indexOf('Arrow') === 0) {
        ev.preventDefault();
      }
    };

    global.addEventListener('keydown', function (ev) {
      setKey(ev.code, true, ev);
    });
    global.addEventListener('keyup', function (ev) {
      setKey(ev.code, false, ev);
    });
    global.addEventListener('blur', function () {
      self.keys = { up: false, down: false, left: false, right: false, shift: false };
    });
  };

  TiltControls.prototype._bindJoystick = function () {
    if (!this.joystickBase || !this.joystickKnob) return;
    var self = this;
    var maxRadius = 38;

    var updateKnob = function (clientX, clientY) {
      var rect = self.joystickBase.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var dx = clientX - cx;
      var dy = clientY - cy;
      var dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      self.joystickKnob.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)';
      self.joyVector.x = clamp(dx / maxRadius, -1, 1);
      self.joyVector.y = clamp(dy / maxRadius, -1, 1);
    };

    var resetKnob = function () {
      self.joyActive = false;
      self.joyPointerId = null;
      self.joyVector.x = 0;
      self.joyVector.y = 0;
      self.joystickKnob.style.transform = 'translate(0px, 0px)';
    };

    this.joystickBase.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      self.joyActive = true;
      self.joyPointerId = ev.pointerId;
      if (self.joystickBase.setPointerCapture) {
        try { self.joystickBase.setPointerCapture(ev.pointerId); } catch (e) {}
      }
      updateKnob(ev.clientX, ev.clientY);
    });

    this.joystickBase.addEventListener('pointermove', function (ev) {
      if (!self.joyActive || ev.pointerId !== self.joyPointerId) return;
      ev.preventDefault();
      updateKnob(ev.clientX, ev.clientY);
    });

    this.joystickBase.addEventListener('pointerup', function (ev) {
      if (ev.pointerId === self.joyPointerId) resetKnob();
    });
    this.joystickBase.addEventListener('pointercancel', resetKnob);
  };

  TiltControls.prototype._bindDpad = function () {
    var self = this;
    this.dpadButtons.forEach(function (btn) {
      var dir = btn.getAttribute('data-dir');
      if (!dir) return;
      var press = function (ev) {
        ev.preventDefault();
        self.dpad[dir] = true;
        btn.classList.add('pressed');
      };
      var release = function () {
        self.dpad[dir] = false;
        btn.classList.remove('pressed');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('pointercancel', release);
    });
  };

  TiltControls.prototype._bindCanvasPointer = function () {
    if (!this.canvas) return;
    var self = this;
    var dragMaxPx = 95;

    this.canvas.addEventListener('pointerdown', function (ev) {
      if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return;
      ev.preventDefault();
      self.dragActive = true;
      self.dragPointerId = ev.pointerId;
      self.dragOrigin.x = ev.clientX;
      self.dragOrigin.y = ev.clientY;
      self.dragVector.x = 0;
      self.dragVector.y = 0;
      if (self.canvas.setPointerCapture) {
        try { self.canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      }
    });

    this.canvas.addEventListener('pointermove', function (ev) {
      if (self.dragActive && ev.pointerId === self.dragPointerId) {
        ev.preventDefault();
        var dx = ev.clientX - self.dragOrigin.x;
        var dy = ev.clientY - self.dragOrigin.y;
        var dist = Math.hypot(dx, dy);
        if (dist > dragMaxPx) {
          dx = (dx / dist) * dragMaxPx;
          dy = (dy / dist) * dragMaxPx;
        }
        self.dragVector.x = clamp(dx / dragMaxPx, -1, 1);
        self.dragVector.y = clamp(dy / dragMaxPx, -1, 1);
      } else if (self.mouseFollowEnabled && ev.pointerType === 'mouse') {
        var rect = self.canvas.getBoundingClientRect();
        var nx = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
        var ny = ((ev.clientY - rect.top) / rect.height - 0.5) * 2;
        self.mouseFollowActive = true;
        self.mouseFollowVector.x = clamp(nx * 1.15, -1, 1);
        self.mouseFollowVector.y = clamp(ny * 1.15, -1, 1);
      }
    });

    var endDrag = function (ev) {
      if (self.dragActive && (!ev || ev.pointerId === self.dragPointerId)) {
        self.dragActive = false;
        self.dragPointerId = null;
        self.dragVector.x = 0;
        self.dragVector.y = 0;
      }
    };

    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
    this.canvas.addEventListener('pointerleave', function () {
      self.mouseFollowActive = false;
      self.mouseFollowVector.x = 0;
      self.mouseFollowVector.y = 0;
    });
  };

  TiltControls.prototype.update = function (dt) {
    // 1) Vector de teclado + cruceta con rampa suave (simula inclinar el tablero)
    var targetKX = (this.keys.right || this.dpad.right ? 1 : 0) - (this.keys.left || this.dpad.left ? 1 : 0);
    var targetKY = (this.keys.down || this.dpad.down ? 1 : 0) - (this.keys.up || this.dpad.up ? 1 : 0);
    if (targetKX !== 0 && targetKY !== 0) {
      targetKX *= 0.7071;
      targetKY *= 0.7071;
    }
    if (this.keys.shift) {
      targetKX *= 0.45;
      targetKY *= 0.45;
    }
    var ramp = Math.min(1, dt * 11);
    this.keyVector.x += (targetKX - this.keyVector.x) * ramp;
    this.keyVector.y += (targetKY - this.keyVector.y) * ramp;

    var keyMag = Math.hypot(this.keyVector.x, this.keyVector.y);
    var joyMag = Math.hypot(this.joyVector.x, this.joyVector.y);
    var dragMag = Math.hypot(this.dragVector.x, this.dragVector.y);
    var sensorMag = Math.hypot(this.sensorVector.x, this.sensorVector.y);

    // Prioridad intuitiva: interacción directa activa > teclado/dpad > modo imán mouse > acelerómetro
    var ox = 0;
    var oy = 0;

    if (this.joyActive && joyMag > 0.03) {
      ox = this.joyVector.x;
      oy = this.joyVector.y;
      this.activeSource = 'Control: Joystick táctil';
    } else if (this.dragActive && dragMag > 0.03) {
      ox = this.dragVector.x;
      oy = this.dragVector.y;
      this.activeSource = 'Control: Arrastre sobre tablero';
    } else if (keyMag > 0.03) {
      ox = this.keyVector.x;
      oy = this.keyVector.y;
      var usingDpad = this.dpad.up || this.dpad.down || this.dpad.left || this.dpad.right;
      this.activeSource = usingDpad
        ? 'Control: Cruceta táctil'
        : (this.keys.shift ? 'Control: Teclado (modo precisión)' : 'Control: Teclado (Flechas / WASD)');
    } else if (this.mouseFollowEnabled && this.mouseFollowActive) {
      ox = this.mouseFollowVector.x;
      oy = this.mouseFollowVector.y;
      this.activeSource = 'Control: Imán con Mouse';
    } else if (this.sensorReceiving) {
      ox = this.sensorVector.x;
      oy = this.sensorVector.y;
      this.activeSource = sensorMag > 0.04
        ? 'Control: Inclinación del celular (Acelerómetro)'
        : 'Acelerómetro activo (centrado)';
    } else {
      ox = 0;
      oy = 0;
    }

    this.output.x = clamp(ox, -1, 1);
    this.output.y = clamp(oy, -1, 1);
    return this.output;
  };

  global.TiltControls = TiltControls;
})(window);
