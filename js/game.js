/**
 * TiltGame — Motor de física 2D con sub-stepping y renderizado Canvas HiDPI
 * adaptado dinámicamente a Modo Claro y Modo Oscuro.
 */
(function (global) {
  'use strict';

  var BALL_RADIUS = 16;
  var MAX_SPEED = 560;
  var GRAVITY_ACCEL = 940;
  var FRICTION = 0.986; // por paso de 1/60s

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function TiltGame(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks || {};

    this.W = global.TiltLevels.WORLD_WIDTH;
    this.H = global.TiltLevels.WORLD_HEIGHT;
    this.BORDER = global.TiltLevels.BORDER;

    this.level = global.TiltLevels.getById(1);
    this.ball = { x: 85, y: 95, vx: 0, vy: 0, scale: 1 };
    this.collectedStars = [];
    this.checkpointReached = false;
    this.elapsedMs = 0;
    this.attempts = 1;
    this.simTime = 0;

    this.running = false;
    this.paused = true;
    this.falling = false;
    this.fallTarget = null;
    this.fallTimer = 0;
    this.won = false;
    this.winTimer = 0;

    this.particles = [];
    this.bumperFlashes = {};
    this.trail = [];
    this.tiltVector = { x: 0, y: 0 };
    this.theme = 'dark';
    this.sensitivity = 1.0;

    this.rafId = null;
    this.lastFrameAt = 0;
    this.lastSaveAt = 0;

    this.resize();
  }

  TiltGame.prototype.resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var targetW = Math.max(300, Math.round(rect.width * dpr));
    var targetH = Math.max(195, Math.round(rect.height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.render();
  };

  TiltGame.prototype.setTheme = function (theme) {
    this.theme = theme === 'light' ? 'light' : 'dark';
    this.render();
  };

  TiltGame.prototype.setSensitivity = function (val) {
    this.sensitivity = clamp(Number(val) || 1.0, 0.5, 2.0);
  };

  TiltGame.prototype.setTiltVector = function (x, y) {
    this.tiltVector.x = clamp(x, -1, 1);
    this.tiltVector.y = clamp(y, -1, 1);
  };

  TiltGame.prototype.loadLevel = function (levelId, savedSnapshot) {
    this.level = global.TiltLevels.getById(levelId);
    this.particles = [];
    this.bumperFlashes = {};
    this.trail = [];
    this.falling = false;
    this.fallTarget = null;
    this.fallTimer = 0;
    this.won = false;
    this.winTimer = 0;

    if (savedSnapshot && savedSnapshot.currentLevel === this.level.id && savedSnapshot.ball) {
      this.ball = {
        x: clamp(savedSnapshot.ball.x, this.BORDER + BALL_RADIUS, this.W - this.BORDER - BALL_RADIUS),
        y: clamp(savedSnapshot.ball.y, this.BORDER + BALL_RADIUS, this.H - this.BORDER - BALL_RADIUS),
        vx: Number(savedSnapshot.ball.vx) || 0,
        vy: Number(savedSnapshot.ball.vy) || 0,
        scale: 1
      };
      this.elapsedMs = Math.max(0, Number(savedSnapshot.elapsedMs) || 0);
      this.collectedStars = Array.isArray(savedSnapshot.collectedStars)
        ? savedSnapshot.collectedStars.slice()
        : [];
      this.checkpointReached = !!savedSnapshot.checkpointReached;
      this.attempts = Math.max(1, Number(savedSnapshot.attempts) || 1);
      this.simTime = this.elapsedMs / 1000;
    } else {
      this.ball = {
        x: this.level.start.x,
        y: this.level.start.y,
        vx: 0,
        vy: 0,
        scale: 1
      };
      this.elapsedMs = 0;
      this.collectedStars = [];
      this.checkpointReached = false;
      this.attempts = 1;
      this.simTime = 0;
    }

    this.render();
  };

  TiltGame.prototype.restartLevel = function () {
    this.loadLevel(this.level.id, null);
    this.paused = false;
    this.startLoop();
  };

  TiltGame.prototype.getSnapshot = function () {
    return {
      currentLevel: this.level.id,
      ball: {
        x: Math.round(this.ball.x * 10) / 10,
        y: Math.round(this.ball.y * 10) / 10,
        vx: Math.round(this.ball.vx * 10) / 10,
        vy: Math.round(this.ball.vy * 10) / 10
      },
      elapsedMs: Math.round(this.elapsedMs),
      collectedStars: this.collectedStars.slice(),
      checkpointReached: this.checkpointReached,
      attempts: this.attempts
    };
  };

  TiltGame.prototype.start = function () {
    this.paused = false;
    this.startLoop();
  };

  TiltGame.prototype.pause = function () {
    this.paused = true;
    this.render();
  };

  TiltGame.prototype.startLoop = function () {
    if (this.running) return;
    this.running = true;
    this.lastFrameAt = performance.now();
    var self = this;
    var tick = function (now) {
      if (!self.running) return;
      var dt = Math.min(0.05, Math.max(0.001, (now - self.lastFrameAt) / 1000));
      self.lastFrameAt = now;

      if (self.callbacks.onBeforeFrame) {
        self.callbacks.onBeforeFrame(dt);
      }

      if (!self.paused) {
        self.update(dt, now);
      }
      self.render();
      self.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  };

  TiltGame.prototype.stopLoop = function () {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  };

  TiltGame.prototype.getMovingWallRect = function (mw, t) {
    var wave = 0.5 - 0.5 * Math.cos(t * mw.speed + (mw.phase || 0));
    return {
      x: mw.x + mw.moveX * wave,
      y: mw.y + mw.moveY * wave,
      w: mw.w,
      h: mw.h
    };
  };

  TiltGame.prototype.spawnParticles = function (x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 55 + Math.random() * 170;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        r: 2.5 + Math.random() * 3.5,
        color: color
      });
    }
  };

  TiltGame.prototype.update = function (dt, now) {
    this.simTime += dt;

    // Actualizar partículas
    for (var p = this.particles.length - 1; p >= 0; p--) {
      var pt = this.particles[p];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(p, 1);
    }

    // Decaer destellos de bumpers
    for (var key in this.bumperFlashes) {
      if (this.bumperFlashes[key] > 0) {
        this.bumperFlashes[key] = Math.max(0, this.bumperFlashes[key] - dt * 4);
      }
    }

    // Animación de caída en pozo
    if (this.falling) {
      this.fallTimer += dt;
      var ft = clamp(this.fallTimer / 0.42, 0, 1);
      if (this.fallTarget) {
        this.ball.x += (this.fallTarget.x - this.ball.x) * 0.24;
        this.ball.y += (this.fallTarget.y - this.ball.y) * 0.24;
      }
      this.ball.scale = Math.max(0.05, 1 - ft);
      if (this.fallTimer >= 0.45) {
        this.falling = false;
        this.fallTarget = null;
        this.fallTimer = 0;
        this.attempts += 1;
        var spawn = (this.checkpointReached && this.level.checkpoint)
          ? this.level.checkpoint
          : this.level.start;
        this.ball.x = spawn.x;
        this.ball.y = spawn.y;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.ball.scale = 1;
        this.trail = [];
        this.spawnParticles(spawn.x, spawn.y, '#38bdf8', 12);
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(true);
      }
      return;
    }

    // Animación de victoria
    if (this.won) {
      this.winTimer += dt;
      this.ball.x += (this.level.goal.x - this.ball.x) * 0.22;
      this.ball.y += (this.level.goal.y - this.ball.y) * 0.22;
      this.ball.scale = Math.max(0.25, 1 - this.winTimer * 1.4);
      return;
    }

    this.elapsedMs += dt * 1000;

    // Sub-stepping para colisiones limpias sin atravesar paredes
    var steps = 4;
    var subDt = dt / steps;
    var ax = this.tiltVector.x * GRAVITY_ACCEL * this.sensitivity;
    var ay = this.tiltVector.y * GRAVITY_ACCEL * this.sensitivity;

    for (var s = 0; s < steps; s++) {
      var stepTime = this.simTime - dt + subDt * (s + 1);

      // Aceleración por inclinación
      this.ball.vx += ax * subDt;
      this.ball.vy += ay * subDt;

      // Zonas de impulso (boost pads)
      for (var b = 0; b < this.level.boosts.length; b++) {
        var pad = this.level.boosts[b];
        if (
          this.ball.x >= pad.x &&
          this.ball.x <= pad.x + pad.w &&
          this.ball.y >= pad.y &&
          this.ball.y <= pad.y + pad.h
        ) {
          this.ball.vx += pad.dx * 1150 * subDt;
          this.ball.vy += pad.dy * 1150 * subDt;
        }
      }

      // Atracción leve cerca del borde de pozos
      for (var h = 0; h < this.level.holes.length; h++) {
        var hole = this.level.holes[h];
        var hdx = hole.x - this.ball.x;
        var hdy = hole.y - this.ball.y;
        var hdist = Math.hypot(hdx, hdy);
        if (hdist < hole.r + 14 && hdist > 0.5) {
          var pull = (1 - hdist / (hole.r + 14)) * 680;
          this.ball.vx += (hdx / hdist) * pull * subDt;
          this.ball.vy += (hdy / hdist) * pull * subDt;
        }
        if (hdist < hole.r * 0.86) {
          this.falling = true;
          this.fallTarget = hole;
          this.fallTimer = 0;
          this.ball.vx = 0;
          this.ball.vy = 0;
          global.TiltAudio.fall();
          this.spawnParticles(hole.x, hole.y, '#f87171', 16);
          return;
        }
      }

      // Fricción de rodadura y velocidad máxima
      var damping = Math.pow(FRICTION, subDt * 60);
      this.ball.vx *= damping;
      this.ball.vy *= damping;

      var speed = Math.hypot(this.ball.vx, this.ball.vy);
      if (speed > MAX_SPEED) {
        this.ball.vx = (this.ball.vx / speed) * MAX_SPEED;
        this.ball.vy = (this.ball.vy / speed) * MAX_SPEED;
      }

      // Integrar posición
      this.ball.x += this.ball.vx * subDt;
      this.ball.y += this.ball.vy * subDt;

      // Colisión con bordes exteriores
      this.resolveBounds();

      // Colisión con paredes fijas
      for (var w = 0; w < this.level.walls.length; w++) {
        this.resolveRectCollision(this.level.walls[w], 0.42);
      }

      // Colisión con compuertas móviles
      for (var m = 0; m < this.level.movingWalls.length; m++) {
        var mwRect = this.getMovingWallRect(this.level.movingWalls[m], stepTime);
        this.resolveRectCollision(mwRect, 0.48);
      }

      // Colisión con bumpers elásticos
      for (var k = 0; k < this.level.bumpers.length; k++) {
        var bmp = this.level.bumpers[k];
        var bdx = this.ball.x - bmp.x;
        var bdy = this.ball.y - bmp.y;
        var bdist = Math.hypot(bdx, bdy);
        var minDist = BALL_RADIUS + bmp.r;
        if (bdist < minDist && bdist > 0.001) {
          var nx = bdx / bdist;
          var ny = bdy / bdist;
          this.ball.x = bmp.x + nx * minDist;
          this.ball.y = bmp.y + ny * minDist;
          var dot = this.ball.vx * nx + this.ball.vy * ny;
          if (dot < 0) {
            this.ball.vx -= 2 * dot * nx;
            this.ball.vy -= 2 * dot * ny;
          }
          // Impulso extra tipo pinball
          this.ball.vx += nx * 195;
          this.ball.vy += ny * 195;
          this.bumperFlashes[k] = 1;
          this.spawnParticles(bmp.x + nx * bmp.r, bmp.y + ny * bmp.r, '#f59e0b', 10);
          global.TiltAudio.bumper();
        }
      }
    }

    // Estela de movimiento
    if (Math.hypot(this.ball.vx, this.ball.vy) > 35) {
      this.trail.push({ x: this.ball.x, y: this.ball.y });
      if (this.trail.length > 14) this.trail.shift();
    } else if (this.trail.length > 0) {
      this.trail.shift();
    }

    // Recolectar estrellas
    for (var st = 0; st < this.level.stars.length; st++) {
      if (this.collectedStars.indexOf(st) !== -1) continue;
      var star = this.level.stars[st];
      if (Math.hypot(this.ball.x - star.x, this.ball.y - star.y) < BALL_RADIUS + 15) {
        this.collectedStars.push(st);
        global.TiltAudio.star();
        this.spawnParticles(star.x, star.y, '#fbbf24', 18);
        if (this.callbacks.onStarCollected) {
          this.callbacks.onStarCollected(this.collectedStars.length, this.level.stars.length);
        }
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(true);
      }
    }

    // Checkpoint
    if (this.level.checkpoint && !this.checkpointReached) {
      var cp = this.level.checkpoint;
      if (Math.hypot(this.ball.x - cp.x, this.ball.y - cp.y) < BALL_RADIUS + cp.r) {
        this.checkpointReached = true;
        global.TiltAudio.checkpoint();
        this.spawnParticles(cp.x, cp.y, '#38bdf8', 22);
        if (this.callbacks.onCheckpoint) this.callbacks.onCheckpoint();
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(true);
      }
    }

    // Meta (portal verde)
    var goal = this.level.goal;
    var gDist = Math.hypot(this.ball.x - goal.x, this.ball.y - goal.y);
    if (gDist < goal.r + 8) {
      // Atracción suave al centro del portal
      this.ball.vx += (goal.x - this.ball.x) * 8 * dt;
      this.ball.vy += (goal.y - this.ball.y) * 8 * dt;
    }
    if (gDist < goal.r * 0.72) {
      this.won = true;
      this.winTimer = 0;
      global.TiltAudio.win();
      this.spawnParticles(goal.x, goal.y, '#4ade80', 30);
      if (this.callbacks.onLevelWin) {
        this.callbacks.onLevelWin({
          levelId: this.level.id,
          elapsedMs: Math.round(this.elapsedMs),
          starsCollected: this.collectedStars.length,
          totalStars: this.level.stars.length,
          attempts: this.attempts
        });
      }
      return;
    }

    // Notificar HUD y guardado periódico (~500ms)
    if (this.callbacks.onHudTick) {
      this.callbacks.onHudTick(this.elapsedMs, this.collectedStars.length, this.level.stars.length);
    }
    if (now - this.lastSaveAt > 500) {
      this.lastSaveAt = now;
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(false);
    }
  };

  TiltGame.prototype.resolveBounds = function () {
    var minX = this.BORDER + BALL_RADIUS;
    var maxX = this.W - this.BORDER - BALL_RADIUS;
    var minY = this.BORDER + BALL_RADIUS;
    var maxY = this.H - this.BORDER - BALL_RADIUS;
    var bounce = 0.42;

    if (this.ball.x < minX) {
      this.ball.x = minX;
      if (Math.abs(this.ball.vx) > 65) global.TiltAudio.bounce(Math.abs(this.ball.vx));
      this.ball.vx = Math.abs(this.ball.vx) * bounce;
    } else if (this.ball.x > maxX) {
      this.ball.x = maxX;
      if (Math.abs(this.ball.vx) > 65) global.TiltAudio.bounce(Math.abs(this.ball.vx));
      this.ball.vx = -Math.abs(this.ball.vx) * bounce;
    }

    if (this.ball.y < minY) {
      this.ball.y = minY;
      if (Math.abs(this.ball.vy) > 65) global.TiltAudio.bounce(Math.abs(this.ball.vy));
      this.ball.vy = Math.abs(this.ball.vy) * bounce;
    } else if (this.ball.y > maxY) {
      this.ball.y = maxY;
      if (Math.abs(this.ball.vy) > 65) global.TiltAudio.bounce(Math.abs(this.ball.vy));
      this.ball.vy = -Math.abs(this.ball.vy) * bounce;
    }
  };

  TiltGame.prototype.resolveRectCollision = function (rect, bounce) {
    var closestX = clamp(this.ball.x, rect.x, rect.x + rect.w);
    var closestY = clamp(this.ball.y, rect.y, rect.y + rect.h);
    var dx = this.ball.x - closestX;
    var dy = this.ball.y - closestY;
    var distSq = dx * dx + dy * dy;

    if (distSq < BALL_RADIUS * BALL_RADIUS) {
      var dist = Math.sqrt(distSq);
      var nx, ny, overlap;
      if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
        overlap = BALL_RADIUS - dist;
      } else {
        // Centro dentro del rectángulo (caso extremo por compuerta móvil)
        var leftPen = Math.abs(this.ball.x - rect.x);
        var rightPen = Math.abs(rect.x + rect.w - this.ball.x);
        var topPen = Math.abs(this.ball.y - rect.y);
        var botPen = Math.abs(rect.y + rect.h - this.ball.y);
        var minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === leftPen) { nx = -1; ny = 0; overlap = leftPen + BALL_RADIUS; }
        else if (minPen === rightPen) { nx = 1; ny = 0; overlap = rightPen + BALL_RADIUS; }
        else if (minPen === topPen) { nx = 0; ny = -1; overlap = topPen + BALL_RADIUS; }
        else { nx = 0; ny = 1; overlap = botPen + BALL_RADIUS; }
      }

      this.ball.x += nx * overlap;
      this.ball.y += ny * overlap;

      var vn = this.ball.vx * nx + this.ball.vy * ny;
      if (vn < 0) {
        if (-vn > 70) global.TiltAudio.bounce(-vn);
        this.ball.vx -= (1 + bounce) * vn * nx;
        this.ball.vy -= (1 + bounce) * vn * ny;
      }
    }
  };

  TiltGame.prototype.getPalette = function () {
    if (this.theme === 'light') {
      return {
        boardBg: '#f8fafc',
        gridLine: 'rgba(15, 23, 42, 0.06)',
        borderFill: '#cbd5e1',
        borderStroke: '#94a3b8',
        wallTop: '#475569',
        wallBottom: '#334155',
        wallHighlight: 'rgba(255,255,255,0.28)',
        movingTop: '#0284c7',
        movingBottom: '#0369a1',
        shadow: 'rgba(15, 23, 42, 0.22)',
        startRing: 'rgba(2, 132, 199, 0.25)',
        text: '#0f172a'
      };
    }
    return {
      boardBg: '#0f172a',
      gridLine: 'rgba(148, 163, 184, 0.07)',
      borderFill: '#1e293b',
      borderStroke: '#334155',
      wallTop: '#475569',
      wallBottom: '#1e293b',
      wallHighlight: 'rgba(226, 232, 240, 0.18)',
      movingTop: '#0ea5e9',
      movingBottom: '#0369a1',
      shadow: 'rgba(2, 6, 23, 0.55)',
      startRing: 'rgba(56, 189, 248, 0.25)',
      text: '#f8fafc'
    };
  };

  TiltGame.prototype.drawRoundedRect = function (ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  };

  TiltGame.prototype.drawStarShape = function (ctx, cx, cy, outerR, innerR, rot) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var r = i % 2 === 0 ? outerR : innerR;
      var a = rot + (i * Math.PI) / 5;
      var sx = cx + Math.cos(a) * r;
      var sy = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
  };

  TiltGame.prototype.render = function () {
    var ctx = this.ctx;
    var pal = this.getPalette();
    var scaleX = this.canvas.width / this.W;
    var scaleY = this.canvas.height / this.H;

    ctx.save();
    ctx.scale(scaleX, scaleY);

    // Fondo del tablero
    ctx.fillStyle = pal.boardBg;
    ctx.fillRect(0, 0, this.W, this.H);

    // Cuadrícula sutil que da sensación de profundidad
    ctx.strokeStyle = pal.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = this.BORDER; gx < this.W - this.BORDER; gx += 40) {
      ctx.moveTo(gx, this.BORDER);
      ctx.lineTo(gx, this.H - this.BORDER);
    }
    for (var gy = this.BORDER; gy < this.H - this.BORDER; gy += 40) {
      ctx.moveTo(this.BORDER, gy);
      ctx.lineTo(this.W - this.BORDER, gy);
    }
    ctx.stroke();

    // Efecto visual sutil de iluminación según inclinación actual
    var lightX = this.W / 2 - this.tiltVector.x * 160;
    var lightY = this.H / 2 - this.tiltVector.y * 120;
    var tiltGlow = ctx.createRadialGradient(lightX, lightY, 20, lightX, lightY, 460);
    tiltGlow.addColorStop(0, this.theme === 'light' ? 'rgba(56,189,248,0.12)' : 'rgba(56,189,248,0.09)');
    tiltGlow.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = tiltGlow;
    ctx.fillRect(this.BORDER, this.BORDER, this.W - this.BORDER * 2, this.H - this.BORDER * 2);

    // Marco exterior
    ctx.fillStyle = pal.borderFill;
    ctx.fillRect(0, 0, this.W, this.BORDER);
    ctx.fillRect(0, this.H - this.BORDER, this.W, this.BORDER);
    ctx.fillRect(0, 0, this.BORDER, this.H);
    ctx.fillRect(this.W - this.BORDER, 0, this.BORDER, this.H);
    ctx.strokeStyle = pal.borderStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(this.BORDER, this.BORDER, this.W - this.BORDER * 2, this.H - this.BORDER * 2);

    // Punto de inicio
    ctx.beginPath();
    ctx.arc(this.level.start.x, this.level.start.y, 22, 0, Math.PI * 2);
    ctx.fillStyle = pal.startRing;
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Zonas de impulso (boosts)
    for (var b = 0; b < this.level.boosts.length; b++) {
      var pad = this.level.boosts[b];
      this.drawRoundedRect(ctx, pad.x, pad.y, pad.w, pad.h, 10);
      ctx.fillStyle = 'rgba(14, 165, 233, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Chevrons animados
      var shift = (this.simTime * 55) % 28;
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.x + 4, pad.y + 4, pad.w - 8, pad.h - 8);
      ctx.clip();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var dir = pad.dx >= 0 ? 1 : -1;
      for (var c = -1; c < 6; c++) {
        var cx = pad.x + c * 28 + (dir > 0 ? shift : 28 - shift);
        var cy = pad.y + pad.h / 2;
        ctx.beginPath();
        ctx.moveTo(cx - 7 * dir, cy - 10);
        ctx.lineTo(cx + 5 * dir, cy);
        ctx.lineTo(cx - 7 * dir, cy + 10);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Checkpoint
    if (this.level.checkpoint) {
      var cp = this.level.checkpoint;
      var cpPulse = 1 + Math.sin(this.simTime * 4) * 0.08;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, cp.r * cpPulse, 0, Math.PI * 2);
      ctx.fillStyle = this.checkpointReached ? 'rgba(56, 189, 248, 0.28)' : 'rgba(148, 163, 184, 0.18)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = this.checkpointReached ? '#38bdf8' : '#94a3b8';
      ctx.stroke();

      // Bandera / check interior
      ctx.fillStyle = this.checkpointReached ? '#38bdf8' : '#94a3b8';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.checkpointReached ? '✓' : 'CP', cp.x, cp.y + 1);
    }

    // Pozos / Agujeros negros
    for (var h = 0; h < this.level.holes.length; h++) {
      var hole = this.level.holes[h];
      var hg = ctx.createRadialGradient(hole.x, hole.y, 2, hole.x, hole.y, hole.r + 6);
      hg.addColorStop(0, '#000000');
      hg.addColorStop(0.7, '#0f172a');
      hg.addColorStop(0.88, 'rgba(248, 113, 113, 0.55)');
      hg.addColorStop(1, 'rgba(248, 113, 113, 0)');
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, hole.r + 6, 0, Math.PI * 2);
      ctx.fillStyle = hg;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      ctx.fillStyle = '#020617';
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Meta (Portal verde animado)
    var goal = this.level.goal;
    var goalGlow = ctx.createRadialGradient(goal.x, goal.y, 4, goal.x, goal.y, goal.r + 16);
    goalGlow.addColorStop(0, 'rgba(74, 222, 128, 0.95)');
    goalGlow.addColorStop(0.55, 'rgba(22, 163, 74, 0.45)');
    goalGlow.addColorStop(1, 'rgba(22, 163, 74, 0)');
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, goal.r + 16, 0, Math.PI * 2);
    ctx.fillStyle = goalGlow;
    ctx.fill();

    ctx.save();
    ctx.translate(goal.x, goal.y);
    ctx.rotate(this.simTime * 1.8);
    ctx.beginPath();
    ctx.arc(0, 0, goal.r - 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([10, 7]);
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(goal.x, goal.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#dcfce7';
    ctx.fill();

    // Estrellas coleccionables
    for (var st = 0; st < this.level.stars.length; st++) {
      if (this.collectedStars.indexOf(st) !== -1) continue;
      var star = this.level.stars[st];
      var bob = Math.sin(this.simTime * 3.5 + st) * 2.5;
      ctx.save();
      ctx.shadowColor = 'rgba(251, 191, 36, 0.75)';
      ctx.shadowBlur = 12;
      this.drawStarShape(ctx, star.x, star.y + bob, 13, 6, -Math.PI / 2 + Math.sin(this.simTime * 2 + st) * 0.2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Paredes fijas con sombra y bisel
    for (var w = 0; w < this.level.walls.length; w++) {
      var wall = this.level.walls[w];
      ctx.fillStyle = pal.shadow;
      this.drawRoundedRect(ctx, wall.x + 3, wall.y + 5, wall.w, wall.h, 7);
      ctx.fill();

      var wg = ctx.createLinearGradient(wall.x, wall.y, wall.x, wall.y + wall.h);
      wg.addColorStop(0, pal.wallTop);
      wg.addColorStop(1, pal.wallBottom);
      ctx.fillStyle = wg;
      this.drawRoundedRect(ctx, wall.x, wall.y, wall.w, wall.h, 7);
      ctx.fill();

      ctx.strokeStyle = pal.wallHighlight;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Compuertas móviles
    for (var m = 0; m < this.level.movingWalls.length; m++) {
      var mw = this.getMovingWallRect(this.level.movingWalls[m], this.simTime);
      ctx.fillStyle = pal.shadow;
      this.drawRoundedRect(ctx, mw.x + 3, mw.y + 5, mw.w, mw.h, 7);
      ctx.fill();

      var mg = ctx.createLinearGradient(mw.x, mw.y, mw.x + mw.w, mw.y + mw.h);
      mg.addColorStop(0, pal.movingTop);
      mg.addColorStop(1, pal.movingBottom);
      ctx.fillStyle = mg;
      this.drawRoundedRect(ctx, mw.x, mw.y, mw.w, mw.h, 7);
      ctx.fill();

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Bumpers elásticos
    for (var k = 0; k < this.level.bumpers.length; k++) {
      var bmp = this.level.bumpers[k];
      var flash = this.bumperFlashes[k] || 0;
      var rad = bmp.r + flash * 4;
      ctx.beginPath();
      ctx.arc(bmp.x, bmp.y, rad + 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, ' + (0.2 + flash * 0.45) + ')';
      ctx.fill();

      var bg = ctx.createRadialGradient(bmp.x - 5, bmp.y - 5, 3, bmp.x, bmp.y, rad);
      bg.addColorStop(0, '#fef3c7');
      bg.addColorStop(0.5, '#f59e0b');
      bg.addColorStop(1, '#b45309');
      ctx.beginPath();
      ctx.arc(bmp.x, bmp.y, rad, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Estela de la pelota
    for (var tr = 0; tr < this.trail.length; tr++) {
      var tp = this.trail[tr];
      var alpha = ((tr + 1) / this.trail.length) * 0.25;
      var trRad = BALL_RADIUS * ((tr + 1) / this.trail.length) * 0.65;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, trRad, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, ' + alpha + ')';
      ctx.fill();
    }

    // Pelota (con sombra dinámica según inclinación y brillo metálico)
    var r = BALL_RADIUS * this.ball.scale;
    if (r > 1) {
      var shX = this.ball.x + 3 + this.tiltVector.x * 5;
      var shY = this.ball.y + 5 + this.tiltVector.y * 5;
      ctx.beginPath();
      ctx.ellipse(shX, shY, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.shadow;
      ctx.fill();

      var ballGrad = ctx.createRadialGradient(
        this.ball.x - r * 0.35,
        this.ball.y - r * 0.35,
        r * 0.12,
        this.ball.x,
        this.ball.y,
        r
      );
      ballGrad.addColorStop(0, '#ffffff');
      ballGrad.addColorStop(0.32, '#7dd3fc');
      ballGrad.addColorStop(0.75, '#0284c7');
      ballGrad.addColorStop(1, '#075985');

      ctx.beginPath();
      ctx.arc(this.ball.x, this.ball.y, r, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(this.ball.x, this.ball.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Partículas
    for (var p = 0; p < this.particles.length; p++) {
      var pt = this.particles[p];
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  };

  global.TiltGame = TiltGame;
})(window);
