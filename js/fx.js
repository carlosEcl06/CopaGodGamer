/* Copa God Gamer — efeitos visuais: brasas subindo no fundo e explosões de fogo por cima de tudo (canvas). */
(function (root) {
  'use strict';
  var reduced = false;

  /* ---- brasas do fundo ---- */
  function embers(canvas) {
    var c = canvas.getContext('2d'), W, H, ps = [], dpr = Math.min(2, root.devicePixelRatio || 1);
    function size() { W = canvas.width = innerWidth * dpr; H = canvas.height = innerHeight * dpr; }
    size(); addEventListener('resize', size);
    function spawn(initial) {
      return { x: Math.random() * W, y: initial ? Math.random() * H : H + 10, r: (Math.random() * 2.2 + 0.6) * dpr,
               vy: -(Math.random() * 0.6 + 0.25) * dpr, vx: (Math.random() - 0.5) * 0.3 * dpr, life: Math.random() * 600 + 300,
               ph: Math.random() * 6.28, hue: 15 + Math.random() * 30 };
    }
    for (var i = 0; i < 70; i++) ps.push(spawn(true));
    function frame() {
      requestAnimationFrame(frame);
      if (reduced || document.hidden) return;
      c.clearRect(0, 0, W, H);
      c.globalCompositeOperation = 'lighter';
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        p.ph += 0.03; p.x += p.vx + Math.sin(p.ph) * 0.35 * dpr; p.y += p.vy; p.life--;
        if (p.y < -10 || p.life < 0) { ps[i] = spawn(false); continue; }
        var a = Math.min(1, p.life / 200) * 0.85;
        var g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        g.addColorStop(0, 'hsla(' + (p.hue + 20) + ',100%,75%,' + a + ')');
        g.addColorStop(0.4, 'hsla(' + p.hue + ',100%,50%,' + a * 0.5 + ')');
        g.addColorStop(1, 'hsla(' + p.hue + ',100%,40%,0)');
        c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r * 4, 0, 6.283); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    }
    frame();
  }

  /* ---- explosões ---- */
  var fxc, fx, parts = [], running = false, dpr = 1;
  function fxInit(canvas) {
    fxc = canvas; fx = canvas.getContext('2d'); dpr = Math.min(2, root.devicePixelRatio || 1);
    function size() { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; }
    size(); addEventListener('resize', size);
  }
  function loop() {
    if (!parts.length) { running = false; fx.clearRect(0, 0, fxc.width, fxc.height); return; }
    running = true; requestAnimationFrame(loop);
    fx.clearRect(0, 0, fxc.width, fxc.height);
    fx.globalCompositeOperation = 'lighter';
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy; p.life -= p.decay;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      var r = p.r * (p.grow ? (1.6 - p.life) : p.life + 0.3);
      var g = fx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      var l = 50 + p.life * 30;
      g.addColorStop(0, 'hsla(' + (p.h + 25) + ',100%,' + Math.min(95, l + 25) + '%,' + p.life + ')');
      g.addColorStop(0.5, 'hsla(' + p.h + ',100%,' + l + '%,' + p.life * 0.55 + ')');
      g.addColorStop(1, 'hsla(' + p.h + ',100%,30%,0)');
      fx.fillStyle = g; fx.beginPath(); fx.arc(p.x, p.y, r, 0, 6.283); fx.fill();
    }
    fx.globalCompositeOperation = 'source-over';
  }
  function kick() { if (!running) loop(); }

  /* Explosão de fogo num ponto da tela (coordenadas CSS). */
  function burst(x, y, opts) {
    if (reduced || !fx) return;
    opts = opts || {};
    var n = opts.count || 90, power = opts.power || 9, hue = opts.hue === undefined ? 18 : opts.hue;
    x *= dpr; y *= dpr;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, s = (Math.random() * 0.8 + 0.2) * power * dpr;
      parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opts.up || 2) * dpr, g: -0.06 * dpr, drag: 0.95,
                   r: (Math.random() * 18 + 8) * dpr, life: 1, decay: Math.random() * 0.015 + 0.012, h: hue + Math.random() * 25, grow: false });
    }
    kick();
  }
  /* Coluna de chamas subindo da base da tela. */
  function flameWall(dur) {
    if (reduced || !fx) return;
    dur = dur || 1600;
    var t0 = performance.now();
    (function emit() {
      if (performance.now() - t0 > dur) return;
      var W = fxc.width, H = fxc.height;
      for (var i = 0; i < 14; i++) {
        parts.push({ x: Math.random() * W, y: H + 20 * dpr, vx: (Math.random() - 0.5) * 1.2 * dpr, vy: -(Math.random() * 9 + 7) * dpr,
                     g: 0.03 * dpr, drag: 0.985, r: (Math.random() * 40 + 24) * dpr, life: 1, decay: Math.random() * 0.012 + 0.014,
                     h: 8 + Math.random() * 30, grow: true });
      }
      kick(); requestAnimationFrame(emit);
    })();
  }
  /* Chuva de fagulhas douradas (campeão). */
  function goldRain(dur) {
    if (reduced || !fx) return;
    dur = dur || 3000;
    var t0 = performance.now();
    (function emit() {
      if (performance.now() - t0 > dur) return;
      var W = fxc.width;
      for (var i = 0; i < 6; i++) {
        parts.push({ x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * 2 * dpr, vy: (Math.random() * 3 + 2) * dpr, g: 0.05 * dpr,
                     drag: 0.99, r: (Math.random() * 6 + 3) * dpr, life: 1, decay: 0.006, h: 40 + Math.random() * 12, grow: false });
      }
      kick(); requestAnimationFrame(emit);
    })();
  }
  function burstAt(el, opts) {
    if (!el) return;
    var r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, opts);
  }
  function shake(el) {
    if (reduced) return;
    el = el || document.getElementById('app');
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }

  root.Fx = { embers: embers, init: fxInit, burst: burst, burstAt: burstAt, flameWall: flameWall, goldRain: goldRain, shake: shake,
              setReduced: function (v) { reduced = !!v; document.body.classList.toggle('reduced', reduced); } };
})(window);
