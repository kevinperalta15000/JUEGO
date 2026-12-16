/* === BLOQUE 1: INICIO DEL MÓDULO DE GUARDADO === */
(function (global) {                                     // Función privada para no mezclar variables
  'use strict';                                          // Activa modo estricto para evitar errores

  /* === BLOQUE 2: CLAVE Y TEMA POR DEFECTO === */
  var STORAGE_KEY = 'tiltball_pwa_state_v1';             // Nombre con el que se guarda en localStorage

  function getDefaultTheme() {                           // Detecta tema inicial del dispositivo
    if (global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches) { // ¿Usa claro?
      return 'light';                                    // Devuelve modo claro
    }                                                    // Fin del condicional
    return 'dark';                                       // Si no, usa modo oscuro por defecto
  }                                                      // Fin de getDefaultTheme

  /* === BLOQUE 3: PLANTILLA INICIAL DE DATOS === */
  function createDefaultState() {                        // Crea datos limpios para partida nueva
    var firstLevel = global.TiltLevels                   // Revisa si ya cargaron los niveles
      ? global.TiltLevels.getById(1)                     // Obtiene el inicio del nivel 1
      : { start: { x: 85, y: 95 } };                     // Posición de respaldo si aún no cargó
    return {                                             // Devuelve el objeto completo de estado
      version: 1,                                        // Número de versión del formato guardado
      theme: getDefaultTheme(),                          // Tema guardado ('dark' o 'light')
      settings: {                                        // Preferencias del usuario
        tiltEnabled: false,                              // false = joystick visible | true = inclinación
        sensitivity: 1.0,                                // Sensibilidad de movimiento (0.5 a 2.0)
        showTouchControls: 'auto',                       // Visibilidad del control táctil
        touchControlStyle: 'joystick',                   // Estilo táctil ('joystick' o 'dpad')
        mouseFollow: false,                              // Modo Imán con Mouse desactivado al inicio
        soundEnabled: true,                              // Efectos de sonido activados
        hapticsEnabled: true,                            // Vibración del celular activada
        calibration: { beta: 0, gamma: 0 }               // Ángulo cero de calibración del celular
      },                                                 // Fin de settings
      progress: {                                        // Avance acumulado en el juego
        unlockedLevel: 1,                                // Nivel más alto desbloqueado
        levels: {}                                       // Récords de tiempo y estrellas por nivel
      },                                                 // Fin de progress
      session: {                                         // Foto exacta de la partida actual
        currentLevel: 1,                                 // Nivel que está jugando
        hasStarted: false,                               // Si ya apretó "Jugar" alguna vez
        activeView: 'start',                             // Vista o modal abierto actualmente
        ball: { x: firstLevel.start.x, y: firstLevel.start.y, vx: 0, vy: 0 }, // Posición y velocidad
        elapsedMs: 0,                                    // Tiempo transcurrido en milisegundos
        collectedStars: [],                              // Lista de estrellas ya agarradas
        checkpointReached: false,                        // Si ya pasó por el punto de control
        attempts: 1,                                     // Número de intentos en el nivel
        lastWinInfo: null,                               // Datos de victoria si ganó recién
        lastSavedAt: Date.now()                          // Hora exacta del último guardado
      }                                                  // Fin de session
    };                                                   // Fin del objeto devuelto
  }                                                      // Fin de createDefaultState

  /* === BLOQUE 4: MEZCLAR DATOS GUARDADOS CON NUEVOS === */
  function deepMerge(target, source) {                   // Une lo guardado con la plantilla base
    if (!source || typeof source !== 'object') return target; // Si no hay datos, devuelve la base
    var out = Array.isArray(target) ? target.slice() : Object.assign({}, target); // Copia la base
    Object.keys(source).forEach(function (k) {           // Recorre cada propiedad guardada
      var val = source[k];                               // Toma el valor guardado
      if (val && typeof val === 'object' && !Array.isArray(val) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], val);                 // Si ambos son objetos, mezcla por dentro
      } else if (val !== undefined) {                    // Si el valor existe
        out[k] = val;                                    // Reemplaza la propiedad con el guardado
      }                                                  // Fin de comparación
    });                                                  // Fin del bucle de propiedades
    return out;                                          // Devuelve el objeto combinado
  }                                                      // Fin de deepMerge

  /* === BLOQUE 5: FUNCIONES CARGAR, GUARDAR Y REINICIAR === */
  var TiltStorage = {                                    // Objeto público del módulo
    KEY: STORAGE_KEY,                                    // Expone la clave de almacenamiento

    load: function () {                                  // Carga el estado guardado al abrir la app
      var defaults = createDefaultState();               // Crea plantilla segura de respaldo
      try {                                              // Intenta leer localStorage sin romper
        var raw = localStorage.getItem(STORAGE_KEY);     // Lee el texto JSON guardado
        if (!raw) return defaults;                       // Si está vacío, devuelve plantilla nueva
        var parsed = JSON.parse(raw);                    // Convierte texto JSON a objeto JS
        var merged = deepMerge(defaults, parsed);        // Combina con campos nuevos si los hay
        if (merged.theme !== 'light' && merged.theme !== 'dark') { // Valida que el tema sea válido
          merged.theme = defaults.theme;                 // Si es inválido, usa el tema base
        }                                                // Fin de validación de tema
        return merged;                                   // Devuelve todo listo para restaurar
      } catch (e) {                                      // Si el JSON estaba dañado o bloqueado
        return defaults;                                 // Devuelve plantilla limpia sin fallar
      }                                                  // Fin del try/catch
    },                                                   // Fin de load

    save: function (state) {                             // Guarda todo el estado en localStorage
      try {                                              // Protege contra errores de espacio
        if (state && state.session) {                    // Si existe la sesión
          state.session.lastSavedAt = Date.now();        // Actualiza la fecha/hora de guardado
        }                                                // Fin del if
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); // Convierte a JSON y guarda
        return true;                                     // Indica que se guardó bien
      } catch (e) {                                      // Si falló el guardado
        return false;                                    // Indica que no se pudo guardar
      }                                                  // Fin del try/catch
    },                                                   // Fin de save

    reset: function () {                                 // Borra todo el progreso guardado
      try {                                              // Intenta eliminar la clave
        localStorage.removeItem(STORAGE_KEY);            // Borra los datos de localStorage
      } catch (e) {}                                     // Ignora si no se pudo borrar
      return createDefaultState();                       // Devuelve una app limpia desde cero
    }                                                    // Fin de reset
  };                                                     // Fin de TiltStorage

  global.TiltStorage = TiltStorage;                      // Publica TiltStorage en window
})(window);                                              // Ejecuta el módulo con window
