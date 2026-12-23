/* Copa God Gamer — a copa: criação, painel, roleta, chaveamento, partidas, palco, campeão, ranking e Hall da Fama. */
(function (root) {
  'use strict';
  var h = UI.h, App = root.App, B = root.Bracket;

  /* ======================= criar / editar copa ======================= */
  App.route(/^#\/copa\/(nova|editar)$/, function (v, m) { cupForm(v, m[1] === 'editar' ? App.cup() : null); });

  function cupForm(v, cup) {
    var s = Store.state, isNew = !cup;
    var started = cup && cup.tournaments.length > 0;
    var year = new Date().getFullYear(), half = new Date().getMonth() < 6 ? 1 : 2;
    var d = cup ? JSON.parse(JSON.stringify(cup)) : {
      id: Store.uid('cup'), name: 'Copa God Gamer ' + year + '.' + half, createdAt: Date.now(), status: 'running',
      participantIds: s.participants.filter(function (p) { return !p.retired; }).map(function (p) { return p.id; }), gamePoolIds: s.games.map(function (g) { return g.id; }),
      numTournaments: Math.min(3, Math.max(1, s.games.length)), allowRepeatGames: false,
      defaults: { format: 'double', reset: true, thirdPlace: true },
      scoring: { preset: 'linear', placement: [], winBonus: 1, tieMode: 'best' },
      chaos: { enabled: true, mode: 'manual', chance: 50, chanceFinal: 50, chanceGF: 50, repeticao: 'copa' },
      tournaments: [], adjustments: [], championId: null
    };
    if (!d.scoring.placement.length) d.scoring.placement = App.presets.linear.make(d.participantIds.length);

    v.appendChild(h('h1.flame-text', isNew ? 'Forjar nova copa' : 'Ajustes da copa'));
    var name = h('input', { type: 'text', value: d.name });

    // participantes
    var pbox = h('div');
    function drawP() {
      UI.clear(pbox);
      s.participants.forEach(function (p) {
        var on = d.participantIds.indexOf(p.id) >= 0;
        if (p.retired && !on) return;
        pbox.appendChild(h('span.chip' + (on ? '.on' : ''), { on: { click: function () {
          if (started) { UI.toast('A copa já começou: os guerreiros não mudam mais.'); return; }
          if (on) d.participantIds = d.participantIds.filter(function (x) { return x !== p.id; }); else d.participantIds.push(p.id);
          Sfx.click(); syncTable(); drawP();
        } } }, UI.avatar(p), p.name));
      });
      pcount.textContent = d.participantIds.length + ' selecionados';
    }
    var pcount = h('span.badge.fire');
    // jogos
    var gbox = h('div');
    function drawG() {
      UI.clear(gbox);
      s.games.forEach(function (g) {
        var on = d.gamePoolIds.indexOf(g.id) >= 0;
        gbox.appendChild(h('span.chip' + (on ? '.on' : ''), { on: { click: function () {
          if (on) d.gamePoolIds = d.gamePoolIds.filter(function (x) { return x !== g.id; }); else d.gamePoolIds.push(g.id);
          Sfx.click(); drawG();
        } } }, UI.cover(g, '.avatar'), g.name));
      });
      gcount.textContent = d.gamePoolIds.length + ' na roleta';
    }
    var gcount = h('span.badge.fire');
    var numT = h('input', { type: 'number', min: Math.max(1, d.tournaments.length), max: 20, value: d.numTournaments });
    var repeat = h('input', { type: 'checkbox', checked: d.allowRepeatGames });

    // formato
    var fmt = h('select', h('option', { value: 'double' }, 'Dupla eliminação (com repescagem)'), h('option', { value: 'single' }, 'Eliminação simples'));
    fmt.value = d.defaults.format;
    var reset = h('input', { type: 'checkbox', checked: d.defaults.reset });
    var third = h('input', { type: 'checkbox', checked: d.defaults.thirdPlace });

    // pontuação
    var preset = h('select', Object.keys(App.presets).map(function (k) { return h('option', { value: k }, App.presets[k].name); }).concat([h('option', { value: 'custom' }, 'Personalizada')]));
    preset.value = d.scoring.preset || 'custom';
    var tbl = h('div.pts-table');
    function syncTable(force) {
      var n = d.participantIds.length;
      if (d.scoring.preset !== 'custom' || force) d.scoring.placement = App.presets[d.scoring.preset] ? App.presets[d.scoring.preset].make(n) : d.scoring.placement;
      while (d.scoring.placement.length < n) d.scoring.placement.push(0);
      d.scoring.placement.length = n;
      drawTable();
    }
    function drawTable() {
      UI.clear(tbl);
      d.scoring.placement.forEach(function (x, i) {
        var inp = h('input', { type: 'number', step: 0.5, value: x, on: { change: function () {
          d.scoring.placement[i] = Number(inp.value) || 0; d.scoring.preset = 'custom'; preset.value = 'custom';
        } } });
        tbl.appendChild(h('div.pt', h('span', (i + 1) + 'º'), inp));
      });
    }
    preset.addEventListener('change', function () { d.scoring.preset = preset.value; syncTable(true); });
    var winB = h('input', { type: 'number', step: 0.5, value: d.scoring.winBonus });
    var tie = h('select', h('option', { value: 'best' }, 'Empatados levam os pontos do melhor lugar'), h('option', { value: 'average' }, 'Média dos lugares empatados'), h('option', { value: 'worst' }, 'Pontos do pior lugar'));
    tie.value = d.scoring.tieMode || 'best';

    // caos
    var chaosOn = h('input', { type: 'checkbox', checked: d.chaos.enabled });
    var chaosMode = h('select', h('option', { value: 'manual' }, 'Só quando alguém pedir (botão 🎴 no palco)'), h('option', { value: 'stage' }, 'Toda partida, ao abrir o palco VS'), h('option', { value: 'chance' }, 'Chance por partida, ao abrir o palco VS'));
    chaosMode.value = d.chaos.mode;
    function pct(v) { return h('input', { type: 'number', min: 0, max: 100, step: 1, value: v, style: { width: '110px' } }); }
    var chance = pct(d.chaos.chance != null ? d.chaos.chance : 50);
    var chanceFinal = pct(d.chaos.chanceFinal != null ? d.chaos.chanceFinal : chance.value);
    var chanceGF = pct(d.chaos.chanceGF != null ? d.chaos.chanceGF : chance.value);
    var chanceBox = h('div',
      h('div.row', h('div', h('label', 'Partidas comuns (%)'), chance), h('div', h('label', 'Finais da superior e da repescagem (%)'), chanceFinal), h('div', h('label', 'Grande final (%)'), chanceGF)),
      h('p.small.muted', 'Na eliminação simples, a final conta como grande final e a disputa de 3º como partida comum. 0% nunca sorteia; 100% sempre.'));
    function verChance() { chanceBox.style.display = chaosMode.value === 'chance' ? '' : 'none'; }
    chaosMode.addEventListener('change', verChance); verChance();
    var repet = h('select', Object.keys(App.REPETICAO).map(function (k) { return h('option', { value: k }, App.REPETICAO[k]); }));
    repet.value = App.repeticao(d);

    v.appendChild(h('div.grid.g2',
      h('div.panel', h('h3', 'Identidade'), h('label', 'Nome da copa'), name,
        h('label', 'Minitorneios nesta copa'), numT,
        h('label.check', repeat, 'Um jogo pode sair mais de uma vez')),
      h('div.panel', h('h3', 'Formato padrão dos minitorneios'), fmt,
        h('label.check', reset, 'Dupla: final com reset (se quem veio da repescagem vencer, joga-se outra final)'),
        h('label.check', third, 'Simples: disputa de 3º lugar'),
        h('p.small.muted', 'Na dupla eliminação, a final da repescagem já decide o 3º lugar. Cada minitorneio pode mudar o formato antes de começar.')),
      h('div.panel', { style: { gridColumn: '1 / -1' } }, h('div.row.between', h('h3', 'Guerreiros'), pcount),
        started ? h('p.small.muted', 'A copa já começou: a lista está travada.') : null, pbox),
      h('div.panel', { style: { gridColumn: '1 / -1' } }, h('div.row.between', h('h3', 'Jogos na roleta'), gcount), gbox),
      h('div.panel', { style: { gridColumn: '1 / -1' } }, h('h3', 'Pontuação por minitorneio'),
        h('div.row', h('div', h('label', 'Tabela'), preset), h('div', h('label', 'Bônus por vitória'), winB), h('div', { style: { flex: 1 } }, h('label', 'Empates de colocação'), tie)),
        h('label', 'Pontos por colocação'), tbl,
        h('p.small.muted', 'Cada vitória em partida (inclusive na repescagem e na final de reset) soma o bônus: quem volta da repescagem ganha mais vitórias e mais pontos. Avanço por BYE não conta como vitória.')),
      h('div.panel', { style: { gridColumn: '1 / -1' } }, h('h3', 'Cartas do caos'),
        h('label.check', chaosOn, 'Usar cartas do caos nesta copa'),
        h('label', 'Quando sortear'), chaosMode, chanceBox,
        h('label', 'Repetição de cartas'), repet,
        h('p.small.muted', 'Sem repetir, se o baralho acabar as cartas voltam a poder sair.'))));

    v.appendChild(h('div.row.end', { style: { marginTop: '20px' } },
      h('button.ghost', { on: { click: function () { history.back(); } } }, 'Voltar'),
      h('button.fire.big', { on: { click: function () {
        d.name = name.value.trim() || 'Copa God Gamer';
        d.numTournaments = Math.max(d.tournaments.length, Math.min(20, Number(numT.value) || 1));
        d.allowRepeatGames = repeat.checked;
        d.defaults = { format: fmt.value, reset: reset.checked, thirdPlace: third.checked };
        d.scoring.winBonus = Number(winB.value) || 0; d.scoring.tieMode = tie.value;
        function lerPct(x) { var n = Number(x.value); return x.value === '' || isNaN(n) ? 50 : Math.max(0, Math.min(100, Math.round(n))); }
        d.chaos = { enabled: chaosOn.checked, mode: chaosMode.value, chance: lerPct(chance), chanceFinal: lerPct(chanceFinal), chanceGF: lerPct(chanceGF), repeticao: repet.value };
        if (d.participantIds.length < 2) { UI.toast('Escolha pelo menos 2 guerreiros.'); Sfx.error(); return; }
        if (!d.gamePoolIds.length) { UI.toast('Coloque pelo menos 1 jogo na roleta.'); Sfx.error(); return; }
        if (!d.allowRepeatGames && d.gamePoolIds.length < d.numTournaments) { UI.toast('Há menos jogos na roleta que minitorneios (ou permita repetir jogos).'); Sfx.error(); return; }
        if (isNew) { s.cups.push(d); s.activeCupId = d.id; }
        else { Object.assign(cup, d); App.rescore(cup); }
        App.save(); Sfx.riff(); Fx.flameWall(1400);
        App.go('#/copa');
      } } }, isNew ? '🔥 Acender a copa' : 'Salvar ajustes')));
    drawP(); drawG(); syncTable();
  }

  /* Recalcula pontos dos minitorneios encerrados (depois de mudar a pontuação) e o estado da copa. */
  App.rescore = function (cup) {
    cup.tournaments.forEach(function (t) {
      if (t.bracket && B.isFinished(t.bracket)) { t.status = 'finished'; t.result = B.score(t.bracket, cup.scoring, cup.participantIds); }
      else if (t.bracket) { t.status = 'running'; t.result = null; }
    });
    var done = App.finishedCount(cup);
    if (done >= cup.numTournaments) { cup.status = 'finished'; cup.championId = App.standings(cup)[0].id; cup.finishedAt = cup.finishedAt || Date.now(); }
    else { cup.status = 'running'; cup.championId = null; }
  };

  /* ======================= painel da copa ======================= */
  App.route(/^#\/copa(?:\/ver\/([\w-]+))?$/, function (v, m) {
    var s = Store.state;
    if (m[1]) { s.activeCupId = m[1]; App.save(); }
    var cup = App.cup();
    if (!cup) { App.go('#/copa/nova'); return; }
    var done = App.finishedCount(cup), st = App.standings(cup);
    v.appendChild(h('div.row.between',
      h('div', h('h1.flame-text', cup.name),
        h('p.sub', cup.status === 'finished' ? 'Encerrada. Glória eterna ao God Gamer!' : done + ' de ' + cup.numTournaments + ' minitorneios encerrados · ' + cup.participantIds.length + ' guerreiros')),
      h('div.row',
        h('button.gold', { on: { click: function () { App.go('#/ranking'); } } }, '🏆 Ranking'),
        h('button', { title: 'Abre uma janela para a TV que se atualiza sozinha', on: { click: function () { App.openTV(); } } }, '📺 Telão'),
        h('button', { on: { click: function () { App.go('#/copa/editar'); } } }, '⚙ Ajustes da copa'))));

    var list = h('div');
    var nextIdx = cup.tournaments.length;
    for (var i = 0; i < Math.max(cup.numTournaments, cup.tournaments.length); i++) {
      var t = cup.tournaments[i];
      if (t) list.appendChild(stepTour(cup, t, i));
      else list.appendChild(stepEmpty(cup, i, i === nextIdx && cup.status !== 'finished' && (i === 0 || cup.tournaments[i - 1].status === 'finished')));
    }
    var side = h('div.panel', h('h3', 'Ranking'), done ? miniRanking(cup, st) : h('p.muted', 'Os pontos aparecem quando o primeiro minitorneio terminar.'),
      h('div.rune-line'),
      h('div.row',
        cup.status !== 'finished' ? h('button.ghost.tiny', { on: { click: function () {
          UI.confirm('Encerrar a copa agora?', 'Os minitorneios que faltam são cancelados e o líder atual vira o God Gamer da temporada.', 'Encerrar').then(function (ok) {
            if (!ok) return;
            cup.tournaments = cup.tournaments.filter(function (t) { return t.status === 'finished'; });
            cup.numTournaments = Math.max(1, cup.tournaments.length);
            App.rescore(cup); App.save(); if (cup.status === 'finished') App.coronation(cup); else App.render();
          });
        } } }, 'Encerrar copa agora') : h('button.fire.tiny', { on: { click: function () { App.coronation(cup); } } }, '👑 Rever coroação'),
        h('button.ghost.tiny', { on: { click: function () {
          UI.confirm('Começar outra copa?', 'Esta fica guardada no Hall da Fama.', 'Nova copa').then(function (ok) { if (ok) { s.activeCupId = null; App.save(); App.go('#/copa/nova'); } });
        } } }, 'Nova copa')));
    v.appendChild(h('div.grid', { style: { gridTemplateColumns: 'minmax(0, 2fr) minmax(280px, 1fr)', alignItems: 'start' } }, list, side));
  });

  function miniRanking(cup, st) {
    return h('div', st.slice(0, 5).map(function (r) {
      return h('div.row', { style: { margin: '6px 0' } }, h('b', { style: { width: '28px', fontFamily: 'var(--font-title)', fontSize: '24px', color: r.pos === 1 ? 'var(--gold)' : 'var(--ash)' } }, r.pos + 'º'),
        UI.avatar(App.p(r.id), 'sm'), h('span', { style: { flex: 1 } }, App.pname(r.id)), h('b.flame-text', UI.fmt(r.total)));
    }));
  }

  function stepEmpty(cup, i, isNext) {
    return h('div.step' + (isNext ? '.live' : ''), h('div.num', String(i + 1)), h('div.gcover', '?'),
      h('div', { style: { flex: 1 } }, h('h3', { style: { margin: 0 } }, 'Minitorneio ' + (i + 1)), h('div.muted', isNext ? 'O destino aguarda a roleta.' : 'Ainda selado.')),
      isNext ? h('div.row',
        h('button.ghost.tiny', { on: { click: function () { pickManual(cup); } } }, 'Escolher na mão'),
        h('button.fire', { on: { click: function () { App.roulette(cup); } } }, '🎡 Sortear jogo')) : null);
  }

  function stepTour(cup, t, i) {
    var g = App.g(t.gameId), champ = t.bracket ? B.champion(t.bracket) : null;
    var label = { seeding: h('span.badge.cold', 'Montando a chave'), running: h('span.badge.fire', 'Em batalha'), finished: h('span.badge.ok', 'Encerrado') }[t.status];
    return h('div.step' + (t.status === 'finished' ? '.done' : t.status === 'running' || t.status === 'seeding' ? '.live' : ''),
      h('div.num', String(i + 1)), UI.cover(g, '.gcover'),
      h('div', { style: { flex: 1 } }, h('h3', { style: { margin: 0 } }, g ? g.name : '(jogo removido)'), h('div.row', label,
        champ ? h('span.row', { style: { gap: '6px' } }, '👑', UI.avatar(App.p(champ), 'sm'), App.pname(champ)) : null)),
      h('button' + (t.status === 'finished' ? '' : '.fire'), { on: { click: function () { App.go('#/torneio/' + t.id); } } }, t.status === 'finished' ? 'Ver chave' : 'Abrir ⚔'));
  }

  function poolLeft(cup) {
    var used = cup.tournaments.map(function (t) { return t.gameId; });
    return cup.gamePoolIds.filter(function (id) { return App.g(id) && (cup.allowRepeatGames || used.indexOf(id) < 0); });
  }

  function newTour(cup, gameId) {
    var g = App.g(gameId);
    var t = { id: Store.uid('t'), gameId: gameId, status: 'seeding', createdAt: Date.now(),
              format: (g && g.format) || cup.defaults.format, reset: cup.defaults.reset, thirdPlace: cup.defaults.thirdPlace,
              slots: B.slotsDirect(B.shuffle(cup.participantIds)), bracket: null, chaos: [], result: null };
    cup.tournaments.push(t);
    App.save();
    return t;
  }

  function pickManual(cup) {
    var left = poolLeft(cup), m;
    if (!left.length) { UI.toast('Não sobrou jogo na roleta.'); return; }
    m = UI.modal(h('div', h('h2', 'Escolher o jogo'), h('div.grid.g4', left.map(function (id) {
      var g = App.g(id);
      return h('div.tile', { on: { click: function () { m.close(); var t = newTour(cup, id); App.go('#/torneio/' + t.id); } } }, UI.cover(g), h('div.cap', g.name));
    }))), { wide: true });
  }

  /* ======================= roleta ======================= */
  /* Roda genérica: items [{id, name, cover?}], opts {title, keep, onPick(item, ctl)} — ctl.again() volta a girar,
     ctl.close() fecha, ctl.actions é a área de botões. */
  App.wheel = function (items, opts) {
    opts = opts || {};
    var games = items.slice();
    var canvas = h('canvas', { width: 1200, height: 1200 });
    var title = h('div', { style: { minHeight: '120px', marginTop: '14px' } });
    var spinBtn = h('button.fire.big', 'GIRAR! 🔥');
    var actions = h('div.row', { style: { justifyContent: 'center', marginTop: '10px' } }, spinBtn);
    var m = UI.modal(h('div.center', h('h1.flame-text.flame-anim', { style: { fontSize: '54px' } }, opts.title || 'A Roda do Destino'),
      h('div.wheel-wrap', h('div.wheel-pointer'), canvas), title, actions), { bare: true, closable: true });
    var c = canvas.getContext('2d'), N = 0, seg = 1, theta = 0, imgs = {};
    function setItems(list) { games = list; N = games.length; seg = Math.PI * 2 / N; }
    setItems(games);
    games.forEach(function (g) { if (g.cover) { var im = new Image(); im.onload = function () { draw(); }; im.src = g.cover; imgs[g.id] = im; } });
    var palette = ['#5a0f0c', '#2a1a1c', '#7a2a0c', '#1e1012'];
    function draw() {
      var R = 590, cx = 600, cy = 600;
      c.clearRect(0, 0, 1200, 1200);
      for (var i = 0; i < N; i++) {
        var a0 = theta + i * seg - Math.PI / 2, a1 = a0 + seg;
        c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a0, a1); c.closePath();
        c.fillStyle = palette[i % palette.length] ; if (N % palette.length === 1 && i === N - 1) c.fillStyle = '#4a2a10';
        c.fill(); c.strokeStyle = '#f4c25b'; c.lineWidth = 4; c.stroke();
        c.save(); c.translate(cx, cy); c.rotate(a0 + seg / 2);
        var im = imgs[games[i].id];
        if (im && im.complete && N <= 12) {
          var sz = Math.min(170, R * Math.sin(seg / 2) * 1.2);
          c.save(); c.translate(R * 0.72, 0); c.rotate(Math.PI / 2);
          c.drawImage(im, -sz / 2, -sz * 0.65, sz, sz * 1.3); c.restore();
        }
        c.fillStyle = '#fff3d6'; c.font = '700 ' + Math.max(22, Math.min(56, 520 / N + 14)) + 'px Cinzel, serif';
        c.textBaseline = 'middle'; c.shadowColor = '#000'; c.shadowBlur = 8;
        var txt = games[i].name; if (txt.length > 18) txt = txt.slice(0, 17) + '…';
        var rx = im && N <= 12 ? R * 0.52 : R - 30;
        var mid = ((a0 + seg / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        if (mid > Math.PI / 2 && mid < Math.PI * 1.5) {   // metade esquerda: gira o texto para não ficar de cabeça para baixo
          c.rotate(Math.PI); c.textAlign = 'left'; c.fillText(txt, -rx, 0);
        } else { c.textAlign = 'right'; c.fillText(txt, rx, 0); }
        c.restore();
      }
      // cubo central
      var g = c.createRadialGradient(cx, cy, 10, cx, cy, 110);
      g.addColorStop(0, '#ffe7a3'); g.addColorStop(0.5, '#ff7a1f'); g.addColorStop(1, '#5a0f0c');
      c.beginPath(); c.arc(cx, cy, 100, 0, Math.PI * 2); c.fillStyle = g; c.fill(); c.lineWidth = 8; c.strokeStyle = '#f4c25b'; c.stroke();
      c.fillStyle = '#2a0a00'; c.font = '120px "Pirata One", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⚔', cx, cy + 6);
      c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.lineWidth = 14; c.strokeStyle = '#b8862f'; c.stroke();
    }
    draw();
    var spinning = false;
    function under() { var a = ((-theta) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return Math.floor(a / seg) % N; }
    function spin() {
      if (spinning || !N) return; spinning = true; spinBtn.disabled = true; UI.clear(title);
      var target = Math.floor(Math.random() * N), turns = 6 + Math.floor(Math.random() * 3);
      var final = -(target + 0.15 + Math.random() * 0.7) * seg;
      var start = theta, end = final - Math.PI * 2 * turns;
      while (end > start - Math.PI * 2 * 5) end -= Math.PI * 2;
      var dur = (opts.fast ? 3200 : 5600) + Math.random() * 1200, t0 = performance.now(), last = under();
      Sfx.whoosh(1.2);
      (function frame(now) {
        var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        theta = start + (end - start) * e; draw();
        var u = under(); if (u !== last) { last = u; Sfx.tick(900 + Math.random() * 300); }
        if (k < 1) requestAnimationFrame(frame); else done(under());
      })(t0);
    }
    var ctl = {
      actions: actions, title: title, close: function () { m.close(); },
      again: function () { spinning = false; spinBtn.disabled = !N; UI.clear(actions).appendChild(spinBtn); UI.clear(title); },
      remove: function (it) { setItems(games.filter(function (x) { return x !== it; })); theta = 0; draw(); },
      left: function () { return games.slice(); }
    };
    function done(i) {
      var g = games[i];
      Sfx.boom(true); Sfx.fire(1.6); Fx.burstAt(canvas, { count: 200, power: 14 }); Fx.flameWall(1300); Fx.shake();
      UI.clear(title).appendChild(h('div.reveal-title.flame-text', g.name));
      UI.clear(actions);
      if (opts.onPick) opts.onPick(g, ctl);
    }
    spinBtn.addEventListener('click', spin);
    // espaço ou Enter giram (bom para controlar da poltrona com um teclado sem fio)
    function key(e) { if (!document.body.contains(canvas)) { removeEventListener('keydown', key); return; }
      if ((e.key === ' ' || e.key === 'Enter') && !spinning && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); spin(); } }
    addEventListener('keydown', key);
    return ctl;
  };

  App.roulette = function (cup) {
    var ids = poolLeft(cup);
    if (!ids.length) { UI.toast('Não sobrou jogo na roleta.'); return; }
    App.wheel(ids.map(App.g), { title: 'A Roda do Destino', onPick: function (g, ctl) {
      ctl.actions.appendChild(h('button.ghost', { on: { click: ctl.again } }, 'Girar de novo'));
      ctl.actions.appendChild(h('button.fire.big', { on: { click: function () {
        ctl.close(); var t = newTour(cup, g.id); Sfx.riff(); App.go('#/torneio/' + t.id);
      } } }, 'É ESSE! ⚔'));
    } });
  };

  /* ======================= minitorneio ======================= */
  App.route(/^#\/torneio\/([\w-]+)$/, function (v, m) {
    var cup = null, t = null;
    Store.state.cups.forEach(function (c) { var x = App.tour(c, m[1]); if (x) { cup = c; t = x; } });
    if (!t) { v.appendChild(h('div.empty', 'Minitorneio não encontrado.')); return; }
    var g = App.g(t.gameId), idx = cup.tournaments.indexOf(t);
    v.appendChild(h('div.row.between',
      h('div.row', UI.cover(g, '.gcover'), h('div',
        h('div.muted.small', cup.name + ' · minitorneio ' + (idx + 1) + ' de ' + cup.numTournaments),
        h('h1.flame-text', { style: { margin: 0 } }, g ? g.name : 'Minitorneio'),
        g && g.notes ? h('div.small.muted', { style: { whiteSpace: 'pre-wrap', maxWidth: '640px' } }, '📜 ' + g.notes) : null)),
      h('div.row', h('button.ghost', { on: { click: function () { App.go('#/copa'); } } }, '← Copa'),
        h('button.gold', { on: { click: function () { App.go('#/ranking'); } } }, '🏆 Ranking'))));
    v.appendChild(h('div.rune-line'));
    if (t.status === 'seeding') seeding(v, cup, t); else bracketView(v, cup, t);
  });

  /* ---- montagem da chave ---- */
  function seeding(v, cup, t) {
    var sel = null, grid = h('div.seed-grid');
    var fmt = h('select', h('option', { value: 'double' }, 'Dupla eliminação'), h('option', { value: 'single' }, 'Eliminação simples'));
    fmt.value = t.format;
    var reset = h('input', { type: 'checkbox', checked: t.reset });
    var third = h('input', { type: 'checkbox', checked: t.thirdPlace });
    var resetL = h('label.check', reset, 'Final com reset');
    var thirdL = h('label.check', third, 'Disputa de 3º lugar');
    function opts() {
      t.format = fmt.value; t.reset = reset.checked; t.thirdPlace = third.checked; App.save();
      resetL.style.display = t.format === 'double' ? '' : 'none'; thirdL.style.display = t.format === 'single' ? '' : 'none';
    }
    [fmt, reset, third].forEach(function (x) { x.addEventListener('change', opts); });
    function draw() {
      UI.clear(grid);
      for (var i = 0; i < t.slots.length; i += 2) {
        grid.appendChild(h('div.pair', slotEl(i), h('div.vs', 'VS'), slotEl(i + 1)));
      }
    }
    function slotEl(i) {
      var pid = t.slots[i], p = pid ? App.p(pid) : null;
      return h('div.slot' + (sel === i ? '.sel' : '') + (pid ? '' : '.tbd'), { on: { click: function () {
        if (sel === null) { sel = i; Sfx.click(); }
        else if (sel === i) { sel = null; }
        else { var x = t.slots[sel]; t.slots[sel] = t.slots[i]; t.slots[i] = x; sel = null; App.save(); Sfx.tick(1200); }
        draw();
      } } }, pid ? UI.avatar(p, 'sm') : h('div.avatar.sm', '–'), h('span.nm', pid ? App.pname(pid) : 'BYE (passa direto)'));
    }
    function shuffleAnim() {
      var n = 0;
      (function step() {
        t.slots = B.slotsDirect(B.shuffle(cup.participantIds)); draw(); Sfx.tick(700 + n * 60);
        if (++n < 12) setTimeout(step, 60 + n * 12); else { App.save(); Sfx.boom(); Fx.burstAt(grid, { count: 80 }); }
      })();
    }
    v.appendChild(h('div.grid.g2', { style: { alignItems: 'start' } },
      h('div.panel', h('h3', 'Formato'), fmt, resetL, thirdL,
        h('p.small.muted', 'Dupla eliminação: perdeu uma vez, cai na repescagem; perdeu duas, está fora. Quem vence a repescagem enfrenta o campeão da chave superior na grande final.')),
      h('div.panel', h('h3', 'Chaveamento'),
        h('p.small.muted', 'Clique em dois guerreiros para trocá-los de lugar. Os BYEs passam direto para a próxima fase.'),
        h('div.row',
          h('button.fire', { on: { click: shuffleAnim } }, '🎲 Aleatorizar'),
          App.finishedCount(cup) ? h('button', { on: { click: function () {
            t.slots = B.slotsFromSeeds(App.standings(cup).map(function (r) { return r.id; })); App.save(); draw(); Sfx.click();
            UI.toast('Cabeças de chave pelo ranking: 1º e 2º só se cruzam na final.');
          } } }, '🏆 Pelo ranking') : null,
          h('button.ghost', { on: { click: function () { t.slots = B.slotsDirect(cup.participantIds.slice()); App.save(); draw(); } } }, 'Ordem da lista')))));
    v.appendChild(h('div', { style: { height: '16px' } }));
    v.appendChild(grid);
    v.appendChild(h('div.row.end', { style: { marginTop: '20px' } },
      h('button.ghost', { on: { click: function () {
        UI.confirm('Desistir deste jogo?', 'O minitorneio é desfeito e o jogo volta para a roleta.', 'Desfazer', true).then(function (ok) {
          if (!ok) return; cup.tournaments.splice(cup.tournaments.indexOf(t), 1); App.save(); App.go('#/copa');
        });
      } } }, 'Voltar à roleta'),
      h('button.fire.big', { on: { click: function () {
        opts();
        t.bracket = B.build(t.slots, { format: t.format, reset: t.reset, thirdPlace: t.thirdPlace });
        t.status = 'running'; t.startedAt = Date.now(); App.save();
        Sfx.riff(); Fx.flameWall(1500); App.render();
      } } }, '⚔ Começar as batalhas')));
    opts(); draw();
  }

  /* ---- chave em andamento ---- */
  function bracketView(v, cup, t) {
    var br = t.bracket, res = B.resolve(br), order = B.playOrder(br);
    var nextM = B.nextMatch(br, res);
    var num = {}; var k = 0;
    order.forEach(function (m) { if (res[m.id].state !== 'auto' && res[m.id].state !== 'skip') num[m.id] = ++k; });

    if (t.status === 'finished') {
      var champ = B.champion(br);
      v.appendChild(h('div.panel.center', { style: { marginBottom: '18px' } },
        h('div.row', { style: { justifyContent: 'center' } }, h('span', { style: { fontSize: '40px' } }, '👑'), UI.avatar(App.p(champ), 'lg'),
          h('div', h('div.muted.small', 'CAMPEÃO DO MINITORNEIO'), h('div.flame-text', { style: { fontFamily: 'var(--font-title)', fontSize: '48px' } }, App.pname(champ)))),
        h('div.row', { style: { justifyContent: 'center', marginTop: '10px' } },
          h('button.gold', { on: { click: function () { resultsModal(cup, t); } } }, 'Pontos deste minitorneio'),
          h('button.fire', { on: { click: function () { App.go('#/ranking/revelar/' + t.id); } } }, '🏆 Revelação do ranking'))));
    } else if (nextM) {
      var o = res[nextM.id];
      v.appendChild(h('div.panel', { style: { marginBottom: '18px' } }, h('div.row.between',
        h('div.row', h('span.badge.gold', 'Próxima: ' + B.roundName(br, nextM)),
          UI.avatar(App.p(o.p1)), h('b', App.pname(o.p1)), h('span.flame-text', { style: { fontFamily: 'var(--font-metal)', fontSize: '30px' } }, 'VS'), h('b', App.pname(o.p2)), UI.avatar(App.p(o.p2))),
        h('div.row',
          cup.chaos.enabled && (cup.chaos.mode === 'manual' || App.chaosMain(t, nextM.id)) ? h('button.gold', { on: { click: function () { App.drawCard({ cup: cup, tour: t, match: nextM, after: App.render }); } } }, App.chaosMain(t, nextM.id) ? '🎴 Ver a carta' : '🎴 Carta do caos') : null,
          h('button.fire', { on: { click: function () { App.stage(cup, t, nextM); } } }, '⚔ Palco VS')))));
    }

    function col(title, ms) {
      return h('div.bcol', h('h4', title), h('div.bcol-body', ms.map(function (m) { return matchEl(m); })));
    }
    function matchEl(m) {
      var o = res[m.id];
      var cards = App.chaosLabel(t, m.id), verCarta = function () { App.showChaos({ cup: cup, tour: t, match: m, after: App.render }); };
      var el = h('div.match.' + o.state + (nextM && nextM.id === m.id ? '.next' : ''),
        h('div.mhead', h('span', B.roundName(br, m)), h('span', num[m.id] ? '#' + num[m.id] : (o.state === 'skip' ? 'não precisou' : 'BYE'))),
        side(m, o, o.p1, 1), side(m, o, o.p2, 2),
        cards ? h('div.mcards', { title: 'Ver a carta desta partida', style: { cursor: 'pointer' }, on: { click: verCarta } }, cards) : null,
        o.state === 'done' ? h('div.mtools', h('button.tiny.ghost', { title: 'Desfazer resultado', on: { click: function () { undo(m); } } }, '↺ desfazer')) : null);
      return el;
    }
    function side(m, o, pid, n) {
      if (pid === undefined) return h('div.slot.tbd', h('div.avatar.sm', '?'), h('span.nm', 'a definir'));
      if (pid === B.BYE) return h('div.slot.tbd', h('div.avatar.sm', '–'), h('span.nm', 'BYE'));
      var cls = o.winner === pid && o.state !== 'skip' ? '.win' : (o.loser === pid ? '.lose' : '');
      var sc = m.score ? String(m.score).split(/[x×-]/)[n - 1] : null;
      return h('div.slot' + cls, UI.avatar(App.p(pid), 'sm'), h('span.nm', App.pname(pid)), sc ? h('span.sc', sc.trim()) : null);
    }
    function undo(m) {
      var deps = B.downstream(br, m.id).filter(function (id) { return br.matches.find(function (x) { return x.id === id; }).res; });
      UI.confirm('Desfazer o resultado?', deps.length ? deps.length + ' resultado(s) seguinte(s) também serão apagados.' : '', 'Desfazer', true).then(function (ok) {
        if (!ok) return; var was = t.status === 'finished'; B.setResult(br, m.id, null); afterChange(cup, t, was);
      });
    }

    var W = [], L = [], F = [];
    for (var r = 1; r <= br.rounds; r++) W.push(col(br.format === 'single' ? B.roundName(br, { b: 'W', r: r }) : 'Superior · R' + r, br.matches.filter(function (m) { return m.b === 'W' && m.r === r; })));
    for (var lr = 1; lr <= (br.lRounds || 0); lr++) L.push(col('Repescagem · R' + lr, br.matches.filter(function (m) { return m.b === 'L' && m.r === lr; })));
    var finals = br.matches.filter(function (m) { return m.b === 'GF' || m.b === '3P'; });
    if (finals.length) F.push(col(br.format === 'single' ? 'Disputa de 3º' : 'Finais', finals));
    v.appendChild(h('div.panel', h('h3', br.format === 'single' ? 'Chave' : 'Chave Superior'), h('div.bracket-scroll', h('div.bracket', W, br.format === 'single' ? F : []))));
    if (br.format === 'double') {
      v.appendChild(h('div', { style: { height: '16px' } }));
      v.appendChild(h('div.grid', { style: { gridTemplateColumns: 'minmax(0, 3fr) minmax(250px, 1fr)', alignItems: 'start' } },
        h('div.panel', h('h3', 'Repescagem'), L.length ? h('div.bracket-scroll', h('div.bracket', L)) : h('p.muted', 'Com dois guerreiros, quem perder a primeira vai direto para a final.')),
        h('div.panel', h('h3', 'Grande Final'), h('div.bracket', F))));
    }
    v.appendChild(h('p.small.muted', { style: { marginTop: '12px' } }, 'Cada partida é jogada no ⚔ Palco VS: é lá que sai a carta do caos e que se marca quem venceu. ↺ desfaz um resultado. As partidas numeradas seguem uma ordem sugerida de jogo.'));
    if ((t.chaos || []).length) {   // diário do caos: as cartas jogadas neste minitorneio, em ordem
      v.appendChild(h('div.panel', { style: { marginTop: '16px' } }, h('h3', '🎴 Diário do caos'),
        h('div.row', { style: { flexWrap: 'wrap', gap: '10px' } }, t.chaos.filter(function (x) { return !x.parent; }).map(function (x, n) {
          var c = App.cardOf(x), mm = br.matches.find(function (q) { return q.id === x.matchId; }), oo = mm ? res[mm.id] : null;
          var fs = App.chaosKids(t, x);
          return h('div.badge' + (c.rarity === 'lendaria' ? '.gold' : ''), { title: c.effect },
            (n + 1) + '. ' + App.chaosText(x) + (fs.length ? ' → ' + fs.map(App.chaosText).join(' + ') : '') +
            (oo && oo.p1 && oo.p2 ? ' — ' + App.pname(oo.p1) + ' × ' + App.pname(oo.p2) : ''));
        }))));
    }
  }

  /* Registra a vitória de `pid` na partida `m` (com placar opcional, na ordem p1 x p2). Usada pelo palco VS.
   * Se outros resultados dependiam deste, pede confirmação antes de apagá-los. antes(): chamada logo antes de gravar. */
  App.setWinner = function (cup, t, m, pid, sc, antes) {
    var br = t.bracket, res = B.resolve(br);
    var deps = B.downstream(br, m.id).filter(function (id) { return br.matches.find(function (x) { return x.id === id; }).res; });
    function go() {
      var wasFinished = t.status === 'finished';
      var o = res[m.id], loser = pid === o.p1 ? o.p2 : o.p1;
      if (antes) antes();
      B.setResult(br, m.id, pid, sc);
      Sfx.boom(); Fx.burst(innerWidth / 2, innerHeight / 2, { count: 70, power: 8 });
      afterChange(cup, t, wasFinished);
      if (App.finishedCount(cup) && !wasFinished) {   // zebra: quem está bem atrás no ranking derruba alguém do topo
        var st = App.standings(cup), pw = st.find(function (r) { return r.id === pid; }), pl = st.find(function (r) { return r.id === loser; });
        if (pw && pl && pw.pos - pl.pos >= 3) setTimeout(function () { UI.toast('🦓 ZEBRA! ' + App.pname(pid) + ' (' + pw.pos + 'º) derrubou ' + App.pname(loser) + ' (' + pl.pos + 'º)!', 4000); Sfx.chord(110, 0.6); }, 400);
      }
      if (m.b === 'L' && br.format === 'double') {
        var rr = B.resolve(br), lost = br.matches.filter(function (x) { return rr[x.id].state === 'done' && rr[x.id].loser === loser; }).length;
        if (lost >= 2) setTimeout(function () { UI.toast('💀 ' + App.pname(loser) + ' está fora do torneio.', 3000); }, 700);
      }
    }
    if (deps.length) UI.confirm('Mudar este resultado?', deps.length + ' resultado(s) seguinte(s) dependem dele e serão apagados.', 'Mudar mesmo assim', true).then(function (ok) { if (ok) go(); });
    else go();
  };

  /* Depois de mudar um resultado: encerra (ou reabre) o minitorneio e a copa. */
  function afterChange(cup, t, wasFinished) {
    var finished = B.isFinished(t.bracket);
    if (finished) {
      t.status = 'finished'; t.finishedAt = Date.now();
      t.result = B.score(t.bracket, cup.scoring, cup.participantIds);
    } else { t.status = 'running'; t.result = null; }
    var wasCup = cup.status;
    App.rescore(cup);
    App.save();
    App.render();
    if (finished && !wasFinished) setTimeout(function () { App.celebrate(cup, t); }, 350);
    else if (!finished && wasFinished) UI.toast('Minitorneio reaberto: os pontos dele saíram do ranking até terminar de novo.');
    if (wasCup === 'finished' && cup.status !== 'finished') UI.toast('A copa voltou a ficar em andamento.');
  }

  function resultsModal(cup, t) {
    var r = t.result || {}, ids = Object.keys(r).sort(function (a, b) { return r[a].place - r[b].place || r[b].total - r[a].total; });
    var cp = App.chaosPoints(cup, t);
    UI.modal(h('div', h('h2', 'Pontos do minitorneio'),
      h('table', { style: { width: '100%', borderCollapse: 'collapse' } },
        h('tr', ['Lugar', 'Guerreiro', 'Colocação', 'Vitórias', 'Cartas', 'Total'].map(function (x) { return h('th', { style: { textAlign: 'left', color: 'var(--gold)', padding: '6px' } }, x); })),
        ids.map(function (id) {
          var x = r[id];
          return h('tr', { style: { borderTop: '1px solid #4b3632' } }, h('td', { style: { padding: '6px' } }, x.place + 'º'),
            h('td', h('div.row', UI.avatar(App.p(id), 'sm'), App.pname(id))), h('td', UI.fmt(x.placePts)),
            h('td', x.wins + ' × ' + UI.fmt(cup.scoring.winBonus) + ' = ' + UI.fmt(x.winPts)), h('td', cp[id] ? App.sinal(cp[id]) : '–'),
            h('td', h('b.flame-text', UI.fmt(Math.round((x.total + (cp[id] || 0)) * 10) / 10))));
        }))));
  }

  /* ======================= palco VS ======================= */
  /* Chance (%) de sair carta nesta partida, conforme o peso dela. Copas antigas só têm a chance única. */
  App.chanceDa = function (cup, br, m) {
    var c = cup.chaos, k = B.matchKind(br, m), v = k === 'gf' ? c.chanceGF : k === 'final' ? c.chanceFinal : c.chance;
    return v != null ? v : c.chance;
  };

  /* O palco fica aberto durante a partida inteira: mostra os dois, a carta do caos e é nele que se marca o vencedor.
   * Carta: no modo manual há o botão de puxar; nos modos "toda partida" e "por chance" ela sai sozinha (a chance é
   * sorteada uma vez só por partida, para reabrir o palco não virar nova tentativa). Depois de sair, a carta fica
   * como etiqueta clicável. ✕ ou Esc saem sem resultado. */
  App.stage = function (cup, t, m) {
    var old = document.querySelector('.stage'); if (old) old.remove();
    var o = B.resolve(t.bracket)[m.id], g = App.g(t.gameId);
    var nivel = B.matchKind(t.bracket, m);   // 'comum' | 'final' | 'gf': quanto drama o palco faz
    var reset = m.b === 'GF' && m.r === 2;
    var ctx = { cup: cup, tour: t, match: m, after: function () { App.render(); cartaEl(); } };
    var carta = h('div.stage-carta');
    function cartaEl() {
      carta.innerHTML = '';
      var lbl = App.chaosLabel(t, m.id);
      if (lbl) carta.appendChild(h('button.ghost.stage-chip', { title: 'Ver a carta desta partida', on: { click: function () { App.showChaos(ctx); } } }, '🎴 ' + lbl));
      else if (cup.chaos.enabled && cup.chaos.mode === 'manual') carta.appendChild(h('button.gold', { on: { click: function () { App.drawCard(ctx); } } }, '🎴 Carta do caos'));
    }
    function fighter(pid, lado) {
      return h('div.fighter' + lado, UI.avatar(App.p(pid), 'xl'), h('div.fname.flame-text', App.pname(pid)),
        h('button.fire.venceu', { on: { click: function () { vitoria(pid); } } }, '🏆 Venceu'));
    }
    var titulo = nivel === 'gf' ? h('div.drama-titulo.flame-text.flame-anim', reset ? 'Final de Reset' : 'Grande Final')
      : nivel === 'final' ? h('div.drama-titulo.flame-text', B.roundName(t.bracket, m)) : null;
    var sub = nivel === 'gf' ? (reset ? 'tudo ou nada' : 'valendo a coroa' + (g ? ' de ' + g.name : '')) : nivel === 'final' ? (g ? g.name : '') : (g ? g.name + ' · ' : '') + B.roundName(t.bracket, m);
    var el = h('div.stage.' + nivel,
      nivel === 'gf' ? h('div.relampago') : null,
      h('button.close.ghost', { title: 'Sair do palco sem resultado (Esc)', on: { click: sair } }, '✕'),
      titulo, sub ? h('div.round', sub) : null,
      h('div.duel', fighter(o.p1, ''),
        h('div.vs-wrap', nivel === 'gf' ? h('div.vs-coroa', '👑') : null, h('div.vsbig.flame-text.flame-anim', 'VS')),
        fighter(o.p2, '.r')),
      carta);
    cartaEl();
    function sair() { el.remove(); document.removeEventListener('keydown', key); }
    function key(e) { if (e.key === 'Escape' && !document.querySelector('.modal-bg')) sair(); }
    function vitoria(pid) {
      var other = pid === o.p1 ? o.p2 : o.p1;
      var score = h('input', { type: 'text', placeholder: 'ex.: 2x1 (opcional)', value: '' });
      var mm = UI.modal(h('form', { on: { submit: function (e) {
          e.preventDefault(); mm.close();
          var sc = score.value.trim();
          if (sc && pid === o.p2) { var p = sc.split(/[x×-]/); if (p.length === 2) sc = p[1].trim() + 'x' + p[0].trim(); }   // placar sempre na ordem p1 x p2
          App.setWinner(cup, t, m, pid, sc || null, sair);
        } } },
        h('h2', 'Vitória de ' + App.pname(pid) + '?'),
        h('div.row', { style: { justifyContent: 'center', margin: '10px 0' } }, UI.avatar(App.p(pid), 'lg'), h('span.flame-text', { style: { fontFamily: 'var(--font-metal)', fontSize: '40px' } }, 'derrota'), UI.avatar(App.p(other), 'lg')),
        h('label', 'Placar (do vencedor primeiro)'), score,
        h('div.row.end', { style: { marginTop: '14px' } }, h('button.ghost', { type: 'button', on: { click: function () { mm.close(); } } }, 'Cancelar'), h('button.fire', { type: 'submit' }, '🔥 Confirmar'))));
      setTimeout(function () { score.focus(); }, 30);
    }
    document.body.appendChild(el);
    document.addEventListener('keydown', key);
    var cx = innerWidth / 2, cy = innerHeight / 2, vez = function (ms, fn) { setTimeout(function () { if (el.isConnected) fn(); }, ms); };
    if (nivel === 'gf') {   // abertura em etapas: escuro, título com relâmpago, guerreiros, VS com tudo
      Sfx.whoosh(1.4); Sfx.fire(2.4);
      vez(150, function () { Sfx.boom(true); Fx.shake(el); });
      vez(1300, function () { Sfx.whoosh(0.6); });
      vez(1850, function () {
        Sfx.boom(true); setTimeout(function () { Sfx.boom(true); }, 160);
        Fx.burst(cx, cy, { count: 240, power: 17, hue: 38 }); Fx.burst(cx, cy, { count: 120, power: 11 });
        Fx.shake(el); Fx.flameWall(3400); Fx.goldRain(4200);
      });
      vez(2500, function () { Sfx.riff(); });
    } else if (nivel === 'final') {
      Sfx.whoosh(0.9);
      vez(150, function () { Sfx.boom(); });
      vez(650, function () { Sfx.boom(true); Sfx.chord(82, 1.4); Fx.burst(cx, cy, { count: 200, power: 15 }); Fx.shake(el); Fx.flameWall(2000); });
    } else {
      Sfx.whoosh(0.6);
      vez(650, function () { Sfx.boom(true); Fx.burst(cx, cy, { count: 160, power: 13 }); Fx.shake(el); });
    }
    if (cup.chaos.enabled && !App.chaosMain(t, m.id)) {
      var tentou = t.chaosTried || (t.chaosTried = []), sai = false;
      if (cup.chaos.mode === 'stage') sai = true;
      else if (cup.chaos.mode === 'chance' && tentou.indexOf(m.id) < 0) {
        tentou.push(m.id); App.save();
        sai = Math.random() * 100 < App.chanceDa(cup, t.bracket, m);
      }
      if (sai) vez(nivel === 'gf' ? 3600 : nivel === 'final' ? 2400 : 1900, function () { App.drawCard(ctx); });
    }
  };

  /* ======================= campeão do minitorneio ======================= */
  App.celebrate = function (cup, t) {
    var champ = B.champion(t.bracket), g = App.g(t.gameId), r = t.result[champ];
    var last = cup.status === 'finished';
    var gf = t.bracket.format === 'double' ? B.resolve(t.bracket)['GF1-0'] : null;
    var comeback = gf && gf.p2 === champ;   // veio da repescagem e venceu a grande final
    var mm = UI.modal(h('div.champion',
      h('div.crown', '👑'),
      h('div.muted', 'CAMPEÃO DE ' + (g ? g.name.toUpperCase() : 'MINITORNEIO')),
      h('div', { style: { margin: '14px 0' } }, UI.avatar(App.p(champ), 'xl')),
      h('div.cname.flame-text.flame-anim', App.pname(champ)),
      h('div.ctitle.flame-text', comeback ? 'COMEBACK DA REPESCAGEM!' : 'HELL YEAH!'),
      comeback ? h('p', 'Perdeu uma vez, voltou pela repescagem e derrubou o invicto da chave superior. Lenda.') : null,
      r ? h('p', '+' + UI.fmt(r.total) + ' pontos (' + UI.fmt(r.placePts) + ' pela colocação, ' + UI.fmt(r.winPts) + ' por ' + r.wins + ' vitórias)' +
        (App.chaosPoints(cup, t)[champ] ? ', ' + App.sinal(App.chaosPoints(cup, t)[champ]) + ' das cartas do caos' : '')) : null,
      h('div.row', { style: { justifyContent: 'center', marginTop: '16px' } },
        h('button.fire.big', { on: { click: function () { mm.close(); App.go('#/ranking/revelar/' + t.id); } } }, last ? '🏆 Ranking final' : '🏆 Revelar o ranking'))), { bare: true });
    Sfx.victory(); Fx.flameWall(2200); setTimeout(function () { Fx.goldRain(3500); Fx.shake(); }, 1500);
  };

  /* ======================= ranking ======================= */
  /* Ranking em texto para o grupo (WhatsApp/Discord) e em CSV para planilha. */
  App.rankingText = function (cup) {
    var st = App.standings(cup), done = App.finishedCount(cup), medal = ['🥇', '🥈', '🥉'];
    var head = '🔥 *' + cup.name.toUpperCase() + '* 🔥\n' + (cup.status === 'finished' ? '🏆 Ranking final' : '⚔ Ranking após ' + done + ' de ' + cup.numTournaments + ' minitorneios');
    var games = cup.tournaments.filter(function (t) { return t.status === 'finished'; }).map(function (t) { var g = App.g(t.gameId); return g ? g.name : '?'; });
    if (games.length) head += '\n🎮 ' + games.join(' · ');
    return head + '\n\n' + st.map(function (r) {
      return (medal[r.pos - 1] || (r.pos + 'º')) + ' ' + App.pname(r.id) + ' — ' + UI.fmt(r.total) + ' pts' + (r.titles ? ' ' + '👑'.repeat(Math.min(5, r.titles)) : '');
    }).join('\n') + (cup.status === 'finished' && st[0] ? '\n\n👑 *' + App.pname(st[0].id) + '* é o GOD GAMER!' : '');
  };
  App.copyRanking = function (cup) {
    var txt = App.rankingText(cup);
    function fallback() { UI.modal(h('div', h('h2', 'Copie o texto'), h('textarea', { rows: 14, style: { width: '100%' }, readOnly: true }, txt))); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { UI.toast('Ranking copiado! É só colar no grupo.'); }, fallback);
    else fallback();
  };
  App.csvRanking = function (cup) {
    var ts = cup.tournaments.filter(function (t) { return t.status === 'finished'; });
    function q(x) { x = String(x); return /[";\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }
    function n(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }   // vírgula decimal (Excel em português)
    var head = ['Posição', 'Guerreiro'];
    ts.forEach(function (t, i) { var g = App.g(t.gameId), nm = (i + 1) + '. ' + (g ? g.name : '?'); head.push(nm + ' (colocação)', nm + ' (vitórias)', nm + ' (pontos)'); });
    head.push('Cartas do caos', 'Ajustes', 'Minitorneios vencidos', 'Vitórias', 'Total');
    var lines = [head.map(q).join(';')];
    App.standings(cup).forEach(function (r) {
      var row = [r.pos, App.pname(r.id)];
      ts.forEach(function (t) { var e = r.byT[t.id]; row.push(e ? e.place : '', e ? e.wins : '', e ? n(e.total) : ''); });
      row.push(n(r.cards), n(r.adj), r.titles, r.wins, n(r.total));
      lines.push(row.map(q).join(';'));
    });
    UI.download(cup.name.replace(/[^\w\-. ]+/g, '').trim().replace(/\s+/g, '-') + '-ranking.csv', '\ufeff' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
  };

  App.route(/^#\/ranking(?:\/revelar\/([\w-]+)|\/copa\/([\w-]+))?$/, function (v, m) {
    var cup = null, t = null;
    if (m[1]) Store.state.cups.forEach(function (c) { var x = App.tour(c, m[1]); if (x) { cup = c; t = x; } });
    else cup = App.cup(m[2]);
    if (!cup) {
      v.appendChild(h('h1.flame-text', 'Ranking'));
      v.appendChild(h('div.empty', 'Nenhuma copa ativa. Veja as anteriores no Hall da Fama.'));
      return;
    }
    var idx = t ? cup.tournaments.indexOf(t) : cup.tournaments.length - 1;
    var cur = App.standings(cup), prev = idx > 0 || t ? App.standings(cup, idx - 1) : null;
    var prevPos = {}; (prev || []).forEach(function (r) { prevPos[r.id] = r.pos; });
    var reveal = !!t;
    var done = App.finishedCount(cup);
    v.appendChild(h('div.row.between',
      h('div', h('h1.flame-text.flame-anim', cup.status === 'finished' ? 'Ranking final' : 'Ranking'),
        h('p.sub', cup.name + ' · ' + done + ' de ' + cup.numTournaments + ' minitorneios')),
      h('div.row',
        h('button', { on: { click: function () { adjustModal(cup); } } }, '± Ajuste manual'),
        h('button.ghost', { title: 'Texto pronto para colar no grupo', on: { click: function () { App.copyRanking(cup); } } }, '📋 Copiar'),
        h('button.ghost', { title: 'Planilha (abre no Excel / LibreOffice)', on: { click: function () { App.csvRanking(cup); } } }, '📊 Planilha'),
        cup.status === 'finished' ? h('button.gold', { on: { click: function () { App.coronation(cup); } } }, '👑 Coroação') : null,
        h('button.fire', { on: { click: function () { App.go('#/copa'); } } }, cup.status === 'finished' ? 'Ver a copa' : 'Seguir para a próxima ⚔'))));
    var maxT = Math.max(1, cur[0] ? cur[0].total : 1), live = t ? null : App.livePoints(cup);
    var listEl = h('div.rank-list');
    var rows = cur.map(function (r) {
      var p = App.p(r.id), gained = t && r.byT[t.id] ? r.byT[t.id].total : null;
      var mv = prev ? (prevPos[r.id] || cur.length) - r.pos : 0;
      var bar = h('div.bar', { style: { width: '0%' } });
      var row = h('div.rank-row.p' + r.pos, { style: { cursor: 'pointer' }, title: 'Ver perfil', on: { click: function () { App.profile(r.id); } } },
        h('div.pos', r.pos + 'º'), UI.avatar(p),
        h('div.who', h('div.name', App.pname(r.id), r.titles ? ' ' + '👑'.repeat(Math.min(r.titles, 5)) : ''),
          h('div.bd', cup.tournaments.filter(function (x) { return x.status === 'finished'; }).map(function (x) {
            var e = r.byT[x.id], gg = App.g(x.gameId);
            return h('span.b', { title: gg ? gg.name : '' }, (gg ? gg.name.slice(0, 14) : '?') + ': ' + (e ? UI.fmt(e.total) + ' (' + e.place + 'º)' : '–'));
          }), r.cards ? h('span.b', { title: 'Pontos de cartas do caos (Pacto Sombrio, Profecia...)' }, 'cartas: ' + (r.cards > 0 ? '+' : '') + UI.fmt(r.cards)) : null,
          r.adj ? h('span.b', 'ajustes: ' + (r.adj > 0 ? '+' : '') + UI.fmt(r.adj)) : null)),
        h('div.delta' + (mv > 0 ? '.up' : mv < 0 ? '.down' : ''), gained !== null ? '+' + UI.fmt(gained) + ' pts' : '', h('br'), mv > 0 ? '▲ ' + mv : mv < 0 ? '▼ ' + (-mv) : '',
          live && live.pts[r.id] ? h('div.badge', { title: 'Vitórias e cartas do caos no minitorneio em andamento: já garantidas, entram no total quando ele terminar' }, '⚡ ' + (live.pts[r.id] > 0 ? '+' : '') + UI.fmt(live.pts[r.id]) + ' ao vivo') : null),
        h('div.total.flame-text', UI.fmt(r.total)), bar);
      row._bar = bar; row._w = Math.max(2, r.total / maxT * 100);
      return row;
    });
    v.appendChild(listEl);
    if (live && Object.keys(live.pts).length) {
      var lg = App.g(live.tour.gameId);
      v.insertBefore(h('p.small.muted', '⚡ Ao vivo: vitórias (e cartas do caos) já garantidas em ' + (lg ? lg.name : 'o minitorneio atual') + '. Os pontos de colocação entram quando ele terminar.'), listEl);
    }
    if (!done) {
      if (live && Object.keys(live.pts).length) {   // nada encerrado ainda: ordena pelas vitórias ao vivo, sem posição oficial
        var idx2 = cur.map(function (r, i) { return i; }).sort(function (a, b) { return (live.pts[cur[b].id] || 0) - (live.pts[cur[a].id] || 0); });
        idx2.forEach(function (i) { rows[i].querySelector('.pos').textContent = '–'; rows[i]._bar.style.width = '2%'; listEl.appendChild(rows[i]); });
        return;
      }
      listEl.appendChild(h('div.empty', 'Ninguém pontuou ainda. Que comecem os jogos!')); return;
    }
    if (reveal && !Store.state.settings.reduced) {
      // revelação de baixo para cima, o líder por último
      rows.forEach(function (row) { row.style.visibility = 'hidden'; listEl.appendChild(row); });
      var i = rows.length - 1;
      (function next() {
        if (i < 0) return;
        var row = rows[i];
        row.style.visibility = ''; row.classList.add('enter'); row._bar.style.width = row._w + '%';
        if (i === 0) { Sfx.riff(); Fx.burstAt(row, { count: 220, power: 14 }); Fx.goldRain(2500); if (cup.status === 'finished') setTimeout(function () { App.coronation(cup); }, 2600); }
        else { Sfx.boom(i < 3); Fx.burstAt(row, { count: i < 3 ? 90 : 40, power: i < 3 ? 10 : 6 }); }
        i--;
        setTimeout(next, i < 2 ? 1400 : 650);
      })();
    } else {
      rows.forEach(function (row) { listEl.appendChild(row); setTimeout(function () { row._bar.style.width = row._w + '%'; }, 50); });
    }
    if ((cup.adjustments || []).length) {
      v.appendChild(h('div.panel', { style: { marginTop: '20px' } }, h('h3', 'Ajustes de pontos'),
        cup.adjustments.map(function (a) {
          return h('div.row', { style: { margin: '4px 0' } }, h('b', { style: { width: '60px', color: a.points >= 0 ? 'var(--ok)' : '#ff5a6a' } }, (a.points > 0 ? '+' : '') + UI.fmt(a.points)),
            UI.avatar(App.p(a.pid), 'sm'), h('span', App.pname(a.pid)), h('span.muted', '— ' + (a.reason || 'sem motivo')), h('span.spacer'),
            h('button.tiny.ghost', { on: { click: function () { cup.adjustments.splice(cup.adjustments.indexOf(a), 1); App.rescore(cup); App.save(); App.render(); } } }, 'remover'));
        })));
    }
  });

  function adjustModal(cup) {
    var who = h('select', cup.participantIds.map(function (id) { return h('option', { value: id }, App.pname(id)); }));
    var amt = h('input', { type: 'number', step: 0.5, value: 1 });
    var why = h('input', { type: 'text', placeholder: 'Motivo (ex.: carta do caos, punição, aposta...)' });
    var m = UI.modal(h('form', { on: { submit: function (e) {
        e.preventDefault(); var n = Number(amt.value) || 0; if (!n) return;
        cup.adjustments.push({ id: Store.uid('a'), pid: who.value, points: n, reason: why.value.trim(), tIndex: App.finishedCount(cup) - 1, at: Date.now() });
        App.rescore(cup); App.save(); m.close(); Sfx.boom(); App.render();
      } } },
      h('h2', 'Ajuste manual de pontos'), h('label', 'Guerreiro'), who, h('label', 'Pontos (negativo para tirar)'), amt, h('label', 'Motivo'), why,
      h('div.row.end', { style: { marginTop: '14px' } }, h('button.ghost', { type: 'button', on: { click: function () { m.close(); } } }, 'Cancelar'), h('button.fire', { type: 'submit' }, 'Aplicar'))));
  }

  /* ======================= coroação do God Gamer ======================= */
  App.coronation = function (cup) {
    var st = App.standings(cup), top = st.slice(0, 3), champ = st[0];
    if (!champ) return;
    var podium = h('div.row', { style: { justifyContent: 'center', alignItems: 'flex-end', gap: '30px', marginTop: '18px' } },
      [top[1], top[0], top[2]].map(function (r, i) {
        if (!r) return null;
        var hgt = i === 1 ? 110 : i === 0 ? 80 : 60;
        return h('div.center', UI.avatar(App.p(r.id), i === 1 ? 'lg' : ''), h('div', { style: { fontFamily: 'var(--font-head)', fontWeight: 900, margin: '6px 0' } }, App.pname(r.id)),
          h('div', { style: { height: hgt + 'px', width: '110px', background: 'linear-gradient(180deg, var(--gold), var(--gold2))', borderRadius: '8px 8px 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-title)', fontSize: '50px', color: '#2a1600' } }, r.pos + 'º'),
          h('div.small', UI.fmt(r.total) + ' pts'));
      }));
    var m = UI.modal(h('div.champion',
      h('div.crown', '👑'),
      h('div.ctitle.flame-text.flame-anim', 'GOD GAMER DA TEMPORADA'),
      h('div', { style: { margin: '10px 0' } }, UI.avatar(App.p(champ.id), 'xl')),
      h('div.cname.flame-text.flame-anim', App.pname(champ.id)),
      h('p', cup.name + ' · ' + UI.fmt(champ.total) + ' pontos · ' + champ.titles + ' minitorneio(s) vencido(s)'),
      podium,
      h('div.row', { style: { justifyContent: 'center', marginTop: '20px' } }, h('button.ghost', { title: 'Guarda um arquivo com tudo, para nunca perder esta copa', on: { click: function () { App.backup(); UI.toast('Backup salvo na pasta de downloads.'); } } }, '⬇ Guardar backup'),
        h('button.fire', { on: { click: function () { m.close(); } } }, 'Glória eterna! 🤘'))), { bare: true });
    Sfx.victory(); setTimeout(Sfx.riff, 2600); Fx.flameWall(3000); Fx.goldRain(6000); setTimeout(function () { Fx.shake(); }, 1500);
  };

  /* ======================= Hall da Fama ======================= */
  App.route(/^#\/historico$/, function (v) {
    var s = Store.state;
    v.appendChild(h('h1.flame-text', 'Hall da Fama'));
    v.appendChild(h('p.sub', 'Todas as copas, seus campeões e o placar eterno de títulos.'));
    if (!s.cups.length) { v.appendChild(h('div.empty', 'Nenhuma copa ainda.')); return; }
    var all = {};
    s.cups.forEach(function (c) {
      var st = App.standings(c);
      c.participantIds.forEach(function (id) { all[id] = all[id] || { id: id, cups: 0, gg: 0, mini: 0, podiums: 0, pts: 0 }; all[id].cups++; });
      st.forEach(function (r) { var a = all[r.id]; if (!a) return; a.mini += r.titles; a.pts += r.total; if (c.status === 'finished' && r.pos <= 3) a.podiums++; });
      if (c.status === 'finished' && c.championId && all[c.championId]) all[c.championId].gg++;
    });
    var eternal = Object.keys(all).map(function (k) { return all[k]; }).sort(function (a, b) { return b.gg - a.gg || b.mini - a.mini || b.podiums - a.podiums || b.pts - a.pts; });
    v.appendChild(h('div.panel', h('h3', 'Placar eterno'),
      h('table', { style: { width: '100%', borderCollapse: 'collapse' } },
        h('tr', ['', 'Guerreiro', '👑 God Gamer', '🏅 Minitorneios', 'Pódios', 'Copas', 'Pontos'].map(function (x) { return h('th', { style: { textAlign: 'left', color: 'var(--gold)', padding: '6px' } }, x); })),
        eternal.map(function (a, i) {
          return h('tr', { style: { borderTop: '1px solid #4b3632' } }, h('td', { style: { padding: '6px', fontFamily: 'var(--font-title)', fontSize: '22px' } }, (i + 1) + 'º'),
            h('td', h('div.row', UI.avatar(App.p(a.id), 'sm'), App.pname(a.id))), h('td', String(a.gg)), h('td', String(a.mini)), h('td', String(a.podiums)), h('td', String(a.cups)), h('td', UI.fmt(a.pts)));
        }))));
    v.appendChild(h('div', { style: { height: '18px' } }));
    v.appendChild(h('div.hall', s.cups.slice().reverse().map(function (c) {
      var st = App.standings(c), ch = c.championId || (st[0] && App.finishedCount(c) ? st[0].id : null);
      return h('div.panel.tile', { on: { click: function () { App.go('#/copa/ver/' + c.id); } } },
        h('h3', c.name), h('div.small.muted', new Date(c.createdAt).toLocaleDateString('pt-BR') + ' · ' + (c.status === 'finished' ? 'encerrada' : 'em andamento')),
        ch ? h('div.row', { style: { marginTop: '10px' } }, UI.avatar(App.p(ch)), h('div', h('div.small.muted', c.status === 'finished' ? 'God Gamer' : 'Líder'), h('b.flame-text', { style: { fontSize: '24px' } }, App.pname(ch)))) : null,
        h('div.small.muted', { style: { marginTop: '8px' } }, c.tournaments.map(function (t) { var g = App.g(t.gameId); return g ? g.name : '?'; }).join(' · ')),
        h('div.row.end', h('button.tiny.danger', { on: { click: function (e) {
          e.stopPropagation();
          UI.confirm('Apagar ' + c.name + '?', 'A copa sai do histórico para sempre.', 'Apagar', true).then(function (ok) {
            if (!ok) return; s.cups.splice(s.cups.indexOf(c), 1); if (s.activeCupId === c.id) s.activeCupId = null; App.save(); App.render();
          });
        } } }, 'apagar')));
    })));
  });
})(window);
