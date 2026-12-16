/* === BLOQUE 1: INICIO DEL MÓDULO DE SONIDO Y VIBRACIÓN === */
(function (global) {                                     // Función privada del módulo de audio
  'use strict';                                          // Modo estricto de JavaScript

  /* === BLOQUE 2: CONFIGURACIÓN INICIAL DEL AUDIO === */
  var AudioEngine = {                                    // Objeto que agrupa sonidos y vibración
    ctx: null,                                           // Contexto de Web Audio API (se crea al tocar)
    enabled: true,                                       // Indica si el sonido está encendido
    hapticsEnabled: true,                                // Indica si la vibración está encendida
    lastBounceAt: 0,                                     // Hora del último rebote para no repetir mucho

    init: function () {                                  // Prepara y desbloquea el audio del navegador
      if (!this.ctx) {                                   // Si todavía no se creó el contexto
        var AudioCtx = global.AudioContext || global.webkitAudioContext; // Compatibilidad navegador
        if (AudioCtx) {                                  // Si el navegador soporta Web Audio
          this.ctx = new AudioCtx();                     // Crea el motor de sonido
        }                                                // Fin del if AudioCtx
      }                                                  // Fin del if !this.ctx
      if (this.ctx && this.ctx.state === 'suspended') {  // Si el navegador lo dejó pausado
        this.ctx.resume().catch(function () {});         // Lo reanuda tras un clic del usuario
      }                                                  // Fin de reanudación
    },                                                   // Fin de init

    setEnabled: function (val) {                         // Activa o silencia los efectos
      this.enabled = !!val;                              // Convierte el valor a verdadero/falso
    },                                                   // Fin de setEnabled

    setHaptics: function (val) {                         // Activa o desactiva la vibración
      this.hapticsEnabled = !!val;                       // Guarda el valor booleano
    },                                                   // Fin de setHaptics

    /* === BLOQUE 3: VIBRACIÓN Y SINTETIZADOR DE NOTAS === */
    vibrate: function (pattern) {                        // Hace vibrar el celular con un patrón
      if (!this.hapticsEnabled) return;                  // Sale si la vibración está apagada
      if (navigator && typeof navigator.vibrate === 'function') { // Si el equipo soporta vibración
        try {                                            // Ejecuta de forma segura
          navigator.vibrate(pattern);                    // Vibra los milisegundos indicados
        } catch (e) {}                                   // Ignora si el navegador lo bloquea
      }                                                  // Fin de verificación
    },                                                   // Fin de vibrate

    playTone: function (freq, duration, type, volume, slideTo) { // Crea una nota musical por código
      if (!this.enabled) return;                         // No suena si el audio está silenciado
      this.init();                                       // Asegura que el contexto esté listo
      if (!this.ctx) return;                             // Sale si no hay soporte de audio

      var now = this.ctx.currentTime;                    // Toma el reloj exacto del motor de audio
      var osc = this.ctx.createOscillator();             // Crea generador de onda sonora
      var gain = this.ctx.createGain();                  // Crea control de volumen
      osc.type = type || 'sine';                         // Tipo de onda ('sine', 'triangle', etc.)
      osc.frequency.setValueAtTime(freq, now);           // Fija la nota inicial en Hertz
      if (slideTo) {                                     // Si la nota debe subir o bajar de tono
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration); // Desliza
      }                                                  // Fin del deslizamiento de tono

      gain.gain.setValueAtTime(Math.max(0.001, volume || 0.12), now); // Fija volumen inicial
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration); // Baja volumen suavemente

      osc.connect(gain);                                 // Conecta el oscilador al volumen
      gain.connect(this.ctx.destination);                // Conecta el volumen a los parlantes
      osc.start(now);                                    // Empieza a sonar ahora
      osc.stop(now + duration + 0.01);                   // Detiene la nota al terminar
    },                                                   // Fin de playTone

    /* === BLOQUE 4: EFECTOS DE CADA ACCIÓN DEL JUEGO === */
    bounce: function (impactSpeed) {                     // Sonido al chocar contra una pared
      var now = performance.now();                       // Toma la hora actual en milisegundos
      if (now - this.lastBounceAt < 65) return;          // Evita sonar demasiadas veces seguidas
      this.lastBounceAt = now;                           // Guarda la hora de este golpe

      var intensity = Math.min(1, Math.max(0.15, impactSpeed / 380)); // Calcula fuerza (0.15 a 1)
      this.playTone(130 + intensity * 90, 0.07, 'triangle', 0.08 * intensity, 75); // Golpe corto
      if (intensity > 0.55) {                            // Si el golpe fue fuerte
        this.vibrate(12);                                // Da una vibración muy cortita
      }                                                  // Fin del if
    },                                                   // Fin de bounce

    bumper: function () {                                // Sonido al rebotar en un bumper dorado
      this.playTone(320, 0.14, 'sine', 0.16, 680);       // Tono ascendente estilo pinball
      this.vibrate(25);                                  // Vibración de 25 ms
    },                                                   // Fin de bumper

    star: function () {                                  // Sonido al agarrar una estrella
      var self = this;                                   // Guarda referencia para el temporizador
      this.playTone(660, 0.12, 'sine', 0.14, 880);       // Primera nota aguda
      setTimeout(function () {                           // Espera 65 ms para la segunda nota
        self.playTone(990, 0.16, 'triangle', 0.13, 1320); // Segunda nota más brillante
      }, 65);                                            // Fin de espera
      this.vibrate([18, 25, 22]);                        // Doble vibración cortita
    },                                                   // Fin de star

    checkpoint: function () {                            // Sonido al pasar por el punto de control
      var self = this;                                   // Guarda referencia al motor
      this.playTone(523.25, 0.12, 'triangle', 0.13);     // Nota Do
      setTimeout(function () {                           // Espera 90 ms
        self.playTone(659.25, 0.16, 'triangle', 0.13);   // Nota Mi
      }, 90);                                            // Fin de espera
      this.vibrate(30);                                  // Vibración de confirmación
    },                                                   // Fin de checkpoint

    fall: function () {                                  // Sonido al caer en un pozo negro
      this.playTone(280, 0.34, 'sawtooth', 0.11, 55);    // Tono grave que cae rápidamente
      this.vibrate([45, 30, 65]);                        // Vibración doble de alerta
    },                                                   // Fin de fall

    win: function () {                                   // Fanfarria al llegar a la meta verde
      var self = this;                                   // Guarda referencia al motor
      var notes = [523.25, 659.25, 783.99, 1046.5];      // Notas Do, Mi, Sol, Do agudo
      notes.forEach(function (n, idx) {                  // Recorre las 4 notas
        setTimeout(function () {                         // Espacia cada nota 95 ms
          self.playTone(n, idx === notes.length - 1 ? 0.36 : 0.14, 'triangle', 0.15); // Toca nota
        }, idx * 95);                                    // Tiempo de retardo por nota
      });                                                // Fin del bucle de notas
      this.vibrate([30, 35, 30, 35, 75]);                // Vibración festiva de victoria
    }                                                    // Fin de win
  };                                                     // Fin de AudioEngine

  global.TiltAudio = AudioEngine;                        // Publica TiltAudio en window
})(window);                                              // Ejecuta el módulo con window
