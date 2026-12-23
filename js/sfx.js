/* Copa God Gamer — efeitos sonoros sintetizados na hora (Web Audio): nenhum arquivo de áudio.
 * Acordes de "guitarra" distorcida, explosões, crepitar de fogo, tique da roleta, virada de carta. */
(function (root) {
  'use strict';
  var ctx = null, master = null, enabled = true, volume = 0.7, noiseBuf = null;

  function ac() {
    if (!ctx) {
      var C = root.AudioContext || root.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain();
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 6;
      master.connect(comp); comp.connect(ctx.destination);
      master.gain.value = volume;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function noise() {
    if (noiseBuf) return noiseBuf;
    var c = ac(), len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return (noiseBuf = b);
  }
  function distCurve(amount) {
    var n = 2048, curve = new Float32Array(n);
    for (var i = 0; i < n; i++) { var x = i * 2 / n - 1; curve[i] = (3 + amount) * x * 20 * Math.PI / 180 / (Math.PI + amount * Math.abs(x)); }
    return curve;
  }
  function env(g, t, a, peak, dec, sustain, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sustain), t + a + dec);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec + rel);
  }
  function ok() { return enabled && ac(); }

  var S = {
    setEnabled: function (v) { enabled = !!v; },
    setVolume: function (v) { volume = v; if (master) master.gain.value = v; },
    unlock: function () { ac(); },

    click: function () {
      if (!ok()) return; var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.06);
      env(g, t, 0.003, 0.25, 0.05, 0.1, 0.03); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.12);
    },
    tick: function (pitch) {
      if (!ok()) return; var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = pitch || 1400;
      env(g, t, 0.001, 0.12, 0.02, 0.1, 0.02); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06);
    },
    whoosh: function (dur) {
      if (!ok()) return; dur = dur || 0.6;
      var t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise(); f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3500, t + dur * 0.7); f.frequency.exponentialRampToValueAtTime(800, t + dur);
      env(g, t, dur * 0.4, 0.5, dur * 0.4, 0.3, dur * 0.3); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.1);
    },
    boom: function (big) {
      if (!ok()) return; var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(big ? 140 : 110, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.7);
      env(g, t, 0.005, big ? 1.0 : 0.7, 0.25, 0.4, 0.6); o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.2);
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g2 = ctx.createGain();
      s.buffer = noise(); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.8);
      env(g2, t, 0.004, big ? 0.9 : 0.5, 0.3, 0.3, 0.6); s.connect(f); f.connect(g2); g2.connect(master); s.start(t); s.stop(t + 1.3);
    },
    fire: function (dur) {
      if (!ok()) return; dur = dur || 1.4;
      var t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise(); s.loop = true; f.type = 'highpass'; f.frequency.value = 1200;
      g.gain.setValueAtTime(0.0001, t);
      for (var i = 0; i < dur * 30; i++) {   // estalos irregulares
        var tt = t + i / 30 + Math.random() * 0.02;
        g.gain.setValueAtTime(Math.random() < 0.3 ? 0.35 * Math.random() : 0.04, tt);
      }
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
    },
    /* Acorde de quinta distorcido (power chord). notes: frequências da tônica. */
    chord: function (root, dur, when) {
      if (!ok()) return; dur = dur || 0.9;
      var t = ctx.currentTime + (when || 0), sh = ctx.createWaveShaper(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      sh.curve = distCurve(60); sh.oversample = '4x'; lp.type = 'lowpass'; lp.frequency.value = 3200;
      [1, 1.5, 2].forEach(function (m, k) {
        [-6, 6].forEach(function (det) {
          var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = root * m; o.detune.value = det;
          var og = ctx.createGain(); og.gain.value = k === 2 ? 0.12 : 0.2; o.connect(og); og.connect(sh);
          o.start(t); o.stop(t + dur + 0.3);
        });
      });
      env(g, t, 0.01, 0.42, 0.15, 0.6, dur); sh.connect(lp); lp.connect(g); g.connect(master);
    },
    riff: function () {   // E5 - G5 - A5 ... E5 longo
      var E = 82.41, G = 98, A = 110;
      S.chord(E, 0.18, 0); S.chord(E, 0.18, 0.2); S.chord(G, 0.25, 0.4); S.chord(A, 0.25, 0.68); S.chord(E, 1.4, 0.98);
      setTimeout(function () { S.boom(true); }, 980);
    },
    victory: function () {
      var D = 73.42, F = 87.31, G = 98, A = 110, C = 130.81;
      S.chord(D, 0.25, 0); S.chord(F, 0.25, 0.3); S.chord(G, 0.25, 0.6); S.chord(C, 0.25, 0.9); S.chord(A, 0.3, 1.2); S.chord(D * 2, 2.2, 1.55);
      setTimeout(function () { S.boom(true); S.fire(2.2); }, 1550);
    },
    card: function () {
      S.whoosh(0.5);
      setTimeout(function () { if (!ok()) return; var t = ctx.currentTime;
        [523, 659, 784, 1046].forEach(function (f, i) {
          var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f;
          env(g, t + i * 0.07, 0.005, 0.18, 0.2, 0.3, 0.5); o.connect(g); g.connect(master); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.9);
        });
      }, 420);
    },
    error: function () {
      if (!ok()) return; var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(180, t); o.frequency.linearRampToValueAtTime(90, t + 0.25);
      env(g, t, 0.005, 0.25, 0.2, 0.2, 0.1); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.4);
    }
  };
  root.Sfx = S;
})(window);
