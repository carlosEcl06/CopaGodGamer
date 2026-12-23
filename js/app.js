/* Copa God Gamer — núcleo: rotas, cabeçalho, salão (início), configurações e cálculo do ranking. */
(function (root) {
  'use strict';
  var h = UI.h, B = root.Bracket;
  var App = root.App = { views: {} };

  App.st = function () { return Store.state; };
  App.p = function (id) { return Store.state.participants.find(function (x) { return x.id === id; }); };
  App.g = function (id) { return Store.state.games.find(function (x) { return x.id === id; }); };
  App.card = function (id) { return Store.state.cards.find(function (x) { return x.id === id; }); };
  App.cup = function (id) {
    var s = Store.state; id = id || s.activeCupId;
    return s.cups.find(function (c) { return c.id === id; }) || null;
  };
  App.tour = function (cup, tid) { return (cup.tournaments || []).find(function (t) { return t.id === tid; }); };
  App.pname = function (id) { var p = App.p(id); return p ? p.name : '???'; };
  App.go = function (hash) { if (location.hash === hash) render(); else location.hash = hash; };
  App.save = function () { Store.save(); };

  /* Tabelas de pontos prontas. n = participantes. */
  App.presets = {
    linear: { name: 'Decrescente (N … 1)', make: function (n) { return B.linearTable(n); } },
    linear0: { name: 'Decrescente até zero (N-1 … 0)', make: function (n) { return B.linearTable(n).map(function (x) { return x - 1; }); } },
    podio: { name: 'Pódio turbinado', make: function (n) {
      var base = [10, 7, 5, 4, 3, 2, 1], t = [];
      for (var i = 0; i < n; i++) t.push(i < base.length ? base[i] : 0);
      return t;
    } },
    dobro: { name: 'Dobro no topo (2N, …)', make: function (n) { return B.linearTable(n).map(function (x, i) { return i === 0 ? x * 2 : x; }); } }
  };

  App.backup = function () {
    Store.state.settings.lastBackup = Date.now(); Store.save();
    UI.download('copa-god-gamer-' + new Date().toISOString().slice(0, 10) + '.json', Store.exportJSON());
  };

  /* Ranking da copa até (e incluindo) o torneio de índice `upto` (todos, se omitido). */
  App.standings = function (cup, upto) {
    var rows = {};
    cup.participantIds.forEach(function (id) { rows[id] = { id: id, total: 0, byT: {}, titles: 0, wins: 0, adj: 0, cards: 0, places: [] }; });
    (cup.tournaments || []).forEach(function (t, i) {
      if (upto !== undefined && i > upto) return;
      if (t.status !== 'finished' || !t.result) return;
      Object.keys(t.result).forEach(function (pid) {
        var r = rows[pid]; if (!r) return;
        var x = t.result[pid];
        r.total += x.total; r.byT[t.id] = x; r.wins += x.wins; r.places.push(x.place);
        if (x.place === 1) r.titles++;
      });
      var cp = App.chaosPoints(cup, t);   // cartas do caos com pontos (Pacto Sombrio, Profecia, Ira dos Deuses...)
      Object.keys(cp).forEach(function (pid) { var r = rows[pid]; if (r) { r.total += cp[pid]; r.cards += cp[pid]; } });
    });
    (cup.adjustments || []).forEach(function (a) {
      if (upto !== undefined && a.tIndex !== undefined && a.tIndex > upto) return;
      var r = rows[a.pid]; if (!r) return;
      r.total += Number(a.points) || 0; r.adj += Number(a.points) || 0;
    });
    var list = Object.keys(rows).map(function (k) { var r = rows[k]; r.total = Math.round(r.total * 10) / 10; return r; });
    list.sort(function (a, b) {
      return (b.total - a.total) || (b.titles - a.titles) || (b.wins - a.wins) ||
             (avg(a.places) - avg(b.places)) || App.pname(a.id).localeCompare(App.pname(b.id));
    });
    var pos = 0, last = null;
    list.forEach(function (r, i) { if (!last || r.total !== last.total || r.titles !== last.titles || r.wins !== last.wins) pos = i + 1; r.pos = pos; last = r; });
    return list;
  };
  function avg(a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : 99; }

  /* Pontos já garantidos no minitorneio em andamento: as vitórias (bônus por vitória) e as cartas do caos das partidas
   * já decididas. A colocação entra no fim. */
  App.livePoints = function (cup) {
    var t = (cup.tournaments || []).filter(function (x) { return x.status === 'running' && x.bracket; }).slice(-1)[0];
    if (!t) return null;
    var w = root.Bracket.wins(t.bracket), bonus = Number(cup.scoring.winBonus) || 0, out = {};
    Object.keys(w).forEach(function (id) { if (w[id]) out[id] = w[id] * bonus; });
    var cp = App.chaosPoints(cup, t);
    Object.keys(cp).forEach(function (id) { out[id] = Math.round(((out[id] || 0) + cp[id]) * 10) / 10; if (!out[id]) delete out[id]; });
    return { tour: t, pts: out };
  };
  App.finishedCount = function (cup) { return (cup.tournaments || []).filter(function (t) { return t.status === 'finished'; }).length; };

  /* ---------------- shell ---------------- */
  var NAV = [
    ['#/', 'Salão'], ['#/copa', 'Copa'], ['#/ranking', 'Ranking'], ['#/guerreiros', 'Guerreiros'],
    ['#/jogos', 'Jogos'], ['#/cartas', 'Cartas'], ['#/historico', 'Hall da Fama'], ['#/estatisticas', 'Estatísticas'], ['#/roleta', 'Roleta'], ['#/config', 'Ajustes']
  ];
  function shell() {
    var app = document.getElementById('app');
    UI.clear(app);
    var logo = h('div.logo', { on: { click: function () { App.go('#/'); } } }, h('span.flame-text.flame-anim', 'Copa God Gamer'));
    var nav = h('nav.main', NAV.map(function (n) { return h('a', { href: n[0], 'data-r': n[0] }, n[1]); }));
    var tools = h('div.top-tools',
      h('button.icon.ghost', { title: 'Som liga/desliga', on: { click: toggleSound }, id: 'sndbtn' }, Store.state.settings.sfx ? '🔊' : '🔇'),
      h('button.icon.ghost', { title: 'Tela cheia', on: { click: function () {
        if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {});
      } } }, '⛶'));
    app.appendChild(h('header.top', logo, nav, tools));
    app.appendChild(h('main#view'));
  }
  function toggleSound() {
    var s = Store.state.settings; s.sfx = !s.sfx; Sfx.setEnabled(s.sfx); App.save();
    document.getElementById('sndbtn').textContent = s.sfx ? '🔊' : '🔇';
    if (s.sfx) Sfx.click();
  }

  var routes = [];
  App.route = function (re, fn) { routes.push([re, fn]); };

  function render() {
    var hash = location.hash || '#/';
    document.querySelectorAll('nav.main a').forEach(function (a) {
      var r = a.getAttribute('data-r');
      a.classList.toggle('on', r === '#/' ? hash === '#/' : hash.indexOf(r) === 0 || (r === '#/copa' && hash.indexOf('#/torneio') === 0));
    });
    var view = UI.clear(document.getElementById('view'));
    document.body.classList.toggle('telao', hash.indexOf('#/telao') === 0);
    for (var i = 0; i < routes.length; i++) {
      var m = hash.match(routes[i][0]);
      if (m) {
        try { routes[i][1](view, m); }
        catch (e) { falhou(view, e); }
        scrollTo(0, 0); return;
      }
    }
    view.appendChild(h('div.empty', 'Página não encontrada.'));
  }
  App.render = render;

  /* Se uma tela quebrar, mostra o erro no lugar de uma página vazia (e o repassa, para o console e os testes). */
  function falhou(view, e) {
    view.appendChild(h('div.panel', { style: { marginTop: '18px', borderColor: 'var(--blood, #a11)' } },
      h('h3', '💀 Algo deu errado ao desenhar esta tela'),
      h('p', 'Se o app acabou de ser atualizado, o navegador pode estar usando arquivos velhos guardados: recarregue com Ctrl+Shift+R. Os dados da copa não foram afetados.'),
      h('pre.small.muted', { style: { whiteSpace: 'pre-wrap' } }, String(e && e.message || e)),
      h('button.fire', { on: { click: function () { location.reload(); } } }, '↻ Recarregar')));
    setTimeout(function () { throw e; }, 0);
  }

  /* ---------------- salão ---------------- */
  App.route(/^#\/?$/, function (v) {
    var s = Store.state, cup = App.cup();
    v.appendChild(h('div.hero',
      h('h1.flame-text.flame-anim', 'COPA GOD GAMER'),
      h('div.tag', '⚔  Onde lendas são forjadas no fogo  ⚔')));
    v.appendChild(h('div.rune-line'));
    var stats = h('div.grid', { style: { gridTemplateColumns: 'repeat(4, 1fr)' } },
      stat(s.participants.length, 'guerreiros'), stat(s.games.length, 'jogos no arsenal'),
      stat(s.cards.filter(function (c) { return c.active; }).length, 'cartas do caos'),
      stat(s.cups.filter(function (c) { return c.status === 'finished'; }).length, 'copas encerradas'));
    v.appendChild(h('div.panel', stats));
    v.appendChild(h('div', { style: { height: '20px' } }));

    if (cup) {
      var done = App.finishedCount(cup), st = App.standings(cup), lead = st[0];
      v.appendChild(h('div.panel.center',
        h('h2', cup.name),
        h('p.muted', cup.status === 'finished' ? 'Copa encerrada!' : 'Minitorneio ' + Math.min(done + 1, cup.numTournaments) + ' de ' + cup.numTournaments),
        lead && done ? h('div.row', { style: { justifyContent: 'center', margin: '10px 0' } }, UI.avatar(App.p(lead.id)),
          h('div', h('div.small.muted', cup.status === 'finished' ? 'GOD GAMER DA TEMPORADA' : 'Líder atual'), h('div.entity', h('span.name.flame-text', App.pname(lead.id)), h('span.badge.gold', UI.fmt(lead.total) + ' pts')))) : null,
        h('div.row', { style: { justifyContent: 'center', marginTop: '12px' } },
          h('button.fire.big', { on: { click: function () { Sfx.click(); App.go('#/copa'); } } }, cup.status === 'finished' ? 'Ver a copa' : '⚔ Continuar a copa'),
          h('button.gold', { on: { click: function () { App.go('#/ranking'); } } }, '🏆 Ranking'))));
    } else {
      var ready = s.participants.length >= 2 && s.games.length >= 1;
      v.appendChild(h('div.panel.center',
        h('h2', 'Nenhuma copa em andamento'),
        h('p.muted', ready ? 'Tudo pronto para acender a fogueira.' : 'Antes de tudo: cadastre os guerreiros (pelo menos 2) e os jogos do sorteio.'),
        h('div.row', { style: { justifyContent: 'center' } },
          !s.participants.length ? h('button.gold', { on: { click: function () { App.go('#/guerreiros'); } } }, '+ Guerreiros') : null,
          !s.games.length ? h('button.gold', { on: { click: function () { App.go('#/jogos'); } } }, '+ Jogos') : null,
          h('button.fire.big', { disabled: !ready, on: { click: function () { Sfx.click(); App.go('#/copa/nova'); } } }, '🔥 Nova copa'))));
    }
    if (!s.participants.length && !s.games.length) {
      v.appendChild(h('div.row', { style: { justifyContent: 'center', marginTop: '16px' } },
        h('button.ghost', { on: { click: function () { App.demo(); } } }, 'Carregar dados de exemplo para testar')));
    }
    // último God Gamer coroado
    var last = s.cups.filter(function (c) { return c.status === 'finished' && c.championId && App.p(c.championId); }).slice(-1)[0];
    if (last && last !== cup) {
      v.appendChild(h('div', { style: { height: '20px' } }));
      v.appendChild(h('div.panel.center', h('div.small.muted', '👑 ÚLTIMO GOD GAMER · ' + last.name.toUpperCase()),
        h('div.row', { style: { justifyContent: 'center', marginTop: '8px' } }, UI.avatar(App.p(last.championId), 'lg'),
          h('div.flame-text', { style: { fontFamily: 'var(--font-title)', fontSize: '52px' } }, App.pname(last.championId)))));
    }
    // como funciona
    var steps = [['🛡', 'Guerreiros', 'Cadastre quem vai jogar, com foto.', '#/guerreiros'], ['🎮', 'Jogos', 'Monte o arsenal que vai para a roleta.', '#/jogos'],
      ['🎡', 'Copa', 'Escolha quantos minitorneios e a pontuação. A roda sorteia os jogos, um por vez.', '#/copa'],
      ['⚔', 'Batalhas', 'Chave com repescagem, cartas do caos e ranking ao fim de cada minitorneio.', '#/ranking']];
    v.appendChild(h('div', { style: { height: '20px' } }));
    v.appendChild(h('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' } }, steps.map(function (x, i) {
      return h('div.panel.tile', { on: { click: function () { App.go(x[3]); } } },
        h('div.row', h('span', { style: { fontSize: '34px' } }, x[0]), h('div', h('div.small.muted', 'PASSO ' + (i + 1)), h('h3', { style: { margin: 0 } }, x[1]))),
        h('p.small.muted', { style: { marginBottom: 0 } }, x[2]));
    })));
  });
  function stat(n, l) { return h('div.stat', h('div.n.flame-text', String(n)), h('div.l', l)); }

  /* Dados de exemplo (para conhecer o app). */
  App.demo = function () {
    var s = Store.state, colors = ['#ff5a1f', '#4fa3ff', '#c25bff', '#6fdc6a', '#f4c25b', '#ff4f8a', '#22d3c5', '#e0e0e0'];
    ['Arthas', 'Valquíria', 'Ragnar', 'Morgana', 'Beowulf', 'Lilith', 'Thorin', 'Selene'].forEach(function (n, i) {
      s.participants.push({ id: Store.uid('p'), name: n, nick: '', photo: null, color: colors[i] });
    });
    ['Jogo de Luta', 'Corrida de Kart', 'Futebol', 'Party Game', 'Tiro Arena', 'Ritmo'].forEach(function (n) {
      s.games.push({ id: Store.uid('g'), name: n, cover: null, notes: '' });
    });
    App.save(); UI.toast('Exemplo carregado: 8 guerreiros e 6 jogos.'); render();
  };

  /* ---------------- ajustes ---------------- */
  App.route(/^#\/config$/, function (v) {
    var s = Store.state;
    v.appendChild(h('h1.flame-text', 'Ajustes'));
    var vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.settings.volume,
      on: { input: function () { s.settings.volume = Number(vol.value); Sfx.setVolume(s.settings.volume); App.save(); }, change: function () { Sfx.boom(); } } });
    var w = s.settings.rarityWeights;
    function weight(k, label) {
      var i = h('input', { type: 'number', min: 0, value: w[k], on: { change: function () { w[k] = Math.max(0, Number(i.value) || 0); App.save(); } } });
      return h('div', h('label', label), i);
    }
    v.appendChild(h('div.grid.g2',
      h('div.panel',
        h('h3', 'Som e efeitos'),
        h('label.check', h('input', { type: 'checkbox', checked: s.settings.sfx, on: { change: function (e) { s.settings.sfx = e.target.checked; Sfx.setEnabled(s.settings.sfx); App.save(); } } }), 'Efeitos sonoros'),
        h('label', 'Volume'), vol,
        h('label.check', h('input', { type: 'checkbox', checked: s.settings.reduced, on: { change: function (e) { s.settings.reduced = e.target.checked; Fx.setReduced(s.settings.reduced); App.save(); } } }), 'Reduzir animações (PC fraco ou quem enjoa)'),
        h('div.row', { style: { marginTop: '10px' } },
          h('button', { on: { click: function () { Sfx.riff(); Fx.flameWall(1200); } } }, 'Testar 🤘'))),
      h('div.panel',
        h('h3', 'Raridade das cartas do caos'),
        h('p.small.muted', 'Peso de cada raridade no sorteio (quanto maior, mais frequente).'),
        h('div.row', weight('comum', 'Comum'), weight('rara', 'Rara'), weight('epica', 'Épica'), weight('lendaria', 'Lendária'))),
      h('div.panel',
        h('h3', 'Backup'),
        h('p.small.muted', 'Tudo fica salvo neste navegador. Exporte um arquivo para guardar ou levar para outro PC (vai com as fotos).'),
        h('p.small', s.settings.lastBackup ? 'Último backup: ' + new Date(s.settings.lastBackup).toLocaleString('pt-BR') : '⚠ Nenhum backup exportado ainda.'),
        h('div.row',
          h('button.gold', { on: { click: function () { App.backup(); App.render(); } } }, '⬇ Exportar'),
          h('button', { on: { click: importFile } }, '⬆ Importar'))),
      h('div.panel',
        h('h3', 'Zona de perigo'),
        h('p.small.muted', 'Apaga tudo deste navegador (exporte antes!).'),
        h('button.danger', { on: { click: function () {
          UI.confirm('Apagar tudo?', 'Guerreiros, jogos, cartas e todas as copas serão apagados deste navegador.', 'Apagar tudo', true)
            .then(function (ok) { if (ok) Store.reset().then(function () { UI.toast('Tudo apagado.'); App.go('#/'); }); });
        } } }, 'Apagar todos os dados'))));
  });
  function importFile() {
    var i = h('input', { type: 'file', accept: '.json,application/json' });
    i.addEventListener('change', function () {
      var f = i.files[0]; if (!f) return;
      f.text().then(function (t) {
        return UI.confirm('Importar backup?', 'Os dados atuais deste navegador serão substituídos pelos do arquivo.', 'Importar')
          .then(function (ok) { if (ok) return Store.importJSON(t).then(function () { applySettings(); UI.toast('Backup importado!'); App.go('#/'); }); });
      }).catch(function (e) { UI.toast('Falhou: ' + e.message); Sfx.error(); });
    });
    i.click();
  }
  function applySettings() {
    var s = Store.state.settings;
    Sfx.setEnabled(s.sfx); Sfx.setVolume(s.volume); Fx.setReduced(s.reduced);
  }

  /* ---------------- início ---------------- */
  App.start = function () {
    Fx.embers(document.getElementById('embers'));
    Fx.init(document.getElementById('fx'));
    document.addEventListener('pointerdown', function () { Sfx.unlock(); }, { once: true });
    Store.load().then(function () {
      applySettings();
      if (root.__antesDeDesenhar) root.__antesDeDesenhar();   // usado só pela página de testes
      shell();
      addEventListener('hashchange', render);
      render();
    });
    addEventListener('beforeunload', function () { Store.flushPending(); });   // só se houver mudança ainda não gravada
    Store.onRemote(function () {
      applySettings(); render();
      if ((location.hash || '').indexOf('#/telao') !== 0) UI.toast('Atualizado com o que foi feito em outra janela.');   // o telão se atualiza calado
    });
  };
})(window);
