/**
 * AudioEngine — Efectos de sonido sintetizados con Web Audio API (100% offline).
 */
(function (global) {
  'use strict';

  var AudioEngine = {
    ctx: null,
    enabled: true,
    hapticsEnabled: true,
    lastBounceAt: 0,

    init: function () {
      if (!this.ctx) {
        var AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
    },

    setEnabled: function (val) {
      this.enabled = !!val;
    },

    setHaptics: function (val) {
      this.hapticsEnabled = !!val;
    },

    vibrate: function (pattern) {
      if (!this.hapticsEnabled) return;
      if (navigator && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(pattern);
        } catch (e) {}
      }
    },

    playTone: function (freq, duration, type, volume, slideTo) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      var now = this.ctx.currentTime;
      var osc = this.ctx.createOscillator();
      var gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }

      gain.gain.setValueAtTime(Math.max(0.001, volume || 0.12), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    },

    bounce: function (impactSpeed) {
      var now = performance.now();
      if (now - this.lastBounceAt < 65) return;
      this.lastBounceAt = now;

      var intensity = Math.min(1, Math.max(0.15, impactSpeed / 380));
      this.playTone(130 + intensity * 90, 0.07, 'triangle', 0.08 * intensity, 75);
      if (intensity > 0.55) {
        this.vibrate(12);
      }
    },

    bumper: function () {
      this.playTone(320, 0.14, 'sine', 0.16, 680);
      this.vibrate(25);
    },

    star: function () {
      var self = this;
      this.playTone(660, 0.12, 'sine', 0.14, 880);
      setTimeout(function () {
        self.playTone(990, 0.16, 'triangle', 0.13, 1320);
      }, 65);
      this.vibrate([18, 25, 22]);
    },

    checkpoint: function () {
      var self = this;
      this.playTone(523.25, 0.12, 'triangle', 0.13);
      setTimeout(function () {
        self.playTone(659.25, 0.16, 'triangle', 0.13);
      }, 90);
      this.vibrate(30);
    },

    fall: function () {
      this.playTone(280, 0.34, 'sawtooth', 0.11, 55);
      this.vibrate([45, 30, 65]);
    },

    win: function () {
      var self = this;
      var notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach(function (n, idx) {
        setTimeout(function () {
          self.playTone(n, idx === notes.length - 1 ? 0.36 : 0.14, 'triangle', 0.15);
        }, idx * 95);
      });
      this.vibrate([30, 35, 30, 35, 75]);
    }
  };

  global.TiltAudio = AudioEngine;
})(window);
