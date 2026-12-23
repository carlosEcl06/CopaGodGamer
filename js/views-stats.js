/* Copa God Gamer — estatísticas de todas as copas: confronto direto, rivalidades, recordes e perfil de cada guerreiro. */
(function (root) {
  'use strict';
  var h = UI.h, App = root.App, B = root.Bracket;

  /* Todas as partidas decididas (sem BYE) de todas as copas. */
  App.allMatches = function () {
    var out = [];
    Store.state.cups.forEach(function (c) {
      (c.tournaments || []).forEach(function (t) {
        if (!t.bracket) return;
        var res = B.resolve(t.bracket);
        t.bracket.matches.forEach(function (m) {
          var o = res[m.id];
          if (o.state === 'done') out.push({ cup: c, t: t, m: m, w: o.winner, l: o.loser, lower: m.b === 'L', final: m.b === 'GF' });
        });
      });
    });
    return out;
  };

  function h2hTable(ms) {
    var t = {};
    ms.forEach(function (x) { t[x.w] = t[x.w] || {}; t[x.w][x.l] = (t[x.w][x.l] || 0) + 1; });
    return function (a, b) { return (t[a] && t[a][b]) || 0; };
  }

  App.statsFor = function (pid) {
    var ms = App.allMatches(), s = { w: 0, l: 0, lowerW: 0, finals: 0, beat: {}, lostTo: {}, games: {}, cups: 0, gg: 0, mini: 0, best: null, places: [] };
    ms.forEach(function (x) {
      if (x.w === pid) { s.w++; if (x.lower) s.lowerW++; if (x.final) s.finals++; s.beat[x.l] = (s.beat[x.l] || 0) + 1; }
      if (x.l === pid) { s.l++; s.lostTo[x.w] = (s.lostTo[x.w] || 0) + 1; }
    });
    Store.state.cups.forEach(function (c) {
      if (c.participantIds.indexOf(pid) < 0) return;
      s.cups++;
      if (c.status === 'finished' && c.championId === pid) s.gg++;
      (c.tournaments || []).forEach(function (t) {
        var r = t.result && t.result[pid];
        if (!r) return;
        s.places.push(r.place);
        if (r.place === 1) s.mini++;
        s.games[t.gameId] = (s.games[t.gameId] || 0) + r.total;
        if (s.best === null || r.place < s.best) s.best = r.place;
      });
    });
    function top(o) { var k = Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0]; return k ? [k, o[k]] : null; }
    s.freg = top(s.beat); s.nemesis = top(s.lostTo); s.fav = top(s.games);
    s.rate = s.w + s.l ? Math.round(s.w / (s.w + s.l) * 100) : 0;
    s.avg = s.places.length ? s.places.reduce(function (a, b) { return a + b; }, 0) / s.places.length : null;
    return s;
  };

  App.profile = function (pid) {
    var p = App.p(pid), s = App.statsFor(pid);
    if (!p) return;
    function box(n, l) { return h('div.stat', h('div.n.flame-text', { style: { fontSize: '42px' } }, String(n)), h('div.l', l)); }
    UI.modal(h('div',
      h('div.row', UI.avatar(p, 'lg'), h('div', h('h2', { style: { marginBottom: '2px' } }, p.name), p.nick ? h('div.muted', '"' + p.nick + '"') : null,
        s.gg ? h('div.badge.gold', '👑 God Gamer ×' + s.gg) : null)),
      h('div.rune-line'),
      h('div.grid.g4', box(s.gg, 'God Gamer'), box(s.mini, 'minitorneios'), box(s.w + '-' + s.l, 'vitórias-derrotas'), box(s.rate + '%', 'aproveitamento'),
        box(s.lowerW, 'vitórias na repescagem'), box(s.finals, 'finais vencidas'), box(s.avg ? UI.fmt(s.avg) + 'º' : '–', 'colocação média'), box(s.cups, 'copas')),
      h('div.rune-line'),
      h('div.grid.g3',
        h('div', h('h3', '😈 Carrasco'), s.nemesis ? h('div.row', UI.avatar(App.p(s.nemesis[0]), 'sm'), App.pname(s.nemesis[0]), h('span.muted', '(' + s.nemesis[1] + ' derrotas)')) : h('p.muted', 'ninguém ainda')),
        h('div', h('h3', '🍗 Freguês'), s.freg ? h('div.row', UI.avatar(App.p(s.freg[0]), 'sm'), App.pname(s.freg[0]), h('span.muted', '(' + s.freg[1] + ' vitórias)')) : h('p.muted', 'ninguém ainda')),
        h('div', h('h3', '🎮 Jogo forte'), s.fav && App.g(s.fav[0]) ? h('div', App.g(s.fav[0]).name, h('span.muted', ' (' + UI.fmt(s.fav[1]) + ' pts)')) : h('p.muted', '–')))), { wide: true });
  };

  App.route(/^#\/estatisticas$/, function (v) {
    var s = Store.state, ms = App.allMatches(), vs = h2hTable(ms);
    v.appendChild(h('h1.flame-text', 'Estatísticas'));
    v.appendChild(h('p.sub', 'Somando todas as copas. Clique num guerreiro para ver o perfil.'));
    if (!ms.length) { v.appendChild(h('div.empty', 'Ainda não há partidas decididas.')); return; }
    var ids = s.participants.map(function (p) { return p.id; }).filter(function (id) { return ms.some(function (x) { return x.w === id || x.l === id; }); });
    var st = {}; ids.forEach(function (id) { st[id] = App.statsFor(id); });
    function rec(title, key, fmt, min) {
      var best = ids.filter(function (id) { return !min || (st[id].w + st[id].l) >= min; }).sort(function (a, b) { return key(st[b]) - key(st[a]); })[0];
      if (!best || !key(st[best])) return null;
      return h('div.panel.tile', { on: { click: function () { App.profile(best); } } }, h('div.small.muted', title),
        h('div.row', { style: { marginTop: '6px' } }, UI.avatar(App.p(best)), h('div', h('b', App.pname(best)), h('div.flame-text', { style: { fontFamily: 'var(--font-title)', fontSize: '28px' } }, fmt(st[best])))));
    }
    v.appendChild(h('div.grid.g4',
      rec('👑 Mais vezes God Gamer', function (x) { return x.gg; }, function (x) { return x.gg + (x.gg > 1 ? ' títulos' : ' título'); }),
      rec('🏅 Mais minitorneios', function (x) { return x.mini; }, function (x) { return x.mini + (x.mini > 1 ? ' vencidos' : ' vencido'); }),
      rec('⚔ Mais vitórias', function (x) { return x.w; }, function (x) { return x.w + ' vitórias'; }),
      rec('🎯 Melhor aproveitamento', function (x) { return x.rate; }, function (x) { return x.rate + '% (' + x.w + '-' + x.l + ')'; }, 5),
      rec('🔥 Rei da repescagem', function (x) { return x.lowerW; }, function (x) { return x.lowerW + ' vitórias na repescagem'; }),
      rec('🏆 Rei das finais', function (x) { return x.finals; }, function (x) { return x.finals + (x.finals > 1 ? ' finais vencidas' : ' final vencida'); })));

    // cartas do caos mais sorteadas
    var cc = {}, totalC = 0, retrato = {};
    s.cups.forEach(function (c) { (c.tournaments || []).forEach(function (t) { (t.chaos || []).forEach(function (x) { cc[x.cardId] = (cc[x.cardId] || 0) + 1; totalC++; retrato[x.cardId] = x; }); }); });
    var topC = Object.keys(cc).sort(function (a, b) { return cc[b] - cc[a]; }).slice(0, 6);
    if (topC.length) {
      v.appendChild(h('div', { style: { height: '18px' } }));
      v.appendChild(h('div.panel', h('h3', '🎴 Cartas do caos mais sorteadas (' + totalC + ' no total)'),
        h('div.row', { style: { flexWrap: 'wrap', gap: '14px', alignItems: 'flex-start' } }, topC.map(function (id) {
          return h('div.center', { style: { width: '150px' } }, h('div', { style: { transform: 'scale(.62)', transformOrigin: 'top center', height: '150px' } }, App.cardEl(App.cardOf(retrato[id]))),
            h('b', cc[id] + '×'));
        }))));
    }

    // maiores rivalidades: pares que mais se enfrentaram
    var pairs = {};
    ms.forEach(function (x) { var k = [x.w, x.l].sort().join('|'); pairs[k] = (pairs[k] || 0) + 1; });
    var top = Object.keys(pairs).sort(function (a, b) { return pairs[b] - pairs[a]; }).slice(0, 8);
    v.appendChild(h('div', { style: { height: '18px' } }));
    v.appendChild(h('div.grid.g2', { style: { alignItems: 'start' } },
      h('div.panel', h('h3', 'Maiores rivalidades'), top.map(function (k) {
        var a = k.split('|')[0], b = k.split('|')[1], wa = vs(a, b), wb = vs(b, a);
        return h('div.row', { style: { margin: '8px 0', justifyContent: 'center' } },
          h('span', { style: { width: '130px', textAlign: 'right' } }, App.pname(a)), UI.avatar(App.p(a), 'sm'),
          h('b.flame-text', { style: { fontFamily: 'var(--font-title)', fontSize: '28px', width: '80px', textAlign: 'center' } }, wa + ' × ' + wb),
          UI.avatar(App.p(b), 'sm'), h('span', { style: { width: '130px' } }, App.pname(b)));
      })),
      ids.length <= 14 ? h('div.panel', h('h3', 'Confronto direto (vitórias da linha sobre a coluna)'),
        h('div', { style: { overflowX: 'auto' } }, h('table', { style: { borderCollapse: 'collapse' } },
          h('tr', h('th'), ids.map(function (id) { return h('th', { style: { padding: '4px' } }, UI.avatar(App.p(id), 'sm')); })),
          ids.map(function (a) {
            return h('tr', h('th', { style: { textAlign: 'left', padding: '4px 8px', cursor: 'pointer', whiteSpace: 'nowrap' }, on: { click: function () { App.profile(a); } } }, App.pname(a)),
              ids.map(function (b) {
                var w = vs(a, b), l = vs(b, a);
                var bg = a === b ? 'transparent' : w > l ? 'rgba(111,220,106,.18)' : w < l ? 'rgba(255,90,106,.15)' : 'rgba(255,255,255,.03)';
                return h('td', { style: { textAlign: 'center', padding: '6px', background: bg, border: '1px solid #3a2b2c', minWidth: '40px' } }, a === b ? '—' : (w || l ? String(w) : '·'));
              }));
          })))) : null));
  });
})(window);

