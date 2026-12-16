/* === BLOQUE 1: INICIO DEL MÓDULO DE NIVELES === */
(function (global) {                                     // Función privada del catálogo de niveles
  'use strict';                                          // Activa modo estricto

  /* === BLOQUE 2: MEDIDAS FIJAS DEL TABLERO === */
  var WORLD_WIDTH = 800;                                 // Ancho lógico del tablero en píxeles
  var WORLD_HEIGHT = 520;                                // Alto lógico del tablero en píxeles
  var BORDER = 18;                                       // Grosor del borde exterior del tablero

  /* === BLOQUE 3: LISTA DE LOS 6 NIVELES === */
  var LEVELS = [                                         // Arreglo con todos los niveles del juego
    /* --- Nivel 1: Recorrido simple en S --- */
    {                                                    // Inicio del nivel 1
      id: 1,                                             // Número identificador del nivel
      name: 'Primeros Pasos',                            // Título visible en la cabecera
      description: 'Aprendé a inclinar el tablero y llevar la pelota hasta el portal verde.', // Ayuda
      parTime: 18,                                       // Tiempo objetivo en segundos
      start: { x: 85, y: 95 },                           // Punto donde nace la pelota
      goal: { x: 715, y: 430, r: 26 },                   // Posición y radio del portal verde
      walls: [                                           // Paredes sólidas fijas (x, y, ancho, alto)
        { x: 18, y: 185, w: 560, h: 24 },                // Primera barra horizontal (abre a la derecha)
        { x: 222, y: 325, w: 560, h: 24 }                // Segunda barra horizontal (abre a la izquierda)
      ],                                                 // Fin de paredes
      holes: [],                                         // Sin pozos en el primer nivel
      bumpers: [],                                       // Sin bumpers en el primer nivel
      boosts: [],                                        // Sin zonas turbo en el primer nivel
      movingWalls: [],                                   // Sin compuertas móviles
      checkpoint: null,                                  // Sin punto de control intermedio
      stars: [                                           // Ubicación de las 3 estrellas doradas
        { x: 675, y: 102 },                              // Estrella 1 (arriba derecha)
        { x: 120, y: 265 },                              // Estrella 2 (medio izquierda)
        { x: 480, y: 432 }                               // Estrella 3 (abajo centro)
      ]                                                  // Fin de estrellas
    },                                                   // Fin del nivel 1

    /* --- Nivel 2: Introduce agujeros negros --- */
    {                                                    // Inicio del nivel 2
      id: 2,                                             // Número del nivel
      name: 'Pozos Gravitacionales',                     // Título del nivel
      description: 'Evitá los agujeros negros: si te acercás demasiado al borde, te atraerán.', // Ayuda
      parTime: 22,                                       // Tiempo objetivo
      start: { x: 80, y: 435 },                          // Inicio abajo izquierda
      goal: { x: 720, y: 88, r: 26 },                    // Meta arriba derecha
      walls: [                                           // Dos paredes que forman camino en S
        { x: 18, y: 340, w: 500, h: 22 },                // Pared inferior
        { x: 280, y: 175, w: 502, h: 22 }                // Pared superior
      ],                                                 // Fin de paredes
      holes: [                                           // 4 pozos con posición y radio
        { x: 330, y: 462, r: 20 },                       // Pozo 1 en pasillo inferior
        { x: 500, y: 232, r: 20 },                       // Pozo 2 en pasillo medio derecho
        { x: 290, y: 305, r: 20 },                       // Pozo 3 en pasillo medio izquierdo
        { x: 480, y: 128, r: 20 }                        // Pozo 4 en pasillo superior
      ],                                                 // Fin de pozos
      bumpers: [],                                       // Sin bumpers
      boosts: [],                                        // Sin zonas turbo
      movingWalls: [],                                   // Sin compuertas móviles
      checkpoint: null,                                  // Sin checkpoint
      stars: [                                           // 3 estrellas ubicadas cerca del riesgo
        { x: 330, y: 396 },                              // Estrella 1 sobre pozo 1
        { x: 655, y: 266 },                              // Estrella 2 en curva derecha
        { x: 480, y: 60 }                                // Estrella 3 sobre pozo 4
      ]                                                  // Fin de estrellas
    },                                                   // Fin del nivel 2

    /* --- Nivel 3: Introduce bumpers y carriles turbo --- */
    {                                                    // Inicio del nivel 3
      id: 3,                                             // Número del nivel
      name: 'Rebotes y Turbo',                           // Título del nivel
      description: 'Aprovechá las zonas de impulso y controlá los rebotes en los bumpers.', // Ayuda
      parTime: 24,                                       // Tiempo objetivo
      start: { x: 80, y: 260 },                          // Inicio centrado a la izquierda
      goal: { x: 720, y: 260, r: 26 },                   // Meta centrada a la derecha
      walls: [                                           // Paredes que crean una cámara central
        { x: 180, y: 18, w: 22, h: 175 },                // Pared izquierda superior
        { x: 180, y: 327, w: 22, h: 175 },               // Pared izquierda inferior
        { x: 598, y: 18, w: 22, h: 175 },                // Pared derecha superior
        { x: 598, y: 327, w: 22, h: 175 },               // Pared derecha inferior
        { x: 355, y: 175, w: 90, h: 170 }                // Bloque central divisorio
      ],                                                 // Fin de paredes
      holes: [                                           // 2 pozos en las esquinas
        { x: 255, y: 448, r: 20 },                       // Pozo inferior izquierdo
        { x: 552, y: 68, r: 20 }                         // Pozo superior derecho
      ],                                                 // Fin de pozos
      bumpers: [                                         // 3 cilindros rebotadores elásticos
        { x: 285, y: 260, r: 22 },                       // Bumper izquierdo
        { x: 515, y: 260, r: 22 },                       // Bumper derecho
        { x: 498, y: 112, r: 19 }                        // Bumper superior derecho
      ],                                                 // Fin de bumpers
      boosts: [                                          // 2 franjas de impulso (dx indica dirección)
        { x: 255, y: 66, w: 122, h: 52, dx: 1, dy: 0 },  // Turbo superior hacia la derecha
        { x: 425, y: 400, w: 122, h: 52, dx: -1, dy: 0 } // Turbo inferior hacia la izquierda
      ],                                                 // Fin de boosts
      movingWalls: [],                                   // Sin compuertas móviles
      checkpoint: null,                                  // Sin checkpoint
      stars: [                                           // 3 estrellas del nivel
        { x: 400, y: 92 },                               // Estrella 1 en carril superior
        { x: 400, y: 426 },                              // Estrella 2 en carril inferior
        { x: 700, y: 110 }                               // Estrella 3 en zona final superior
      ]                                                  // Fin de estrellas
    },                                                   // Fin del nivel 3

    /* --- Nivel 4: Introduce compuertas móviles --- */
    {                                                    // Inicio del nivel 4
      id: 4,                                             // Número del nivel
      name: 'Puertas en Movimiento',                     // Título del nivel
      description: 'Calculá el momento justo para cruzar entre las compuertas deslizantes.', // Ayuda
      parTime: 28,                                       // Tiempo objetivo
      start: { x: 78, y: 86 },                           // Inicio arriba izquierda
      goal: { x: 722, y: 432, r: 26 },                   // Meta abajo derecha
      walls: [                                           // Dos muros verticales dividiendo en 3 columnas
        { x: 240, y: 18, w: 22, h: 310 },                // Primer muro vertical
        { x: 520, y: 192, w: 22, h: 310 }                // Segundo muro vertical
      ],                                                 // Fin de paredes
      holes: [                                           // 2 pozos en columnas laterales
        { x: 132, y: 312, r: 20 },                       // Pozo en primera columna
        { x: 668, y: 222, r: 20 }                        // Pozo en tercera columna
      ],                                                 // Fin de pozos
      bumpers: [                                         // 1 bumper en zona media inferior
        { x: 390, y: 420, r: 20 }                        // Bumper central
      ],                                                 // Fin de bumpers
      boosts: [],                                        // Sin zonas turbo
      movingWalls: [                                     // 3 compuertas que oscilan con ritmo
        { x: 240, y: 332, w: 22, h: 80, moveX: 0, moveY: 84, speed: 1.5, phase: 0 },   // Sube y baja
        { x: 286, y: 248, w: 112, h: 22, moveX: 108, moveY: 0, speed: 1.8, phase: 1.2 }, // Izq y der
        { x: 520, y: 24, w: 22, h: 80, moveX: 0, moveY: 84, speed: 1.6, phase: 2.5 }   // Sube y baja
      ],                                                 // Fin de compuertas
      checkpoint: null,                                  // Sin checkpoint
      stars: [                                           // 3 estrellas del nivel
        { x: 128, y: 440 },                              // Estrella 1 abajo izquierda
        { x: 392, y: 118 },                              // Estrella 2 arriba centro
        { x: 662, y: 84 }                                // Estrella 3 arriba derecha
      ]                                                  // Fin de estrellas
    },                                                   // Fin del nivel 4

    /* --- Nivel 5: Laberinto largo con punto de control --- */
    {                                                    // Inicio del nivel 5
      id: 5,                                             // Número del nivel
      name: 'El Laberinto del Reloj',                    // Título del nivel
      description: 'Alcanzá el punto de control azul para guardar tu reaparición en medio del recorrido.',
      parTime: 35,                                       // Tiempo objetivo
      start: { x: 75, y: 444 },                          // Inicio abajo izquierda
      goal: { x: 712, y: 440, r: 26 },                   // Meta abajo derecha
      walls: [                                           // 6 paredes que arman el laberinto
        { x: 18, y: 365, w: 260, h: 22 },                // Pasillo de salida
        { x: 256, y: 150, w: 22, h: 237 },               // Muro vertical izquierdo
        { x: 145, y: 150, w: 133, h: 22 },               // Techo de cavidad izquierda
        { x: 495, y: 18, w: 22, h: 270 },                // Divisor central derecho
        { x: 375, y: 266, w: 142, h: 22 },               // Saliente horizontal central
        { x: 615, y: 155, w: 22, h: 347 }                // Muro antes del pasillo final
      ],                                                 // Fin de paredes
      holes: [                                           // 2 pozos estratégicos
        { x: 170, y: 272, r: 20 },                       // Pozo en cámara izquierda
        { x: 566, y: 448, r: 19 }                        // Pozo en giro inferior derecho
      ],                                                 // Fin de pozos
      bumpers: [                                         // 2 bumpers
        { x: 392, y: 424, r: 20 },                       // Bumper inferior central
        { x: 710, y: 176, r: 18 }                        // Bumper en descenso final
      ],                                                 // Fin de bumpers
      boosts: [],                                        // Sin zonas turbo
      movingWalls: [                                     // 1 compuerta en el pasillo final
        { x: 637, y: 268, w: 72, h: 20, moveX: 72, moveY: 0, speed: 1.7, phase: 0 } // Desliza horizontal
      ],                                                 // Fin de compuertas
      checkpoint: { x: 390, y: 85, r: 22 },              // Punto de control azul arriba al centro
      stars: [                                           // 3 estrellas del nivel
        { x: 86, y: 80 },                                // Estrella 1 esquina superior izquierda
        { x: 332, y: 336 },                              // Estrella 2 zona central
        { x: 710, y: 84 }                                // Estrella 3 esquina superior derecha
      ]                                                  // Fin de estrellas
    },                                                   // Fin del nivel 5

    /* --- Nivel 6: Desafío final completo --- */
    {                                                    // Inicio del nivel 6
      id: 6,                                             // Número del nivel
      name: 'Desafío Final',                             // Título del nivel
      description: 'Combiná precisión, ritmo y velocidad a través de todos los obstáculos.', // Ayuda
      parTime: 42,                                       // Tiempo objetivo
      start: { x: 75, y: 84 },                           // Inicio arriba izquierda
      goal: { x: 682, y: 452, r: 26 },                   // Meta abajo derecha
      walls: [                                           // 4 paredes con zig-zag central
        { x: 220, y: 18, w: 22, h: 350 },                // Columna izquierda
        { x: 558, y: 152, w: 22, h: 350 },               // Columna derecha
        { x: 242, y: 295, w: 195, h: 22 },               // Zig-zag inferior central
        { x: 363, y: 145, w: 195, h: 22 }                // Zig-zag superior central
      ],                                                 // Fin de paredes
      holes: [                                           // 3 pozos
        { x: 148, y: 200, r: 20 },                       // Pozo en descenso izquierdo
        { x: 632, y: 310, r: 19 },                       // Primer pozo del tramo final
        { x: 732, y: 375, r: 19 }                        // Segundo pozo escalonado
      ],                                                 // Fin de pozos
      bumpers: [                                         // 2 bumpers
        { x: 84, y: 318, r: 20 },                        // Bumper en curva inferior izquierda
        { x: 495, y: 398, r: 18 }                        // Bumper junto al checkpoint
      ],                                                 // Fin de bumpers
      boosts: [                                          // 1 franja turbo hacia el checkpoint
        { x: 260, y: 412, w: 96, h: 46, dx: 1, dy: 0 }   // Impulsa hacia la derecha
      ],                                                 // Fin de boosts
      movingWalls: [                                     // 2 compuertas rápidas
        { x: 350, y: 212, w: 94, h: 20, moveX: 96, moveY: 0, speed: 1.9, phase: 0 },     // Central
        { x: 580, y: 215, w: 96, h: 20, moveX: 104, moveY: 0, speed: 2.1, phase: 1.4 }   // Derecha
      ],                                                 // Fin de compuertas
      checkpoint: { x: 405, y: 435, r: 22 },             // Punto de control abajo al centro
      stars: [                                           // 3 estrellas del nivel final
        { x: 74, y: 212 },                               // Estrella 1 junto al primer pozo
        { x: 304, y: 82 },                               // Estrella 2 arriba del zig-zag
        { x: 726, y: 285 }                               // Estrella 3 en tramo final
      ]                                                  // Fin de estrellas
    }                                                    // Fin del nivel 6
  ];                                                     // Fin del arreglo LEVELS

  /* === BLOQUE 4: EXPOSICIÓN GLOBAL DEL MÓDULO === */
  global.TiltLevels = {                                  // Publica datos y buscador en window
    WORLD_WIDTH: WORLD_WIDTH,                            // Exporta ancho lógico
    WORLD_HEIGHT: WORLD_HEIGHT,                          // Exporta alto lógico
    BORDER: BORDER,                                      // Exporta grosor de borde
    LIST: LEVELS,                                        // Exporta lista de niveles
    getById: function (id) {                             // Busca un nivel por su número
      for (var i = 0; i < LEVELS.length; i++) {          // Recorre todos los niveles
        if (LEVELS[i].id === id) return LEVELS[i];       // Si coincide el id, lo devuelve
      }                                                  // Fin del recorrido
      return LEVELS[0];                                  // Si no existe, devuelve el nivel 1
    }                                                    // Fin de getById
  };                                                     // Fin de TiltLevels
})(window);                                              // Ejecuta el módulo con window
