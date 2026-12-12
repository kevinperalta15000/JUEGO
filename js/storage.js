/**
 * TiltStorage — Persistencia integral en localStorage para que la app
 * se recupere exactamente tal cual la dejó el usuario (tema, nivel,
 * posición exacta de la pelota, estrellas, tiempo, ajustes y vista abierta).
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'tiltball_pwa_state_v1';

  function getDefaultTheme() {
    if (global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  }

  function createDefaultState() {
    var firstLevel = global.TiltLevels ? global.TiltLevels.getById(1) : { start: { x: 85, y: 95 } };
    return {
      version: 1,
      theme: getDefaultTheme(),
      settings: {
        sensitivity: 1.0,
        showTouchControls: 'auto',
        touchControlStyle: 'joystick',
        mouseFollow: false,
        soundEnabled: true,
        hapticsEnabled: true,
        calibration: { beta: 0, gamma: 0 }
      },
      progress: {
        unlockedLevel: 1,
        levels: {}
      },
      session: {
        currentLevel: 1,
        hasStarted: false,
        activeView: 'start',
        ball: { x: firstLevel.start.x, y: firstLevel.start.y, vx: 0, vy: 0 },
        elapsedMs: 0,
        collectedStars: [],
        checkpointReached: false,
        attempts: 1,
        lastWinInfo: null,
        lastSavedAt: Date.now()
      }
    };
  }

  function deepMerge(target, source) {
    if (!source || typeof source !== 'object') return target;
    var out = Array.isArray(target) ? target.slice() : Object.assign({}, target);
    Object.keys(source).forEach(function (k) {
      var val = source[k];
      if (val && typeof val === 'object' && !Array.isArray(val) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], val);
      } else if (val !== undefined) {
        out[k] = val;
      }
    });
    return out;
  }

  var TiltStorage = {
    KEY: STORAGE_KEY,

    load: function () {
      var defaults = createDefaultState();
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaults;
        var parsed = JSON.parse(raw);
        var merged = deepMerge(defaults, parsed);
        if (merged.theme !== 'light' && merged.theme !== 'dark') {
          merged.theme = defaults.theme;
        }
        return merged;
      } catch (e) {
        return defaults;
      }
    },

    save: function (state) {
      try {
        if (state && state.session) {
          state.session.lastSavedAt = Date.now();
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
      } catch (e) {
        return false;
      }
    },

    reset: function () {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
      return createDefaultState();
    }
  };

  global.TiltStorage = TiltStorage;
})(window);