/* Roleta livre: sorteia qualquer coisa (quem escolhe primeiro, fase, personagem, ordem de jogo...). */
(function (root) {
  'use strict';
  var h = UI.h, App = root.App;
  App.route(/^#\/roleta$/, function (v) {
    var s = Store.state, cfg = s.settings.freeWheel = s.settings.freeWheel || { source: 'guerreiros', text: 'Opção A\nOpção B\nOpção C', remove: false };
    v.appendChild(h('h1.flame-text', 'Roleta livre'));
    v.appendChild(h('p.sub', 'Para sortear qualquer coisa: quem escolhe primeiro, a fase, o personagem, a ordem de jogo... Espaço ou Enter giram.'));
    var area = h('div');
    function items() {
      if (cfg.source === 'guerreiros') return s.participants.filter(function (p) { return !p.retired; }).map(function (p) { return { id: p.id, name: p.name, cover: p.photo }; });
      if (cfg.source === 'jogos') return s.games.map(function (g) { return { id: g.id, name: g.name, cover: g.cover }; });
      return cfg.text.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x, i) { return { id: 'o' + i, name: x }; });
    }
    function paint() {
      UI.clear(area);
      var src = h('select', { on: { change: function () { cfg.source = this.value; App.save(); paint(); } } },
        [['guerreiros', 'Guerreiros'], ['jogos', 'Jogos'], ['texto', 'Opções escritas à mão']].map(function (o) {
          return h('option', { value: o[0], selected: cfg.source === o[0] }, o[1]); }));
      var rem = h('input', { type: 'checkbox', checked: cfg.remove, on: { change: function () { cfg.remove = this.checked; App.save(); } } });
      area.appendChild(h('div.panel',
        h('div.grid.g2', h('div', h('label', 'Sortear entre'), src),
          h('label.check', { style: { alignSelf: 'end' } }, rem, 'Tirar da roda quem sair (define uma ordem: 1º, 2º, 3º...)')),
        cfg.source === 'texto' ? h('div', h('label', 'Uma opção por linha'),
          h('textarea', { rows: 6, on: { input: function () { cfg.text = this.value; App.save(); } } }, cfg.text)) : null,
        h('div.row', { style: { marginTop: '12px' } }, h('button.fire.big', { on: { click: go } }, '🎡 Abrir a roda'))));
    }
    function go() {
      var list = items();
      if (list.length < 2) { UI.toast('Precisa de pelo menos 2 opções.'); return; }
      var order = [];
      App.wheel(list, { title: 'Roleta livre', fast: cfg.remove, onPick: function (it, ctl) {
        if (!cfg.remove) { ctl.actions.appendChild(h('button.fire', { on: { click: ctl.again } }, 'Girar de novo')); return; }
        order.push(it); ctl.remove(it);
        var rest = ctl.left();
        if (rest.length === 1) order.push(rest[0]);
        ctl.title.appendChild(h('div.row', { style: { justifyContent: 'center', flexWrap: 'wrap', gap: '6px' } }, order.map(function (x, i) {
          return h('span.badge' + (i === 0 ? '.gold' : ''), (i + 1) + 'º ' + x.name); })));
        if (rest.length > 1) ctl.actions.appendChild(h('button.fire', { on: { click: function () { var o = ctl.title.lastChild; ctl.again(); ctl.title.appendChild(o); } } }, 'Próximo (' + (order.length + 1) + 'º)'));
        else ctl.actions.appendChild(h('button.gold', { on: { click: ctl.close } }, 'Ordem completa ✔'));
      } });
    }
    paint();
    v.appendChild(area);
  });
})(window);

