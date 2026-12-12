/**
 * Levels — 6 niveles diseñados a mano sobre un mundo lógico de 800 x 520.
 * Bordes exteriores: grosor 18px (área jugable: x 18..782, y 18..502).
 */
(function (global) {
  'use strict';

  var WORLD_WIDTH = 800;
  var WORLD_HEIGHT = 520;
  var BORDER = 18;

  var LEVELS = [
    {
      id: 1,
      name: 'Primeros Pasos',
      description: 'Aprendé a inclinar el tablero y llevar la pelota hasta el portal verde.',
      parTime: 18,
      start: { x: 85, y: 95 },
      goal: { x: 715, y: 430, r: 26 },
      walls: [
        { x: 18, y: 185, w: 560, h: 24 },
        { x: 222, y: 325, w: 560, h: 24 }
      ],
      holes: [],
      bumpers: [],
      boosts: [],
      movingWalls: [],
      checkpoint: null,
      stars: [
        { x: 675, y: 102 },
        { x: 120, y: 265 },
        { x: 480, y: 432 }
      ]
    },
    {
      id: 2,
      name: 'Pozos Gravitacionales',
      description: 'Evitá los agujeros negros: si te acercás demasiado al borde, te atraerán.',
      parTime: 22,
      start: { x: 80, y: 435 },
      goal: { x: 720, y: 88, r: 26 },
      walls: [
        { x: 18, y: 340, w: 500, h: 22 },
        { x: 280, y: 175, w: 502, h: 22 }
      ],
      holes: [
        { x: 330, y: 462, r: 20 },
        { x: 500, y: 232, r: 20 },
        { x: 290, y: 305, r: 20 },
        { x: 480, y: 128, r: 20 }
      ],
      bumpers: [],
      boosts: [],
      movingWalls: [],
      checkpoint: null,
      stars: [
        { x: 330, y: 396 },
        { x: 655, y: 266 },
        { x: 480, y: 60 }
      ]
    },
    {
      id: 3,
      name: 'Rebotes y Turbo',
      description: 'Aprovechá las zonas de impulso y controlá los rebotes en los bumpers.',
      parTime: 24,
      start: { x: 80, y: 260 },
      goal: { x: 720, y: 260, r: 26 },
      walls: [
        { x: 180, y: 18, w: 22, h: 175 },
        { x: 180, y: 327, w: 22, h: 175 },
        { x: 598, y: 18, w: 22, h: 175 },
        { x: 598, y: 327, w: 22, h: 175 },
        { x: 355, y: 175, w: 90, h: 170 }
      ],
      holes: [
        { x: 255, y: 448, r: 20 },
        { x: 552, y: 68, r: 20 }
      ],
      bumpers: [
        { x: 285, y: 260, r: 22 },
        { x: 515, y: 260, r: 22 },
        { x: 498, y: 112, r: 19 }
      ],
      boosts: [
        { x: 255, y: 66, w: 122, h: 52, dx: 1, dy: 0 },
        { x: 425, y: 400, w: 122, h: 52, dx: -1, dy: 0 }
      ],
      movingWalls: [],
      checkpoint: null,
      stars: [
        { x: 400, y: 92 },
        { x: 400, y: 426 },
        { x: 700, y: 110 }
      ]
    },
    {
      id: 4,
      name: 'Puertas en Movimiento',
      description: 'Calculá el momento justo para cruzar entre las compuertas deslizantes.',
      parTime: 28,
      start: { x: 78, y: 86 },
      goal: { x: 722, y: 432, r: 26 },
      walls: [
        { x: 240, y: 18, w: 22, h: 310 },
        { x: 520, y: 192, w: 22, h: 310 }
      ],
      holes: [
        { x: 132, y: 312, r: 20 },
        { x: 668, y: 222, r: 20 }
      ],
      bumpers: [
        { x: 390, y: 420, r: 20 }
      ],
      boosts: [],
      movingWalls: [
        { x: 240, y: 332, w: 22, h: 80, moveX: 0, moveY: 84, speed: 1.5, phase: 0 },
        { x: 286, y: 248, w: 112, h: 22, moveX: 108, moveY: 0, speed: 1.8, phase: 1.2 },
        { x: 520, y: 24, w: 22, h: 80, moveX: 0, moveY: 84, speed: 1.6, phase: 2.5 }
      ],
      checkpoint: null,
      stars: [
        { x: 128, y: 440 },
        { x: 392, y: 118 },
        { x: 662, y: 84 }
      ]
    },
    {
      id: 5,
      name: 'El Laberinto del Reloj',
      description: 'Alcanzá el punto de control azul para guardar tu reaparición en medio del recorrido.',
      parTime: 35,
      start: { x: 75, y: 444 },
      goal: { x: 712, y: 440, r: 26 },
      walls: [
        { x: 18, y: 365, w: 260, h: 22 },
        { x: 256, y: 150, w: 22, h: 237 },
        { x: 145, y: 150, w: 133, h: 22 },
        { x: 495, y: 18, w: 22, h: 270 },
        { x: 375, y: 266, w: 142, h: 22 },
        { x: 615, y: 155, w: 22, h: 347 }
      ],
      holes: [
        { x: 170, y: 272, r: 20 },
        { x: 566, y: 448, r: 19 }
      ],
      bumpers: [
        { x: 392, y: 424, r: 20 },
        { x: 710, y: 176, r: 18 }
      ],
      boosts: [],
      movingWalls: [
        { x: 637, y: 268, w: 72, h: 20, moveX: 72, moveY: 0, speed: 1.7, phase: 0 }
      ],
      checkpoint: { x: 390, y: 85, r: 22 },
      stars: [
        { x: 86, y: 80 },
        { x: 332, y: 336 },
        { x: 710, y: 84 }
      ]
    },
    {
      id: 6,
      name: 'Desafío Final',
      description: 'Combiná precisión, ritmo y velocidad a través de todos los obstáculos.',
      parTime: 42,
      start: { x: 75, y: 84 },
      goal: { x: 682, y: 452, r: 26 },
      walls: [
        { x: 220, y: 18, w: 22, h: 350 },
        { x: 558, y: 152, w: 22, h: 350 },
        { x: 242, y: 295, w: 195, h: 22 },
        { x: 363, y: 145, w: 195, h: 22 }
      ],
      holes: [
        { x: 148, y: 200, r: 20 },
        { x: 632, y: 310, r: 19 },
        { x: 732, y: 375, r: 19 }
      ],
      bumpers: [
        { x: 84, y: 318, r: 20 },
        { x: 495, y: 398, r: 18 }
      ],
      boosts: [
        { x: 260, y: 412, w: 96, h: 46, dx: 1, dy: 0 }
      ],
      movingWalls: [
        { x: 350, y: 212, w: 94, h: 20, moveX: 96, moveY: 0, speed: 1.9, phase: 0 },
        { x: 580, y: 215, w: 96, h: 20, moveX: 104, moveY: 0, speed: 2.1, phase: 1.4 }
      ],
      checkpoint: { x: 405, y: 435, r: 22 },
      stars: [
        { x: 74, y: 212 },
        { x: 304, y: 82 },
        { x: 726, y: 285 }
      ]
    }
  ];

  global.TiltLevels = {
    WORLD_WIDTH: WORLD_WIDTH,
    WORLD_HEIGHT: WORLD_HEIGHT,
    BORDER: BORDER,
    LIST: LEVELS,
    getById: function (id) {
      for (var i = 0; i < LEVELS.length; i++) {
        if (LEVELS[i].id === id) return LEVELS[i];
      }
      return LEVELS[0];
    }
  };
})(window);
