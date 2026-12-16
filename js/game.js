/* === BLOQUE 1: INICIO DEL MOTOR DE JUEGO === */
(function (global) {                                     // Función privada del motor de física y dibujo
  'use strict';                                          // Activa modo estricto de JavaScript

  /* === BLOQUE 2: CONSTANTES DE FÍSICA === */
  var BALL_RADIUS = 16;                                  // Radio de la pelota en píxeles lógicos
  var MAX_SPEED = 560;                                   // Velocidad máxima permitida
  var GRAVITY_ACCEL = 940;                               // Fuerza con que acelera al inclinar
  var FRICTION = 0.986;                                  // Rozamiento que frena suavemente la pelota

  function clamp(v, min, max) {                          // Mantiene un valor entre mínimo y máximo
    return Math.max(min, Math.min(max, v));              // Devuelve valor recortado
  }                                                      // Fin de clamp

  /* === BLOQUE 3: CONSTRUCTOR DEL JUEGO === */
  function TiltGame(canvas, callbacks) {                 // Inicializa el tablero y sus variables
    this.canvas = canvas;                                // Referencia al elemento HTML <canvas>
    this.ctx = canvas.getContext('2d');                  // Herramienta para dibujar figuras 2D
    this.callbacks = callbacks || {};                    // Funciones de aviso hacia app.js

    this.W = global.TiltLevels.WORLD_WIDTH;              // Ancho lógico del mundo (800)
    this.H = global.TiltLevels.WORLD_HEIGHT;             // Alto lógico del mundo (520)
    this.BORDER = global.TiltLevels.BORDER;              // Grosor del marco exterior (18)

    this.level = global.TiltLevels.getById(1);           // Nivel cargado actualmente
    this.ball = { x: 85, y: 95, vx: 0, vy: 0, scale: 1 }; // Posición, velocidad y tamaño de pelota
    this.collectedStars = [];                            // Estrellas ya juntadas en esta partida
    this.checkpointReached = false;                      // Si ya tocó el punto de control azul
    this.elapsedMs = 0;                                  // Tiempo jugado en milisegundos
    this.attempts = 1;                                   // Contador de intentos del nivel
    this.simTime = 0;                                    // Reloj interno para animaciones

    this.running = false;                                // Si el bucle de animación está andando
    this.paused = true;                                  // Si la física está pausada
    this.falling = false;                                // Si la pelota está cayendo en un pozo
    this.fallTarget = null;                              // Pozo al que está cayendo
    this.fallTimer = 0;                                  // Tiempo transcurrido de animación de caída
    this.won = false;                                    // Si ya entró en el portal verde
    this.winTimer = 0;                                   // Tiempo de animación de victoria

    this.particles = [];                                 // Chispas visuales activas
    this.bumperFlashes = {};                             // Brillo momentáneo al golpear bumpers
    this.trail = [];                                     // Estela celeste detrás de la pelota
    this.tiltVector = { x: 0, y: 0 };                    // Inclinación recibida desde controls.js
    this.theme = 'dark';                                 // Tema visual actual ('dark' o 'light')
    this.sensitivity = 1.0;                              // Multiplicador de sensibilidad

    this.rafId = null;                                   // ID del próximo cuadro de animación
    this.lastFrameAt = 0;                                // Hora del cuadro anterior
    this.lastSaveAt = 0;                                 // Hora del último guardado periódico

    this.resize();                                       // Ajusta resolución del canvas al tamaño actual
  }                                                      // Fin del constructor TiltGame

  /* === BLOQUE 4: TAMAÑO, CARGA DE NIVEL Y BUCLE === */
  TiltGame.prototype.resize = function () {              // Ajusta resolución nítida (HiDPI) del canvas
    var rect = this.canvas.getBoundingClientRect();      // Lee tamaño real en pantalla
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5); // Densidad de píxeles de la pantalla
    var targetW = Math.max(300, Math.round(rect.width * dpr));  // Ancho interno en píxeles
    var targetH = Math.max(195, Math.round(rect.height * dpr)); // Alto interno en píxeles
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) { // Si cambió el tamaño
      this.canvas.width = targetW;                       // Aplica nuevo ancho interno
      this.canvas.height = targetH;                      // Aplica nuevo alto interno
    }                                                    // Fin si cambió
    this.render();                                       // Redibuja el tablero inmediatamente
  };                                                     // Fin de resize

  TiltGame.prototype.setTheme = function (theme) {       // Cambia colores del tablero claro/oscuro
    this.theme = theme === 'light' ? 'light' : 'dark';   // Valida y guarda tema
    this.render();                                       // Redibuja con la nueva paleta
  };                                                     // Fin de setTheme

  TiltGame.prototype.setSensitivity = function (val) {   // Cambia sensibilidad de inclinación
    this.sensitivity = clamp(Number(val) || 1.0, 0.5, 2.0); // Mantiene entre 0.5x y 2.0x
  };                                                     // Fin de setSensitivity

  TiltGame.prototype.setTiltVector = function (x, y) {   // Recibe fuerza actual de los controles
    this.tiltVector.x = clamp(x, -1, 1);                 // Guarda eje horizontal
    this.tiltVector.y = clamp(y, -1, 1);                 // Guarda eje vertical
  };                                                     // Fin de setTiltVector

  TiltGame.prototype.loadLevel = function (levelId, savedSnapshot) { // Carga un nivel nuevo o guardado
    this.level = global.TiltLevels.getById(levelId);     // Busca los datos del nivel pedido
    this.particles = [];                                 // Limpia chispas viejas
    this.bumperFlashes = {};                             // Limpia destellos de bumpers
    this.trail = [];                                     // Limpia estela de la pelota
    this.falling = false;                                // Resetea estado de caída
    this.fallTarget = null;                              // Limpia pozo destino
    this.fallTimer = 0;                                  // Reinicia reloj de caída
    this.won = false;                                    // Resetea estado de victoria
    this.winTimer = 0;                                   // Reinicia reloj de victoria

    if (savedSnapshot && savedSnapshot.currentLevel === this.level.id && savedSnapshot.ball) { // ¿Hay partida guardada?
      this.ball = {                                      // Restaura pelota donde quedó
        x: clamp(savedSnapshot.ball.x, this.BORDER + BALL_RADIUS, this.W - this.BORDER - BALL_RADIUS),
        y: clamp(savedSnapshot.ball.y, this.BORDER + BALL_RADIUS, this.H - this.BORDER - BALL_RADIUS),
        vx: Number(savedSnapshot.ball.vx) || 0,          // Restaura velocidad X
        vy: Number(savedSnapshot.ball.vy) || 0,          // Restaura velocidad Y
        scale: 1                                         // Tamaño normal
      };                                                 // Fin restauración de pelota
      this.elapsedMs = Math.max(0, Number(savedSnapshot.elapsedMs) || 0); // Restaura cronómetro
      this.collectedStars = Array.isArray(savedSnapshot.collectedStars)   // Restaura estrellas
        ? savedSnapshot.collectedStars.slice()
        : [];
      this.checkpointReached = !!savedSnapshot.checkpointReached;         // Restaura checkpoint
      this.attempts = Math.max(1, Number(savedSnapshot.attempts) || 1);   // Restaura intentos
      this.simTime = this.elapsedMs / 1000;              // Sincroniza reloj de animaciones
    } else {                                             // Si empieza el nivel desde cero
      this.ball = {                                      // Ubica pelota en la salida
        x: this.level.start.x,                           // X inicial del nivel
        y: this.level.start.y,                           // Y inicial del nivel
        vx: 0,                                           // Quieta en X
        vy: 0,                                           // Quieta en Y
        scale: 1                                         // Tamaño completo
      };                                                 // Fin pelota inicial
      this.elapsedMs = 0;                                // Cronómetro en cero
      this.collectedStars = [];                          // Sin estrellas juntadas
      this.checkpointReached = false;                    // Checkpoint sin tocar
      this.attempts = 1;                                 // Primer intento
      this.simTime = 0;                                  // Reloj de animación en cero
    }                                                    // Fin if/else restauración

    this.render();                                       // Dibuja el nivel cargado
  };                                                     // Fin de loadLevel

  TiltGame.prototype.restartLevel = function () {        // Reinicia el nivel actual al inicio
    this.loadLevel(this.level.id, null);                 // Carga sin datos guardados
    this.paused = false;                                 // Quita pausa
    this.startLoop();                                    // Asegura que el bucle corra
  };                                                     // Fin de restartLevel

  TiltGame.prototype.getSnapshot = function () {         // Arma foto exacta para guardar partida
    return {                                             // Devuelve objeto resumido
      currentLevel: this.level.id,                       // Número de nivel actual
      ball: {                                            // Posición y velocidad redondeadas
        x: Math.round(this.ball.x * 10) / 10,
        y: Math.round(this.ball.y * 10) / 10,
        vx: Math.round(this.ball.vx * 10) / 10,
        vy: Math.round(this.ball.vy * 10) / 10
      },                                                 // Fin ball
      elapsedMs: Math.round(this.elapsedMs),             // Tiempo acumulado en ms
      collectedStars: this.collectedStars.slice(),       // Copia de estrellas agarradas
      checkpointReached: this.checkpointReached,         // Estado del checkpoint
      attempts: this.attempts                            // Cantidad de intentos
    };                                                   // Fin objeto foto
  };                                                     // Fin de getSnapshot

  TiltGame.prototype.start = function () {               // Reanuda el movimiento del juego
    this.paused = false;                                 // Quita pausa
    this.startLoop();                                    // Arranca bucle si estaba detenido
  };                                                     // Fin de start

  TiltGame.prototype.pause = function () {               // Congela la física del juego
    this.paused = true;                                  // Activa pausa
    this.render();                                       // Mantiene dibujo actualizado
  };                                                     // Fin de pause

  TiltGame.prototype.startLoop = function () {           // Inicia animación continua a 60 FPS
    if (this.running) return;                            // Evita lanzar dos bucles a la vez
    this.running = true;                                 // Marca bucle activo
    this.lastFrameAt = performance.now();                // Registra hora de inicio
    var self = this;                                     // Guarda referencia al motor
    var tick = function (now) {                          // Función ejecutada en cada cuadro
      if (!self.running) return;                         // Se detiene si pararon el bucle
      var dt = Math.min(0.05, Math.max(0.001, (now - self.lastFrameAt) / 1000)); // Segundos desde último frame
      self.lastFrameAt = now;                            // Actualiza hora del último frame

      if (self.callbacks.onBeforeFrame) {                // Antes de mover física
        self.callbacks.onBeforeFrame(dt);                // Lee controles y mueve burbuja HUD
      }                                                  // Fin callback previo

      if (!self.paused) {                                // Si el juego no está pausado
        self.update(dt, now);                            // Calcula física y colisiones
      }                                                  // Fin si no está pausado
      self.render();                                     // Dibuja el cuadro en el canvas
      self.rafId = requestAnimationFrame(tick);          // Pide al navegador el siguiente cuadro
    };                                                   // Fin de tick
    this.rafId = requestAnimationFrame(tick);            // Lanza el primer cuadro
  };                                                     // Fin de startLoop

  TiltGame.prototype.stopLoop = function () {            // Detiene por completo el bucle
    this.running = false;                                // Marca detenido
    if (this.rafId) {                                    // Si hay un cuadro programado
      cancelAnimationFrame(this.rafId);                  // Lo cancela
      this.rafId = null;                                 // Limpia referencia
    }                                                    // Fin if
  };                                                     // Fin de stopLoop

  /* === BLOQUE 5: FÍSICA POR FOTOGRAMA === */
  TiltGame.prototype.getMovingWallRect = function (mw, t) { // Calcula dónde está una compuerta móvil
    var wave = 0.5 - 0.5 * Math.cos(t * mw.speed + (mw.phase || 0)); // Onda suave de 0 a 1 y vuelta
    return {                                             // Devuelve rectángulo actual
      x: mw.x + mw.moveX * wave,                         // Posición X desplazada
      y: mw.y + mw.moveY * wave,                         // Posición Y desplazada
      w: mw.w,                                           // Ancho de compuerta
      h: mw.h                                            // Alto de compuerta
    };                                                   // Fin rectángulo móvil
  };                                                     // Fin de getMovingWallRect

  TiltGame.prototype.spawnParticles = function (x, y, color, count) { // Crea explosión de chispas
    for (var i = 0; i < count; i++) {                    // Repite según cantidad pedida
      var angle = Math.random() * Math.PI * 2;           // Dirección al azar (0° a 360°)
      var speed = 55 + Math.random() * 170;              // Velocidad al azar
      this.particles.push({                              // Agrega partícula a la lista
        x: x,                                            // Nace en X
        y: y,                                            // Nace en Y
        vx: Math.cos(angle) * speed,                     // Velocidad horizontal
        vy: Math.sin(angle) * speed,                     // Velocidad vertical
        life: 0.45 + Math.random() * 0.35,               // Duración restante en segundos
        maxLife: 0.8,                                    // Duración máxima para transparencia
        r: 2.5 + Math.random() * 3.5,                    // Radio de la chispa
        color: color                                     // Color de la chispa
      });                                                // Fin push
    }                                                    // Fin for
  };                                                     // Fin de spawnParticles

  TiltGame.prototype.update = function (dt, now) {       // Actualiza toda la física del juego
    this.simTime += dt;                                  // Avanza reloj interno de animaciones

    for (var p = this.particles.length - 1; p >= 0; p--) { // Recorre partículas de atrás hacia adelante
      var pt = this.particles[p];                        // Toma partícula actual
      pt.x += pt.vx * dt;                                // Mueve X
      pt.y += pt.vy * dt;                                // Mueve Y
      pt.vx *= 0.94;                                     // Frena X
      pt.vy *= 0.94;                                     // Frena Y
      pt.life -= dt;                                     // Resta vida
      if (pt.life <= 0) this.particles.splice(p, 1);     // La borra cuando se apaga
    }                                                    // Fin actualización partículas

    for (var key in this.bumperFlashes) {                // Recorre destellos de bumpers
      if (this.bumperFlashes[key] > 0) {                 // Si todavía brilla
        this.bumperFlashes[key] = Math.max(0, this.bumperFlashes[key] - dt * 4); // Apaga suave
      }                                                  // Fin if
    }                                                    // Fin destellos

    if (this.falling) {                                  // Si la pelota está cayendo en un pozo
      this.fallTimer += dt;                              // Suma tiempo de caída
      var ft = clamp(this.fallTimer / 0.42, 0, 1);       // Progreso de 0 a 1
      if (this.fallTarget) {                             // Si tiene pozo destino
        this.ball.x += (this.fallTarget.x - this.ball.x) * 0.24; // Atrae X al centro del pozo
        this.ball.y += (this.fallTarget.y - this.ball.y) * 0.24; // Atrae Y al centro del pozo
      }                                                  // Fin atracción
      this.ball.scale = Math.max(0.05, 1 - ft);          // Achica la pelota al caer
      if (this.fallTimer >= 0.45) {                      // Cuando termina la caída
        this.falling = false;                            // Termina estado de caída
        this.fallTarget = null;                          // Limpia destino
        this.fallTimer = 0;                              // Reinicia temporizador
        this.attempts += 1;                              // Suma 1 intento
        var spawn = (this.checkpointReached && this.level.checkpoint) // Elige reaparición
          ? this.level.checkpoint                        // Reaparece en checkpoint si lo tocó
          : this.level.start;                            // Si no, vuelve al inicio
        this.ball.x = spawn.x;                           // Ubica X
        this.ball.y = spawn.y;                           // Ubica Y
        this.ball.vx = 0;                                // Detiene velocidad X
        this.ball.vy = 0;                                // Detiene velocidad Y
        this.ball.scale = 1;                             // Restaura tamaño normal
        this.trail = [];                                 // Limpia estela
        this.spawnParticles(spawn.x, spawn.y, '#38bdf8', 12); // Efecto de reaparición
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(true); // Guarda cambio
      }                                                  // Fin reaparición
      return;                                            // No corre física normal mientras cae
    }                                                    // Fin si está cayendo

    if (this.won) {                                      // Si ya cruzó la meta
      this.winTimer += dt;                               // Avanza animación de victoria
      this.ball.x += (this.level.goal.x - this.ball.x) * 0.22; // Centra pelota en portal X
      this.ball.y += (this.level.goal.y - this.ball.y) * 0.22; // Centra pelota en portal Y
      this.ball.scale = Math.max(0.25, 1 - this.winTimer * 1.4); // Absorbe pelota en el portal
      return;                                            // Fin del cuadro
    }                                                    // Fin si ganó

    this.elapsedMs += dt * 1000;                         // Avanza el cronómetro de partida

    var steps = 4;                                       // Divide cada frame en 4 sub-pasos precisos
    var subDt = dt / steps;                              // Tiempo de cada sub-paso
    var ax = this.tiltVector.x * GRAVITY_ACCEL * this.sensitivity; // Aceleración horizontal
    var ay = this.tiltVector.y * GRAVITY_ACCEL * this.sensitivity; // Aceleración vertical

    for (var s = 0; s < steps; s++) {                    // Ejecuta los 4 sub-pasos físicos
      var stepTime = this.simTime - dt + subDt * (s + 1); // Reloj exacto de este sub-paso

      this.ball.vx += ax * subDt;                        // Aplica aceleración a velocidad X
      this.ball.vy += ay * subDt;                        // Aplica aceleración a velocidad Y

      for (var b = 0; b < this.level.boosts.length; b++) { // Revisa cada franja turbo
        var pad = this.level.boosts[b];                  // Franja actual
        if (                                             // Si la pelota está encima de la franja
          this.ball.x >= pad.x &&
          this.ball.x <= pad.x + pad.w &&
          this.ball.y >= pad.y &&
          this.ball.y <= pad.y + pad.h
        ) {                                              // Aplica impulso extra
          this.ball.vx += pad.dx * 1150 * subDt;         // Empuja en X
          this.ball.vy += pad.dy * 1150 * subDt;         // Empuja en Y
        }                                                // Fin empuje turbo
      }                                                  // Fin bucle boosts

      for (var h = 0; h < this.level.holes.length; h++) { // Revisa cada pozo gravitacional
        var hole = this.level.holes[h];                  // Pozo actual
        var hdx = hole.x - this.ball.x;                  // Distancia X al pozo
        var hdy = hole.y - this.ball.y;                  // Distancia Y al pozo
        var hdist = Math.hypot(hdx, hdy);                // Distancia diagonal al pozo
        if (hdist < hole.r + 14 && hdist > 0.5) {        // Si roza el borde del pozo
          var pull = (1 - hdist / (hole.r + 14)) * 680;  // Fuerza de atracción creciente
          this.ball.vx += (hdx / hdist) * pull * subDt;  // Jala en X hacia el pozo
          this.ball.vy += (hdy / hdist) * pull * subDt;  // Jala en Y hacia el pozo
        }                                                // Fin atracción de borde
        if (hdist < hole.r * 0.86) {                     // Si cayó dentro del agujero
          this.falling = true;                           // Inicia animación de caída
          this.fallTarget = hole;                        // Guarda en qué pozo cayó
          this.fallTimer = 0;                            // Inicia contador de caída
          this.ball.vx = 0;                              // Detiene velocidad X
          this.ball.vy = 0;                              // Detiene velocidad Y
          global.TiltAudio.fall();                       // Sonido de caída
          this.spawnParticles(hole.x, hole.y, '#f87171', 16); // Chispas rojas
          return;                                        // Sale de update en este cuadro
        }                                                // Fin caída en pozo
      }                                                  // Fin bucle pozos

      var damping = Math.pow(FRICTION, subDt * 60);      // Calcula fricción proporcional al tiempo
      this.ball.vx *= damping;                           // Aplica rozamiento en X
      this.ball.vy *= damping;                           // Aplica rozamiento en Y

      var speed = Math.hypot(this.ball.vx, this.ball.vy); // Velocidad total actual
      if (speed > MAX_SPEED) {                           // Si superó el límite de velocidad
        this.ball.vx = (this.ball.vx / speed) * MAX_SPEED; // Recorta velocidad X
        this.ball.vy = (this.ball.vy / speed) * MAX_SPEED; // Recorta velocidad Y
      }                                                  // Fin límite de velocidad

      this.ball.x += this.ball.vx * subDt;               // Avanza posición X
      this.ball.y += this.ball.vy * subDt;               // Avanza posición Y

      this.resolveBounds();                              // Rebota contra el marco exterior

      for (var w = 0; w < this.level.walls.length; w++) { // Revisa cada pared fija
        this.resolveRectCollision(this.level.walls[w], 0.42); // Resuelve choque y rebote
      }                                                  // Fin paredes fijas

      for (var m = 0; m < this.level.movingWalls.length; m++) { // Revisa compuertas móviles
        var mwRect = this.getMovingWallRect(this.level.movingWalls[m], stepTime); // Posición actual
        this.resolveRectCollision(mwRect, 0.48);         // Resuelve choque con compuerta
      }                                                  // Fin compuertas móviles

      for (var k = 0; k < this.level.bumpers.length; k++) { // Revisa cada bumper elástico
        var bmp = this.level.bumpers[k];                 // Bumper actual
        var bdx = this.ball.x - bmp.x;                   // Diferencia X desde centro del bumper
        var bdy = this.ball.y - bmp.y;                   // Diferencia Y desde centro del bumper
        var bdist = Math.hypot(bdx, bdy);                // Distancia entre centros
        var minDist = BALL_RADIUS + bmp.r;               // Distancia mínima sin superponerse
        if (bdist < minDist && bdist > 0.001) {          // Si chocó con el bumper
          var nx = bdx / bdist;                          // Dirección normal X del rebote
          var ny = bdy / bdist;                          // Dirección normal Y del rebote
          this.ball.x = bmp.x + nx * minDist;            // Separa pelota fuera del bumper en X
          this.ball.y = bmp.y + ny * minDist;            // Separa pelota fuera del bumper en Y
          var dot = this.ball.vx * nx + this.ball.vy * ny; // Velocidad hacia el bumper
          if (dot < 0) {                                 // Si se estaba acercando
            this.ball.vx -= 2 * dot * nx;                // Refleja velocidad X
            this.ball.vy -= 2 * dot * ny;                // Refleja velocidad Y
          }                                              // Fin reflejo
          this.ball.vx += nx * 195;                      // Agrega empuje extra tipo pinball X
          this.ball.vy += ny * 195;                      // Agrega empuje extra tipo pinball Y
          this.bumperFlashes[k] = 1;                     // Enciende destello del bumper
          this.spawnParticles(bmp.x + nx * bmp.r, bmp.y + ny * bmp.r, '#f59e0b', 10); // Chispas
          global.TiltAudio.bumper();                     // Reproduce sonido de bumper
        }                                                // Fin choque bumper
      }                                                  // Fin bucle bumpers
    }                                                    // Fin bucle de 4 sub-pasos

    if (Math.hypot(this.ball.vx, this.ball.vy) > 35) {   // Si la pelota se mueve rápido
      this.trail.push({ x: this.ball.x, y: this.ball.y }); // Agrega punto a la estela
      if (this.trail.length > 14) this.trail.shift();    // Mantiene máximo 14 puntos
    } else if (this.trail.length > 0) {                  // Si está casi quieta
      this.trail.shift();                                // Borra la estela poco a poco
    }                                                    // Fin estela

    for (var st = 0; st < this.level.stars.length; st++) { // Revisa las 3 estrellas del nivel
      if (this.collectedStars.indexOf(st) !== -1) continue; // Salta si ya fue agarrada
      var star = this.level.stars[st];                   // Estrella actual
      if (Math.hypot(this.ball.x - star.x, this.ball.y - star.y) < BALL_RADIUS + 15) { // ¿La tocó?
        this.collectedStars.push(st);                    // Marca estrella recolectada
        global.TiltAudio.star();                         // Reproduce sonido de estrella
        this.spawnParticles(star.x, star.y, '#fbbf24', 18); // Chispas doradas
        if (this.callbacks.onStarCollected) {            // Avisa a la interfaz
          this.callbacks.onStarCollected(this.collectedStars.length, this.level.stars.length);
        }                                                // Fin aviso estrella
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(true); // Guarda al instante
      }                                                  // Fin si tocó estrella
    }                                                    // Fin bucle estrellas

    if (this.level.checkpoint && !this.checkpointReached) { // Si el nivel tiene checkpoint sin tocar
      var cp = this.level.checkpoint;                    // Datos del checkpoint
      if (Math.hypot(this.ball.x - cp.x, this.ball.y - cp.y) < BALL_RADIUS + cp.r) { // ¿Lo tocó?
        this.checkpointReached = true;                   // Marca checkpoint activado
        global.TiltAudio.checkpoint();                   // Sonido de confirmación
        this.spawnParticles(cp.x, cp.y, '#38bdf8', 22);  // Chispas celestes
        if (this.callbacks.onCheckpoint) this.callbacks.onCheckpoint(); // Avisa toast en pantalla
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(true); // Guarda al instante
      }                                                  // Fin si tocó checkpoint
    }                                                    // Fin chequeo checkpoint

    var goal = this.level.goal;                          // Portal verde de meta
    var gDist = Math.hypot(this.ball.x - goal.x, this.ball.y - goal.y); // Distancia a la meta
    if (gDist < goal.r + 8) {                            // Si está muy cerca del portal
      this.ball.vx += (goal.x - this.ball.x) * 8 * dt;   // Atrae suavemente hacia el centro X
      this.ball.vy += (goal.y - this.ball.y) * 8 * dt;   // Atrae suavemente hacia el centro Y
    }                                                    // Fin atracción de meta
    if (gDist < goal.r * 0.72) {                         // Si entró en la meta
      this.won = true;                                   // Activa estado de victoria
      this.winTimer = 0;                                 // Inicia animación de meta
      global.TiltAudio.win();                            // Toca fanfarria de victoria
      this.spawnParticles(goal.x, goal.y, '#4ade80', 30); // Chispas verdes
      if (this.callbacks.onLevelWin) {                   // Envía resultados a app.js
        this.callbacks.onLevelWin({
          levelId: this.level.id,                        // Nivel completado
          elapsedMs: Math.round(this.elapsedMs),         // Tiempo total
          starsCollected: this.collectedStars.length,    // Estrellas juntadas
          totalStars: this.level.stars.length,           // Total de estrellas del nivel
          attempts: this.attempts                        // Cantidad de intentos
        });                                              // Fin objeto victoria
      }                                                  // Fin aviso victoria
      return;                                            // Termina actualización
    }                                                    // Fin chequeo meta

    if (this.callbacks.onHudTick) {                      // Actualiza cronómetro e indicadores
      this.callbacks.onHudTick(this.elapsedMs, this.collectedStars.length, this.level.stars.length);
    }                                                    // Fin aviso HUD
    if (now - this.lastSaveAt > 500) {                   // Cada medio segundo (500 ms)
      this.lastSaveAt = now;                             // Registra hora de guardado
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(false); // Auto-guarda posición
    }                                                    // Fin auto-guardado periódico
  };                                                     // Fin de update

  /* === BLOQUE 6: COLISIONES CON BORDES Y PAREDES === */
  TiltGame.prototype.resolveBounds = function () {       // Impide que la pelota salga del tablero
    var minX = this.BORDER + BALL_RADIUS;                // Límite izquierdo
    var maxX = this.W - this.BORDER - BALL_RADIUS;       // Límite derecho
    var minY = this.BORDER + BALL_RADIUS;                // Límite superior
    var maxY = this.H - this.BORDER - BALL_RADIUS;       // Límite inferior
    var bounce = 0.42;                                   // Factor de rebote (42% de energía)

    if (this.ball.x < minX) {                            // Si tocó borde izquierdo
      this.ball.x = minX;                                // La deja pegada al borde
      if (Math.abs(this.ball.vx) > 65) global.TiltAudio.bounce(Math.abs(this.ball.vx)); // Sonido
      this.ball.vx = Math.abs(this.ball.vx) * bounce;    // Rebota hacia la derecha
    } else if (this.ball.x > maxX) {                     // Si tocó borde derecho
      this.ball.x = maxX;                                // La deja en el borde
      if (Math.abs(this.ball.vx) > 65) global.TiltAudio.bounce(Math.abs(this.ball.vx)); // Sonido
      this.ball.vx = -Math.abs(this.ball.vx) * bounce;   // Rebota hacia la izquierda
    }                                                    // Fin límites horizontales

    if (this.ball.y < minY) {                            // Si tocó borde superior
      this.ball.y = minY;                                // La deja en el borde
      if (Math.abs(this.ball.vy) > 65) global.TiltAudio.bounce(Math.abs(this.ball.vy)); // Sonido
      this.ball.vy = Math.abs(this.ball.vy) * bounce;    // Rebota hacia abajo
    } else if (this.ball.y > maxY) {                     // Si tocó borde inferior
      this.ball.y = maxY;                                // La deja en el borde
      if (Math.abs(this.ball.vy) > 65) global.TiltAudio.bounce(Math.abs(this.ball.vy)); // Sonido
      this.ball.vy = -Math.abs(this.ball.vy) * bounce;   // Rebota hacia arriba
    }                                                    // Fin límites verticales
  };                                                     // Fin de resolveBounds

  TiltGame.prototype.resolveRectCollision = function (rect, bounce) { // Choque círculo vs rectángulo
    var closestX = clamp(this.ball.x, rect.x, rect.x + rect.w); // Punto más cercano en pared X
    var closestY = clamp(this.ball.y, rect.y, rect.y + rect.h); // Punto más cercano en pared Y
    var dx = this.ball.x - closestX;                     // Distancia horizontal a la pared
    var dy = this.ball.y - closestY;                     // Distancia vertical a la pared
    var distSq = dx * dx + dy * dy;                      // Distancia al cuadrado (más rápido)

    if (distSq < BALL_RADIUS * BALL_RADIUS) {            // Si la pelota está tocando la pared
      var dist = Math.sqrt(distSq);                      // Distancia real exacta
      var nx, ny, overlap;                               // Dirección de empuje y penetración
      if (dist > 0.0001) {                               // Caso normal (centro fuera de la pared)
        nx = dx / dist;                                  // Normal X
        ny = dy / dist;                                  // Normal Y
        overlap = BALL_RADIUS - dist;                    // Cuántos píxeles entró en la pared
      } else {                                           // Caso raro (compuerta móvil atrapó el centro)
        var leftPen = Math.abs(this.ball.x - rect.x);            // Salida hacia izquierda
        var rightPen = Math.abs(rect.x + rect.w - this.ball.x);  // Salida hacia derecha
        var topPen = Math.abs(this.ball.y - rect.y);             // Salida hacia arriba
        var botPen = Math.abs(rect.y + rect.h - this.ball.y);    // Salida hacia abajo
        var minPen = Math.min(leftPen, rightPen, topPen, botPen); // Elige salida más corta
        if (minPen === leftPen) { nx = -1; ny = 0; overlap = leftPen + BALL_RADIUS; }
        else if (minPen === rightPen) { nx = 1; ny = 0; overlap = rightPen + BALL_RADIUS; }
        else if (minPen === topPen) { nx = 0; ny = -1; overlap = topPen + BALL_RADIUS; }
        else { nx = 0; ny = 1; overlap = botPen + BALL_RADIUS; }
      }                                                  // Fin cálculo normal

      this.ball.x += nx * overlap;                       // Saca la pelota de la pared en X
      this.ball.y += ny * overlap;                       // Saca la pelota de la pared en Y

      var vn = this.ball.vx * nx + this.ball.vy * ny;    // Velocidad perpendicular contra la pared
      if (vn < 0) {                                      // Si iba entrando hacia la pared
        if (-vn > 70) global.TiltAudio.bounce(-vn);      // Sonido si el golpe fue notable
        this.ball.vx -= (1 + bounce) * vn * nx;          // Aplica rebote en X
        this.ball.vy -= (1 + bounce) * vn * ny;          // Aplica rebote en Y
      }                                                  // Fin rebote
    }                                                    // Fin si hubo colisión
  };                                                     // Fin de resolveRectCollision

  /* === BLOQUE 7: DIBUJO DEL TABLERO Y ELEMENTOS === */
  TiltGame.prototype.getPalette = function () {          // Devuelve colores según modo claro/oscuro
    if (this.theme === 'light') {                        // Paleta para modo claro
      return {
        boardBg: '#f8fafc',                              // Fondo blanco suave
        gridLine: 'rgba(15, 23, 42, 0.06)',              // Líneas de cuadrícula grises tenues
        borderFill: '#cbd5e1',                           // Relleno del marco
        borderStroke: '#94a3b8',                         // Línea interior del marco
        wallTop: '#475569',                              // Parte superior de paredes
        wallBottom: '#334155',                           // Parte inferior de paredes
        wallHighlight: 'rgba(255,255,255,0.28)',         // Borde brillante de paredes
        movingTop: '#0284c7',                            // Color superior compuerta móvil
        movingBottom: '#0369a1',                         // Color inferior compuerta móvil
        shadow: 'rgba(15, 23, 42, 0.22)',                // Sombra suave
        startRing: 'rgba(2, 132, 199, 0.25)',            // Círculo de salida
        text: '#0f172a'                                  // Texto oscuro
      };                                                 // Fin paleta clara
    }                                                    // Fin if light
    return {                                             // Paleta para modo oscuro
      boardBg: '#0f172a',                                // Fondo azul noche
      gridLine: 'rgba(148, 163, 184, 0.07)',             // Cuadrícula tenue
      borderFill: '#1e293b',                             // Marco azul grisáceo
      borderStroke: '#334155',                           // Borde del marco
      wallTop: '#475569',                                // Degradado superior pared
      wallBottom: '#1e293b',                             // Degradado inferior pared
      wallHighlight: 'rgba(226, 232, 240, 0.18)',        // Borde iluminado
      movingTop: '#0ea5e9',                              // Compuerta móvil celeste
      movingBottom: '#0369a1',                           // Compuerta móvil azul
      shadow: 'rgba(2, 6, 23, 0.55)',                    // Sombra profunda
      startRing: 'rgba(56, 189, 248, 0.25)',             // Círculo de salida
      text: '#f8fafc'                                    // Texto claro
    };                                                   // Fin paleta oscura
  };                                                     // Fin de getPalette

  TiltGame.prototype.drawRoundedRect = function (ctx, x, y, w, h, r) { // Dibuja rectángulo con puntas redondas
    var rad = Math.min(r, w / 2, h / 2);                 // Evita radio mayor a la mitad del lado
    ctx.beginPath();                                     // Inicia trazo
    ctx.moveTo(x + rad, y);                              // Empieza arriba izquierda
    ctx.arcTo(x + w, y, x + w, y + h, rad);              // Esquina arriba derecha
    ctx.arcTo(x + w, y + h, x, y + h, rad);              // Esquina abajo derecha
    ctx.arcTo(x, y + h, x, y, rad);                      // Esquina abajo izquierda
    ctx.arcTo(x, y, x + w, y, rad);                      // Esquina arriba izquierda
    ctx.closePath();                                     // Cierra la figura
  };                                                     // Fin de drawRoundedRect

  TiltGame.prototype.drawStarShape = function (ctx, cx, cy, outerR, innerR, rot) { // Dibuja estrella 5 puntas
    ctx.beginPath();                                     // Inicia trazo de estrella
    for (var i = 0; i < 10; i++) {                       // Recorre 10 vértices (5 puntas + 5 valles)
      var r = i % 2 === 0 ? outerR : innerR;             // Alterna radio largo y corto
      var a = rot + (i * Math.PI) / 5;                   // Ángulo de cada vértice
      var sx = cx + Math.cos(a) * r;                     // Coordenada X del vértice
      var sy = cy + Math.sin(a) * r;                     // Coordenada Y del vértice
      if (i === 0) ctx.moveTo(sx, sy);                   // Primer punto
      else ctx.lineTo(sx, sy);                           // Siguientes líneas
    }                                                    // Fin for
    ctx.closePath();                                     // Cierra la estrella
  };                                                     // Fin de drawStarShape

  TiltGame.prototype.render = function () {              // Dibuja un cuadro completo del juego
    var ctx = this.ctx;                                  // Contexto 2D
    var pal = this.getPalette();                         // Obtiene colores del tema actual
    var scaleX = this.canvas.width / this.W;             // Escala horizontal hacia tamaño real
    var scaleY = this.canvas.height / this.H;            // Escala vertical hacia tamaño real

    ctx.save();                                          // Guarda estado limpio del canvas
    ctx.scale(scaleX, scaleY);                           // Aplica escala para trabajar en 800x520

    ctx.fillStyle = pal.boardBg;                         // Elige color de fondo
    ctx.fillRect(0, 0, this.W, this.H);                  // Pinta todo el tablero

    ctx.strokeStyle = pal.gridLine;                      // Color de la cuadrícula
    ctx.lineWidth = 1;                                   // Grosor fino de 1 px
    ctx.beginPath();                                     // Inicia trazo de líneas
    for (var gx = this.BORDER; gx < this.W - this.BORDER; gx += 40) { // Líneas verticales cada 40px
      ctx.moveTo(gx, this.BORDER);                       // Punto superior
      ctx.lineTo(gx, this.H - this.BORDER);              // Punto inferior
    }                                                    // Fin verticales
    for (var gy = this.BORDER; gy < this.H - this.BORDER; gy += 40) { // Líneas horizontales cada 40px
      ctx.moveTo(this.BORDER, gy);                       // Punto izquierdo
      ctx.lineTo(this.W - this.BORDER, gy);              // Punto derecho
    }                                                    // Fin horizontales
    ctx.stroke();                                        // Dibuja toda la cuadrícula

    var lightX = this.W / 2 - this.tiltVector.x * 160;   // Centro X del reflejo según inclinación
    var lightY = this.H / 2 - this.tiltVector.y * 120;   // Centro Y del reflejo según inclinación
    var tiltGlow = ctx.createRadialGradient(lightX, lightY, 20, lightX, lightY, 460); // Degradado de luz
    tiltGlow.addColorStop(0, this.theme === 'light' ? 'rgba(56,189,248,0.12)' : 'rgba(56,189,248,0.09)');
    tiltGlow.addColorStop(1, 'rgba(56,189,248,0)');      // Desvanece a transparente
    ctx.fillStyle = tiltGlow;                            // Aplica brillo
    ctx.fillRect(this.BORDER, this.BORDER, this.W - this.BORDER * 2, this.H - this.BORDER * 2); // Pinta brillo

    ctx.fillStyle = pal.borderFill;                      // Color del marco exterior
    ctx.fillRect(0, 0, this.W, this.BORDER);             // Borde superior
    ctx.fillRect(0, this.H - this.BORDER, this.W, this.BORDER); // Borde inferior
    ctx.fillRect(0, 0, this.BORDER, this.H);             // Borde izquierdo
    ctx.fillRect(this.W - this.BORDER, 0, this.BORDER, this.H); // Borde derecho
    ctx.strokeStyle = pal.borderStroke;                  // Color de línea interior del marco
    ctx.lineWidth = 2;                                   // Grosor 2 px
    ctx.strokeRect(this.BORDER, this.BORDER, this.W - this.BORDER * 2, this.H - this.BORDER * 2); // Dibuja borde

    ctx.beginPath();                                     // Dibuja zona de inicio
    ctx.arc(this.level.start.x, this.level.start.y, 22, 0, Math.PI * 2); // Círculo de salida
    ctx.fillStyle = pal.startRing;                       // Relleno celeste suave
    ctx.fill();                                          // Rellena círculo
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';        // Borde celeste
    ctx.lineWidth = 2;                                   // Grosor 2 px
    ctx.stroke();                                        // Dibuja contorno

    for (var b = 0; b < this.level.boosts.length; b++) { // Dibuja cada carril turbo
      var pad = this.level.boosts[b];                    // Franja actual
      this.drawRoundedRect(ctx, pad.x, pad.y, pad.w, pad.h, 10); // Forma redondeada
      ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';        // Fondo celeste translúcido
      ctx.fill();                                        // Pinta relleno
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';      // Borde celeste
      ctx.lineWidth = 2;                                 // Grosor borde
      ctx.stroke();                                      // Dibuja borde

      var shift = (this.simTime * 55) % 28;              // Desplazamiento animado de flechas
      ctx.save();                                        // Guarda recorte
      ctx.beginPath();                                   // Área interna de recorte
      ctx.rect(pad.x + 4, pad.y + 4, pad.w - 8, pad.h - 8); // Evita que flechas se salgan
      ctx.clip();                                        // Aplica recorte
      ctx.strokeStyle = '#38bdf8';                       // Color celeste de flechas
      ctx.lineWidth = 3;                                 // Grosor flechas
      ctx.lineCap = 'round';                             // Puntas redondeadas
      ctx.lineJoin = 'round';                            // Uniones suaves
      var dir = pad.dx >= 0 ? 1 : -1;                    // Sentido derecha (+1) o izquierda (-1)
      for (var c = -1; c < 6; c++) {                     // Dibuja varias flechas seguidas
        var cx = pad.x + c * 28 + (dir > 0 ? shift : 28 - shift); // X animada
        var cy = pad.y + pad.h / 2;                      // Centro vertical
        ctx.beginPath();                                 // Trazo de flecha ">"
        ctx.moveTo(cx - 7 * dir, cy - 10);               // Punta superior
        ctx.lineTo(cx + 5 * dir, cy);                    // Vértice central
        ctx.lineTo(cx - 7 * dir, cy + 10);               // Punta inferior
        ctx.stroke();                                    // Dibuja flecha
      }                                                  // Fin bucle flechas
      ctx.restore();                                     // Quita recorte
    }                                                    // Fin zonas turbo

    if (this.level.checkpoint) {                         // Dibuja checkpoint si existe en el nivel
      var cp = this.level.checkpoint;                    // Datos del checkpoint
      var cpPulse = 1 + Math.sin(this.simTime * 4) * 0.08; // Latido suave
      ctx.beginPath();                                   // Círculo del checkpoint
      ctx.arc(cp.x, cp.y, cp.r * cpPulse, 0, Math.PI * 2); // Radio pulsante
      ctx.fillStyle = this.checkpointReached ? 'rgba(56, 189, 248, 0.28)' : 'rgba(148, 163, 184, 0.18)'; // Color
      ctx.fill();                                        // Rellena
      ctx.lineWidth = 2.5;                               // Grosor contorno
      ctx.strokeStyle = this.checkpointReached ? '#38bdf8' : '#94a3b8'; // Celeste si fue activado
      ctx.stroke();                                      // Dibuja borde

      ctx.fillStyle = this.checkpointReached ? '#38bdf8' : '#94a3b8'; // Color del símbolo
      ctx.font = 'bold 13px system-ui, sans-serif';      // Fuente del texto
      ctx.textAlign = 'center';                          // Centrado horizontal
      ctx.textBaseline = 'middle';                       // Centrado vertical
      ctx.fillText(this.checkpointReached ? '✓' : 'CP', cp.x, cp.y + 1); // Escribe "CP" o "✓"
    }                                                    // Fin checkpoint

    for (var h = 0; h < this.level.holes.length; h++) {  // Dibuja cada pozo negro
      var hole = this.level.holes[h];                    // Pozo actual
      var hg = ctx.createRadialGradient(hole.x, hole.y, 2, hole.x, hole.y, hole.r + 6); // Halo exterior
      hg.addColorStop(0, '#000000');                     // Centro negro absoluto
      hg.addColorStop(0.7, '#0f172a');                   // Borde oscuro
      hg.addColorStop(0.88, 'rgba(248, 113, 113, 0.55)'); // Anillo rojo de peligro
      hg.addColorStop(1, 'rgba(248, 113, 113, 0)');      // Transparente afuera
      ctx.beginPath();                                   // Halo del pozo
      ctx.arc(hole.x, hole.y, hole.r + 6, 0, Math.PI * 2);
      ctx.fillStyle = hg;                                // Aplica degradado
      ctx.fill();                                        // Dibuja halo

      ctx.beginPath();                                   // Agujero interior
      ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      ctx.fillStyle = '#020617';                         // Interior negro
      ctx.fill();                                        // Pinta agujero
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.7)';      // Borde rojo
      ctx.lineWidth = 2;                                 // Grosor 2 px
      ctx.stroke();                                      // Dibuja contorno
    }                                                    // Fin pozos

    var goal = this.level.goal;                          // Dibuja portal verde de meta
    var goalGlow = ctx.createRadialGradient(goal.x, goal.y, 4, goal.x, goal.y, goal.r + 16); // Resplandor
    goalGlow.addColorStop(0, 'rgba(74, 222, 128, 0.95)'); // Centro verde brillante
    goalGlow.addColorStop(0.55, 'rgba(22, 163, 74, 0.45)'); // Halo medio
    goalGlow.addColorStop(1, 'rgba(22, 163, 74, 0)');    // Transparente afuera
    ctx.beginPath();                                     // Círculo de resplandor
    ctx.arc(goal.x, goal.y, goal.r + 16, 0, Math.PI * 2);
    ctx.fillStyle = goalGlow;                            // Aplica resplandor
    ctx.fill();                                          // Dibuja resplandor

    ctx.save();                                          // Guarda rotación
    ctx.translate(goal.x, goal.y);                       // Mueve origen al centro de la meta
    ctx.rotate(this.simTime * 1.8);                      // Gira el anillo punteado
    ctx.beginPath();                                     // Trazo del anillo
    ctx.arc(0, 0, goal.r - 2, 0, Math.PI * 2);           // Radio del portal
    ctx.strokeStyle = '#86efac';                         // Verde claro
    ctx.lineWidth = 3.5;                                 // Grosor 3.5 px
    ctx.setLineDash([10, 7]);                            // Línea discontinua
    ctx.stroke();                                        // Dibuja anillo giratorio
    ctx.restore();                                       // Restaura rotación

    ctx.beginPath();                                     // Núcleo brillante de la meta
    ctx.arc(goal.x, goal.y, 10, 0, Math.PI * 2);         // Círculo pequeño central
    ctx.fillStyle = '#dcfce7';                           // Verde muy claro
    ctx.fill();                                          // Pinta núcleo

    for (var st = 0; st < this.level.stars.length; st++) { // Dibuja estrellas no agarradas
      if (this.collectedStars.indexOf(st) !== -1) continue; // Salta si ya se juntó
      var star = this.level.stars[st];                   // Datos de estrella
      var bob = Math.sin(this.simTime * 3.5 + st) * 2.5; // Flotación suave arriba/abajo
      ctx.save();                                        // Guarda sombra
      ctx.shadowColor = 'rgba(251, 191, 36, 0.75)';      // Resplandor dorado
      ctx.shadowBlur = 12;                               // Difuminado de brillo
      this.drawStarShape(ctx, star.x, star.y + bob, 13, 6, -Math.PI / 2 + Math.sin(this.simTime * 2 + st) * 0.2);
      ctx.fillStyle = '#fbbf24';                         // Relleno dorado
      ctx.fill();                                        // Pinta estrella
      ctx.strokeStyle = '#fef3c7';                       // Borde amarillo claro
      ctx.lineWidth = 1.5;                               // Grosor fino
      ctx.stroke();                                      // Dibuja borde
      ctx.restore();                                     // Restaura sombra
    }                                                    // Fin estrellas

    for (var w = 0; w < this.level.walls.length; w++) {  // Dibuja cada pared fija
      var wall = this.level.walls[w];                    // Pared actual
      ctx.fillStyle = pal.shadow;                        // Color de sombra
      this.drawRoundedRect(ctx, wall.x + 3, wall.y + 5, wall.w, wall.h, 7); // Sombra corrida
      ctx.fill();                                        // Pinta sombra

      var wg = ctx.createLinearGradient(wall.x, wall.y, wall.x, wall.y + wall.h); // Degradado 3D
      wg.addColorStop(0, pal.wallTop);                   // Arriba más claro
      wg.addColorStop(1, pal.wallBottom);                // Abajo más oscuro
      ctx.fillStyle = wg;                                // Aplica degradado
      this.drawRoundedRect(ctx, wall.x, wall.y, wall.w, wall.h, 7); // Forma de la pared
      ctx.fill();                                        // Pinta pared

      ctx.strokeStyle = pal.wallHighlight;               // Borde sutil de luz
      ctx.lineWidth = 1.5;                               // Grosor 1.5 px
      ctx.stroke();                                      // Dibuja borde
    }                                                    // Fin paredes fijas

    for (var m = 0; m < this.level.movingWalls.length; m++) { // Dibuja compuertas móviles
      var mw = this.getMovingWallRect(this.level.movingWalls[m], this.simTime); // Posición actual
      ctx.fillStyle = pal.shadow;                        // Sombra proyectada
      this.drawRoundedRect(ctx, mw.x + 3, mw.y + 5, mw.w, mw.h, 7);
      ctx.fill();                                        // Pinta sombra

      var mg = ctx.createLinearGradient(mw.x, mw.y, mw.x + mw.w, mw.y + mw.h); // Degradado celeste
      mg.addColorStop(0, pal.movingTop);                 // Celeste claro
      mg.addColorStop(1, pal.movingBottom);              // Azul intenso
      ctx.fillStyle = mg;                                // Aplica degradado
      this.drawRoundedRect(ctx, mw.x, mw.y, mw.w, mw.h, 7);
      ctx.fill();                                        // Pinta compuerta

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';     // Borde celeste brillante
      ctx.lineWidth = 1.8;                               // Grosor borde
      ctx.stroke();                                      // Dibuja borde
    }                                                    // Fin compuertas móviles

    for (var k = 0; k < this.level.bumpers.length; k++) { // Dibuja bumpers elásticos
      var bmp = this.level.bumpers[k];                   // Bumper actual
      var flash = this.bumperFlashes[k] || 0;            // Nivel de destello (0 a 1)
      var rad = bmp.r + flash * 4;                       // Se agranda un poco al golpearlo
      ctx.beginPath();                                   // Halo naranja exterior
      ctx.arc(bmp.x, bmp.y, rad + 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, ' + (0.2 + flash * 0.45) + ')'; // Brilla más al chocar
      ctx.fill();                                        // Pinta halo

      var bg = ctx.createRadialGradient(bmp.x - 5, bmp.y - 5, 3, bmp.x, bmp.y, rad); // Degradado esfera
      bg.addColorStop(0, '#fef3c7');                     // Reflejo blanco/amarillo
      bg.addColorStop(0.5, '#f59e0b');                   // Naranja dorado
      bg.addColorStop(1, '#b45309');                     // Borde oscuro
      ctx.beginPath();                                   // Cuerpo del bumper
      ctx.arc(bmp.x, bmp.y, rad, 0, Math.PI * 2);
      ctx.fillStyle = bg;                                // Aplica degradado
      ctx.fill();                                        // Pinta bumper
      ctx.strokeStyle = '#fde68a';                       // Contorno claro
      ctx.lineWidth = 2;                                 // Grosor 2 px
      ctx.stroke();                                      // Dibuja contorno
    }                                                    // Fin bumpers

    for (var tr = 0; tr < this.trail.length; tr++) {     // Dibuja estela detrás de la pelota
      var tp = this.trail[tr];                           // Punto anterior de la pelota
      var alpha = ((tr + 1) / this.trail.length) * 0.25; // Más transparente cuanto más viejo
      var trRad = BALL_RADIUS * ((tr + 1) / this.trail.length) * 0.65; // Más chico cuanto más viejo
      ctx.beginPath();                                   // Círculo de estela
      ctx.arc(tp.x, tp.y, trRad, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, ' + alpha + ')'; // Celeste semitransparente
      ctx.fill();                                        // Pinta punto de estela
    }                                                    // Fin estela

    var r = BALL_RADIUS * this.ball.scale;               // Radio actual de la pelota
    if (r > 1) {                                         // Solo la dibuja si es visible
      var shX = this.ball.x + 3 + this.tiltVector.x * 5; // Sombra desplazada X por inclinación
      var shY = this.ball.y + 5 + this.tiltVector.y * 5; // Sombra desplazada Y por inclinación
      ctx.beginPath();                                   // Sombra ovalada debajo
      ctx.ellipse(shX, shY, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.shadow;                        // Color sombra
      ctx.fill();                                        // Pinta sombra

      var ballGrad = ctx.createRadialGradient(           // Degradado 3D tipo canica de cristal
        this.ball.x - r * 0.35,                          // Punto de luz arriba izquierda X
        this.ball.y - r * 0.35,                          // Punto de luz arriba izquierda Y
        r * 0.12,                                        // Radio del brillo
        this.ball.x,                                     // Centro X
        this.ball.y,                                     // Centro Y
        r                                                // Radio exterior
      );                                                 // Fin degradado
      ballGrad.addColorStop(0, '#ffffff');               // Reflejo blanco puro
      ballGrad.addColorStop(0.32, '#7dd3fc');            // Celeste brillante
      ballGrad.addColorStop(0.75, '#0284c7');            // Azul medio
      ballGrad.addColorStop(1, '#075985');               // Borde azul profundo

      ctx.beginPath();                                   // Círculo de la pelota
      ctx.arc(this.ball.x, this.ball.y, r, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;                          // Aplica degradado
      ctx.fill();                                        // Pinta pelota

      ctx.beginPath();                                   // Halo fino exterior de la pelota
      ctx.arc(this.ball.x, this.ball.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';     // Borde blanco suave
      ctx.lineWidth = 1.2;                               // Grosor fino
      ctx.stroke();                                      // Dibuja contorno
    }                                                    // Fin dibujo pelota

    for (var p = 0; p < this.particles.length; p++) {    // Dibuja todas las chispas activas
      var pt = this.particles[p];                        // Partícula actual
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1); // Transparencia según vida restante
      ctx.beginPath();                                   // Círculo de partícula
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;                          // Color propio
      ctx.fill();                                        // Pinta partícula
    }                                                    // Fin bucle partículas
    ctx.globalAlpha = 1;                                 // Restaura opacidad al 100%

    ctx.restore();                                       // Restaura estado original del canvas
  };                                                     // Fin de render

  global.TiltGame = TiltGame;                            // Publica TiltGame en window
})(window);                                              // Ejecuta el módulo con window