/* Modo telão: para uma janela na TV. Mostra a próxima partida e o ranking e se atualiza sozinho quando outra janela
   (o notebook de quem organiza) registra resultados. */
(function (root) {
  'use strict';
  var h = UI.h, App = root.App, B = root.Bracket;
  App.openTV = function () {
    var w = window.open(location.href.split('#')[0] + '#/telao', 'copa-telao', 'popup,width=1280,height=720');
    if (!w) { App.go('#/telao'); UI.toast('O navegador bloqueou a janela nova: o telão abriu aqui mesmo.'); }
    else UI.toast('Telão aberto numa janela nova: arraste para a TV e aperte F11.');
  };
  App.route(/^#\/telao$/, function (v) {
    var cup = App.cup();
    var exit = h('button.ghost.tv-exit', { on: { click: function () { App.go('#/copa'); } } }, '✕ sair do telão');
    if (!cup) { v.appendChild(h('div.tv', exit, h('div.tv-head', h('h1.flame-text.flame-anim', 'COPA GOD GAMER')), h('div.empty', 'Nenhuma copa em andamento.'))); return; }
    var t = (cup.tournaments || []).filter(function (x) { return x.status === 'running'; }).slice(-1)[0];
    var g = t ? App.g(t.gameId) : null, done = App.finishedCount(cup);
    var left;
    if (t && t.bracket) {
      var res = B.resolve(t.bracket), m = B.nextMatch(t.bracket, res);
      var next = m ? [m].concat(B.playOrder(t.bracket).filter(function (x) { return x !== m && res[x.id].state === 'ready'; })
        .sort(function (a, b) { return (a.b === 'L' ? 0 : 1) - (b.b === 'L' ? 0 : 1); })) : [];
      left = m ? h('div.tv-vs',
        h('div.muted', { style: { fontSize: 'clamp(18px, 2vw, 34px)', letterSpacing: '.2em' } }, 'PRÓXIMA BATALHA · ' + B.roundName(t.bracket, m).toUpperCase()),
        h('div.row', { style: { justifyContent: 'center', gap: '4vw', margin: '3vh 0' } },
          h('div', UI.avatar(App.p(res[m.id].p1), 'xl'), h('div.nm.flame-text', App.pname(res[m.id].p1))),
          h('div.vs.flame-text.flame-anim', 'VS'),
          h('div', UI.avatar(App.p(res[m.id].p2), 'xl'), h('div.nm.flame-text', App.pname(res[m.id].p2)))),
        next[1] ? h('div.muted', { style: { fontSize: 'clamp(16px, 1.6vw, 28px)' } }, 'Depois: ' + App.pname(res[next[1].id].p1) + ' × ' + App.pname(res[next[1].id].p2)) : null)
        : h('div.tv-vs', h('div.nm.flame-text', 'Minitorneio decidido!'));
    } else {
      left = h('div.tv-vs', h('div.vs.flame-text.flame-anim', cup.status === 'finished' ? '👑' : '🎡'),
        h('div.nm.flame-text', cup.status === 'finished' ? 'GOD GAMER: ' + (cup.championId ? App.pname(cup.championId) : '') : 'Aguardando o sorteio do próximo jogo...'));
    }
    var st = App.standings(cup).slice(0, 8), live = App.livePoints(cup);
    var anyLive = live && Object.keys(live.pts).length;
    var right = h('div.tv-rank', h('h2', { style: { marginTop: 0 } }, '🏆 Ranking'), done || anyLive ? st.map(function (r) {
      return h('div.rank-row.p' + r.pos, h('div.pos', r.pos + 'º'), UI.avatar(App.p(r.id)), h('div.who', h('div.name', App.pname(r.id))),
        h('div.delta.up', live && live.pts[r.id] ? '⚡ ' + (live.pts[r.id] > 0 ? '+' : '') + UI.fmt(live.pts[r.id]) : ''), h('div.total.flame-text', UI.fmt(r.total)));
    }) : h('div.empty', 'Ninguém pontuou ainda.'), anyLive ? h('p.small.muted', '⚡ pontos do minitorneio atual até agora: vitórias e cartas do caos (a colocação entra quando ele terminar)') : null);
    v.appendChild(h('div.tv', exit,
      h('div.tv-head', h('h1.flame-text.flame-anim', cup.name),
        h('div.muted', { style: { fontSize: 'clamp(18px, 2vw, 34px)', textAlign: 'right' } }, g ? '🎮 ' + g.name : '', h('br'), 'minitorneio ' + Math.min(done + (t ? 1 : 0), cup.numTournaments) + ' de ' + cup.numTournaments)),
      left, right));
  });
})(window);
