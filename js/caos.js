/* Copa God Gamer — cartas do caos: sorteio, revelação, efeitos que o app executa e pontos automáticos.
 *
 * Cada carta sorteada numa partida vira uma entrada em tour.chaos:
 *   {id, matchId, cardId, name, emoji, especial, at,
 *    parent, ordem,      // cartas puxadas por "Caos em Dobro" (ordem 1 prevalece sobre a 2)
 *    pts, lideres,       // retrato na hora do sorteio: editar a carta depois não muda o passado
 *    palpites,           // Profecia: {pidDaPlateia: pidEmQuemApostou}
 *    gameId,             // Mudança de Arena: o jogo sorteado
 *    sorteio}            // itens sorteados na hora: [{item, quem}]
 * Uma partida tem uma carta só (mais as duas de "Caos em Dobro"). Os pontos das cartas saem do resultado da partida,
 * então desfazer o resultado desfaz os pontos. */
(function (root) {
  'use strict';
  var h = UI.h, B = root.Bracket;

  App.ESPECIAIS = {
    '': 'Nenhum: só o texto da carta',
    pontos: 'Pontos para o vencedor e o perdedor',
    ira: 'O vencedor rouba 1 ponto do líder da copa',
    profecia: 'Profecia: palpites da plateia valem +1 / −1',
    arena: 'Mudança de arena: gira a roleta de jogos',
    dobro: 'Puxa mais duas cartas e aplica as duas',
    penalidade: 'Penalidade: botão para acusar quem quebrar a regra'
  };
  var MARCAS = { ira: '⚡ rouba do líder', profecia: '🔮 palpites valem pontos', arena: '🎡 gira a roleta', dobro: '🎴🎴 puxa mais duas' };

  function temSorteio(c) { var sd = c && c.sorteio; return !!(sd && (sd.plateia || (sd.itens && sd.itens.length))); }
  function multa(c) { var n = Number(c && c.multa); return n > 0 ? n : 1; }
  function sinal(n) { n = Number(n) || 0; return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n); }
  App.sinal = sinal;

  /* Etiquetas do que o app faz com a carta (aparecem na face dela). */
  App.cardTags = function (c) {
    var t = [];
    if (c.especial === 'pontos' && c.pts) t.push('± vencedor ' + sinal(c.pts.win) + ' · perdedor ' + sinal(c.pts.lose));
    else if (c.especial === 'penalidade') t.push('🚨 quem quebrar a regra: −' + multa(c));
    else if (MARCAS[c.especial]) t.push(MARCAS[c.especial]);
    if (temSorteio(c)) t.push(c.sorteio.plateia ? '🎲 sorteia da plateia' : '🎲 sorteia na hora');
    if (c.first === false) t.push('⏳ a partir do 2º minitorneio');
    return t;
  };

  /* A carta de uma entrada; se ela saiu do baralho, um retrato com o nome guardado. */
  App.cardOf = function (e) {
    return App.card(e.cardId) || { id: e.cardId, name: e.name || 'Carta apagada', emoji: e.emoji || '🎴', effect: 'Esta carta saiu do baralho.', rarity: 'comum', especial: e.especial || '' };
  };
  function principal(t, matchId) { return (t.chaos || []).filter(function (x) { return x.matchId === matchId && !x.parent; })[0] || null; }
  function filhos(t, e) {
    if (!t) return e._filhos || [];
    return (t.chaos || []).filter(function (x) { return x.parent === e.id; }).sort(function (a, b) { return a.ordem - b.ordem; });
  }
  App.chaosMain = principal;
  App.chaosKids = filhos;

  /* Texto curto de uma entrada (com o resultado da roleta, do sorteio e os palpites). */
  App.chaosText = function (x) {
    var c = App.cardOf(x), s = (c.emoji || '🎴') + ' ' + c.name, g = x.gameId && App.g(x.gameId);
    if (g) s += ' → ' + g.name;
    if (x.sorteio && x.sorteio.length) s += ': ' + x.sorteio.map(function (r) {   // espaço que não quebra: "jogador: técnico" fica na mesma linha
      return (r.quem ? App.pname(r.quem) + (r.pid ? ': ' : ' ') + r.item : r.item).replace(/ /g, '\u00a0');
    }).join(', ');
    if (x.palpites) { var n = Object.keys(x.palpites).length; if (n) s += ' (' + n + (n > 1 ? ' palpites)' : ' palpite)'); }
    var ac = x.acusados ? Object.keys(x.acusados).filter(function (k) { return x.acusados[k]; }) : [];
    if (ac.length) s += ' (🚨 ' + ac.map(App.pname).join(', ') + ')';
    return s;
  };
  /* Texto das cartas de uma partida (cartão da partida na chave). */
  App.chaosLabel = function (t, matchId) {
    var e = principal(t, matchId);
    if (!e) return '';
    var fs = filhos(t, e);
    return App.chaosText(e) + (fs.length ? ' → ' + fs.map(App.chaosText).join(' + ') : '');
  };

  /* ---------------- sorteio ---------------- */
  /* opts: {noFirst: sem as cartas que não saem no 1º minitorneio, hard: ids que nunca podem sair, noKinds: especiais
   * proibidos}. `exclude` (cartas já usadas na copa) é preferência: se esvaziar o baralho, volta a valer. */
  App.pickCard = function (exclude, opts) {
    opts = opts || {};
    var s = Store.state, w = s.settings.rarityWeights;
    function cabe(c) {
      return c.active !== false && (!opts.noFirst || c.first !== false) && (!opts.hard || opts.hard.indexOf(c.id) < 0) &&
        (!opts.noKinds || opts.noKinds.indexOf(c.especial || '') < 0);
    }
    var pool = s.cards.filter(function (c) { return cabe(c) && (!exclude || exclude.indexOf(c.id) < 0); });
    if (!pool.length) pool = s.cards.filter(cabe);
    if (!pool.length) return null;
    var total = 0;
    pool.forEach(function (c) { total += Number(w[c.rarity] || 1) || 0.0001; });
    var r = Math.random() * total;
    for (var i = 0; i < pool.length; i++) { r -= Number(w[pool[i].rarity] || 1) || 0.0001; if (r <= 0) return pool[i]; }
    return pool[pool.length - 1];
  };
  /* Repetição de cartas: 'livre' (pode repetir sempre), 'mini' (não repete dentro do minitorneio; o baralho volta
   * inteiro a cada minitorneio) ou 'copa' (não repete na copa toda). Nos dois últimos, se o baralho acabar, volta a
   * repetir. Copas antigas só têm a caixa noRepeat: marcada = 'copa', desmarcada = 'livre'. */
  App.repeticao = function (cup) {
    var c = cup && cup.chaos; if (!c) return 'livre';
    return c.repeticao || (c.noRepeat ? 'copa' : 'livre');
  };
  App.REPETICAO = { livre: 'Pode repetir sempre', mini: 'Não repetir no mesmo minitorneio (o baralho volta inteiro a cada minitorneio)', copa: 'Não repetir na copa toda' };
  function sortear(ctx, hard, noKinds) {
    var usadas = [], modo = ctx && ctx.cup ? App.repeticao(ctx.cup) : 'livre';
    var fonte = modo === 'copa' ? ctx.cup.tournaments : modo === 'mini' && ctx.tour ? [ctx.tour] : [];
    fonte.forEach(function (t) { (t.chaos || []).forEach(function (x) { usadas.push(x.cardId); }); });
    var primeiro = !!(ctx && ctx.cup && ctx.tour && ctx.cup.tournaments.indexOf(ctx.tour) === 0);
    return App.pickCard(usadas, { noFirst: primeiro, hard: hard, noKinds: noKinds });
  }
  App.sortearPara = function (ctx) { return sortear(ctx, [], null); };   // usado pelos testes

  function jogadores(ctx) {
    if (!ctx || !ctx.tour || !ctx.tour.bracket || !ctx.match) return null;
    var o = B.resolve(ctx.tour.bracket)[ctx.match.id];
    return o && o.p1 && o.p2 ? o : null;
  }
  function registrar(ctx, c, pai, ordem) {
    var e = { id: Store.uid('k'), matchId: ctx && ctx.match ? ctx.match.id : null, cardId: c.id, name: c.name, emoji: c.emoji,
              especial: c.especial || '', at: Date.now() };
    if (pai) { e.parent = pai.id; e.ordem = ordem; }
    if (c.especial === 'pontos') e.pts = { win: Number(c.pts && c.pts.win) || 0, lose: Number(c.pts && c.pts.lose) || 0 };
    if (c.especial === 'penalidade') e.multa = multa(c);
    if (c.especial === 'ira' && ctx && ctx.cup) {
      var st = App.standings(ctx.cup), topo = st.filter(function (r) { return r.pos === 1; });
      e.lideres = topo.length < st.length ? topo.map(function (r) { return r.id; }) : [];   // todos empatados: não há líder
    }
    if (ctx && ctx.tour) { ctx.tour.chaos = ctx.tour.chaos || []; ctx.tour.chaos.push(e); App.save(); }
    else if (pai) { pai._filhos = pai._filhos || []; pai._filhos.push(e); }
    return e;
  }

  /* Sorteia e revela uma carta. ctx (opcional): {cup, tour, match, after}. Numa partida que já tem carta, mostra a
   * carta dela em vez de sortear outra. */
  App.drawCard = function (ctx) {
    if (ctx && ctx.tour && ctx.match && principal(ctx.tour, ctx.match.id)) { App.showChaos(ctx); return; }
    var c = ctx && ctx.carta ? ctx.carta : sortear(ctx, [], null);   // ctx.carta: prévia do editor, sem sortear
    if (!c) { UI.toast('Não há cartas ativas no baralho.'); return; }
    var e = registrar(ctx, c, null);
    var front = App.cardEl(c, true); front.classList.add('front');
    var back = h('div.ccard.big.card-back', '☠');
    var flip = h('div.flip', back, front);
    var pn = painel(ctx, c, e), fim = h('div.row', { style: { justifyContent: 'center', marginTop: '14px' } });
    var lado = pn.children.length ? h('div.caos-lado', pn) : null;
    var some = [fim].concat(lado ? [lado] : []);
    some.forEach(function (x) { x.style.opacity = 0; x.style.transition = 'opacity .4s'; });
    var m = UI.modal(h('div.center', h('h2.flame-text', { style: { fontFamily: 'var(--font-title)', fontSize: '44px' } }, ctx && ctx.carta ? 'Prévia da carta' : 'Carta do Caos!'),
      h('div.caos-layout', h('div.flip-wrap', flip), lado), fim),
      { bare: true, onClose: function () { if (ctx && ctx.after) ctx.after(); } });
    Sfx.whoosh(0.7);
    setTimeout(function () {
      flip.classList.add('done'); Sfx.card();
      setTimeout(function () {
        Fx.burstAt(flip, { count: c.rarity === 'lendaria' ? 220 : 110, power: c.rarity === 'lendaria' ? 14 : 9, hue: c.rarity === 'lendaria' ? 35 : c.rarity === 'epica' ? 280 : c.rarity === 'rara' ? 205 : 18 });
        if (c.rarity === 'lendaria') { Sfx.riff(); Fx.shake(); }
        some.forEach(function (x) { x.style.opacity = 1; });
      }, 500);
    }, 900);
    fim.appendChild(h('button.fire', { on: { click: function () { m.close(); } } }, 'Que comece o caos!'));
  };

  /* Mostra de novo a carta (e as puxadas por ela) de uma partida, com os palpites, a roleta etc. */
  App.showChaos = function (ctx) {
    var e = principal(ctx.tour, ctx.match.id);
    if (!e) return;
    var c = App.cardOf(e), m, pn = painel(ctx, c, e);
    m = UI.modal(h('div.center', h('h2.flame-text', { style: { fontFamily: 'var(--font-title)', fontSize: '40px' } }, 'A carta desta partida'),
      h('div.caos-layout', App.cardEl(c, true), pn.children.length ? h('div.caos-lado', pn) : null),
      h('div.row', { style: { justifyContent: 'center', marginTop: '14px' } },
        h('button.fire', { on: { click: function () { m.close(); } } }, 'Fechar'))),
      { bare: true, onClose: function () { if (ctx.after) ctx.after(); } });
  };

  /* ---------------- o que cada carta faz na hora ---------------- */
  function painel(ctx, c, e) {
    var box = h('div.caos-painel');
    var o = jogadores(ctx), decidida = !!(o && o.state === 'done');
    if (e.especial === 'pontos' && e.pts) {
      box.appendChild(h('p.small', '± Pontos automáticos: vencedor ' + sinal(e.pts.win) + ', perdedor ' + sinal(e.pts.lose) +
        (decidida ? '. Já contam no ranking.' : '. Entram quando o resultado for marcado.')));
    }
    if (e.especial === 'ira') {
      box.appendChild(h('p.small', e.lideres && e.lideres.length
        ? '⚡ Líder' + (e.lideres.length > 1 ? 'es' : '') + ' na hora do sorteio: ' + e.lideres.map(App.pname).join(', ') + '. Se outro vencer, rouba 1 ponto' + (e.lideres.length > 1 ? ' de cada um.' : '.')
        : (ctx && ctx.cup ? '⚡ Ninguém está sozinho no topo da copa: não há de quem roubar.' : '⚡ Numa partida da copa, o app tira o ponto do líder sozinho.')));
    }
    if (e.especial === 'profecia') box.appendChild(profecia(ctx, e, o, decidida));
    if (e.especial === 'penalidade') box.appendChild(penalidade(ctx, e, o, decidida));
    if (e.especial === 'arena') box.appendChild(arena(ctx, e));
    if (temSorteio(c)) box.appendChild(sorteioEl(ctx, c, e, o));
    if (e.especial === 'dobro') box.appendChild(dobro(ctx, c, e));
    return box;
  }

  /* Penalidade: um botão por jogador para acusar quem quebrou a regra da carta. Vale uma vez por partida (acusar de
   * novo não soma) e dá para retirar a acusação. Conta no ranking quando o resultado é marcado. */
  function penalidade(ctx, e, o, decidida) {
    var n = e.multa || 1;
    if (!o || !ctx.cup) return h('p.small.muted', '🚨 Numa partida da copa, aqui se acusa quem quebrar a regra: perde ' + n + (n > 1 ? ' pontos' : ' ponto') + ' (uma vez só por partida).');
    e.acusados = e.acusados || {};
    var wrap = h('div.palpites.penalidade');
    function desenhar() {
      UI.clear(wrap);
      wrap.appendChild(h('div.small.muted', { style: { marginBottom: '6px' } }, '🚨 Quem quebrou a regra perde ' + n + (n > 1 ? ' pontos' : ' ponto') +
        ' na copa, uma vez só por partida' + (decidida ? '. Já conta no ranking.' : '. Entra quando o resultado for marcado.')));
      [o.p1, o.p2].forEach(function (pid) {
        var sim = !!e.acusados[pid];
        wrap.appendChild(h('div.palpite', UI.avatar(App.p(pid), 'sm'), h('span.quem', App.pname(pid)),
          h('button.tiny' + (sim ? '.danger' : '.ghost'), { type: 'button', title: sim ? 'Retirar a acusação' : 'Acusar', on: { click: function () {
            if (sim) delete e.acusados[pid]; else { e.acusados[pid] = true; Sfx.error(); }
            App.save(); desenhar();
          } } }, sim ? '🚨 Acusado: −' + n + ' (retirar)' : '🚨 Acusar')));
      });
    }
    desenhar();
    return wrap;
  }

  function profecia(ctx, e, o, decidida) {
    if (!o || !ctx.cup) return h('p.small.muted', 'Numa partida da copa, aqui a plateia registra os palpites (acertou +1, errou −1).');
    var plateia = ctx.cup.participantIds.filter(function (id) { return id !== o.p1 && id !== o.p2; });
    if (!plateia.length) return h('p.small.muted', 'Não há plateia nesta copa para palpitar.');
    e.palpites = e.palpites || {};
    var wrap = h('div.palpites');
    function desenhar() {
      UI.clear(wrap);
      wrap.appendChild(h('div.small.muted', { style: { marginBottom: '6px' } }, decidida
        ? 'Resultado marcado: palpites encerrados.'
        : '🔮 Cada um da plateia crava quem vence. Acertou +1, errou −1; sem palpite não vale nada. Contam quando o resultado for marcado.'));
      plateia.forEach(function (pid) {
        var esc = e.palpites[pid];
        wrap.appendChild(h('div.palpite', UI.avatar(App.p(pid), 'sm'), h('span.quem', App.pname(pid)),
          h('div.row', { style: { gap: '6px' } }, [o.p1, o.p2].map(function (alvo) {
            var sel = esc === alvo, cls = 'button.tiny' + (sel ? '.gold' : '.ghost');
            if (decidida && sel) cls += alvo === o.winner ? '.acertou' : '.errou';
            return h(cls, { type: 'button', disabled: decidida, on: { click: function () {
              if (e.palpites[pid] === alvo) delete e.palpites[pid]; else e.palpites[pid] = alvo;
              Sfx.tick(1200); App.save(); desenhar();
            } } }, App.pname(alvo) + (decidida && sel ? (alvo === o.winner ? ' ✓ +1' : ' ✗ −1') : ''));
          }))));
      });
    }
    desenhar();
    return wrap;
  }

  function arena(ctx, e) {
    var wrap = h('div.arena');
    var ids = ctx && ctx.cup ? (ctx.cup.gamePoolIds || []) : Store.state.games.map(function (g) { return g.id; });
    var pool = ids.filter(function (id) { return !(ctx && ctx.tour) || id !== ctx.tour.gameId; }).map(App.g).filter(Boolean);
    function desenhar() {
      UI.clear(wrap);
      var g = e.gameId && App.g(e.gameId);
      if (g) {
        wrap.appendChild(h('div.row', { style: { justifyContent: 'center' } }, UI.cover(g, '.gcover'),
          h('div', { style: { textAlign: 'left' } }, h('div.small.muted', 'Esta partida vale em'),
            h('div.flame-text', { style: { fontSize: '34px', fontFamily: 'var(--font-title)' } }, g.name))));
        return;
      }
      if (!pool.length) { wrap.appendChild(h('p.small.muted', 'Não há outro jogo na roleta: a partida segue no jogo do minitorneio.')); return; }
      wrap.appendChild(h('button.gold', { type: 'button', on: { click: function () {
        App.wheel(pool, { title: 'Mudança de Arena', fast: true, onPick: function (jg, wc) {
          e.gameId = jg.id; App.save(); desenhar();
          wc.actions.appendChild(h('button.fire.big', { on: { click: wc.close } }, 'A partida é em ' + jg.name + '! ⚔'));
        } });
      } } }, '🎡 Girar a roleta de jogos'));
    }
    desenhar();
    return wrap;
  }

  /* Sorteio na hora: de uma lista fixa (botões, letras...) ou, com sorteio.plateia, entre quem não joga esta partida
   * (na copa, os outros guerreiros dela; fora da copa, os guerreiros cadastrados). Da plateia ninguém sai duas vezes. */
  function sorteioEl(ctx, c, e, o) {
    var sd = c.sorteio, wrap = h('div.sorteio'), porJ = !!sd.porJogador;
    var itens = sd.itens || [], pids = null;
    if (sd.plateia) {
      var base = ctx && ctx.cup ? ctx.cup.participantIds : Store.state.participants.filter(function (p) { return !p.retired; }).map(function (p) { return p.id; });
      pids = base.filter(function (id) { return !o || (id !== o.p1 && id !== o.p2); });
      itens = pids.map(App.pname);
    }
    var max = sd.plateia ? itens.length : Infinity;
    var qtd = Math.min(max, porJ ? 2 : Math.max(1, Math.min(itens.length, Number(sd.qtd) || 1)));
    var quem = porJ ? (o ? [o.p1, o.p2] : [null, null]) : [];
    var grande = !porJ && qtd === 1 ? '.grande' : '';   // um item só (o botão proibido): bem grande
    /* Resultado na tela: um para cada jogador vira uma linha por jogador ("jogador: sorteado"); vários itens ficam lado a
     * lado e só quebram entre um item e outro, nunca no meio de um par. */
    function linhas(rs) {
      var partes = rs.map(function (r, i) {
        return h('span.par', porJ ? (r.quem ? App.pname(r.quem) : 'Jogador ' + (i + 1)) + ': ' + r.item : r.item);
      });
      if (porJ) return partes.map(function (p) { return h('div', p); });
      var out = [];
      partes.forEach(function (p, i) { if (i) out.push(h('span.sep', ' · ')); out.push(p); });
      return out;
    }
    function escolher() {
      var todos = itens.map(function (x, k) { return k; }), fora = e.rejeitados || [];
      var livres = todos.filter(function (k) { return fora.indexOf(itens[k]) < 0; });
      var pool = livres.length >= qtd ? livres : todos, out = [];   // rerrolar: o que foi descartado não volta (se ainda sobrar o bastante)
      for (var i = 0; i < qtd; i++) {
        if (!pool.length) pool = todos.slice();   // lista menor que o pedido: aí pode repetir (nunca na plateia: qtd já foi limitada)
        var k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], r = { item: itens[k], quem: porJ ? quem[i] : null };
        if (pids) r.pid = pids[k];
        out.push(r);
      }
      return out;
    }
    function desenhar() {
      UI.clear(wrap);
      if (e.sorteio) {
        caber(wrap.appendChild(h('div.sorteado.flame-text' + grande, linhas(e.sorteio))));
        if (sd.rerrolar) wrap.appendChild(h('button.ghost.rerrolar', { type: 'button', title: 'Não serve? (não tem efeito no jogo, não existe, é ruim demais...) Sorteia outro.', on: { click: function () {
          e.rejeitados = (e.rejeitados || []).concat(e.sorteio.map(function (r) { return r.item; }));
          e.sorteio = null; App.save(); rodar();
        } } }, '🔄 Rerrolar'));
        if (e.rejeitados && e.rejeitados.length) wrap.appendChild(h('div.small.muted', 'Descartado' + (e.rejeitados.length > 1 ? 's' : '') + ': ' + e.rejeitados.join(', ')));
        return;
      }
      if (!qtd) { wrap.appendChild(h('p.small.muted', 'Não há ninguém na plateia para sortear.')); return; }
      if (porJ && qtd < 2) wrap.appendChild(h('p.small.muted', 'Só há uma pessoa na plateia: ela fica com o primeiro jogador.'));
      wrap.appendChild(h('button.gold', { type: 'button', on: { click: rodar } }, '🎲 Sortear' + (porJ ? ' (um para cada)' : qtd > 1 ? ' ' + qtd : '')));
    }
    /* Nome comprido: em vez de partir o par (ou vazar por cima da carta), a letra diminui até caber. */
    function caber(el) {
      if (!el.isConnected) { requestAnimationFrame(function () { if (el.isConnected) caber(el); }); return; }
      var t = parseFloat(getComputedStyle(el).fontSize), n = 0;
      while (el.scrollWidth > el.clientWidth + 1 && t > 16 && n++ < 40) { t *= .92; el.style.fontSize = t + 'px'; }
    }
    function rodar() {
      var vis = h('div.sorteado.rolando' + grande, '…'), n = 0;
      UI.clear(wrap).appendChild(vis);
      var timer = setInterval(function () {
        UI.clear(vis); vis.style.fontSize = ''; linhas(escolher()).forEach(function (x) { vis.appendChild(x); }); caber(vis); Sfx.tick(900 + Math.random() * 300);
        if (++n < 12) return;
        clearInterval(timer);
        e.sorteio = escolher(); App.save(); desenhar(); Sfx.boom(); Fx.burstAt(wrap, { count: 60, power: 7, hue: 40 });
      }, 75);
    }
    desenhar();
    return wrap;
  }

  function dobro(ctx, c, e) {
    var wrap = h('div.dobro');
    function desenhar() {
      UI.clear(wrap);
      var fs = filhos(ctx && ctx.tour, e);
      if (!fs.length) {
        wrap.appendChild(h('button.fire.big', { type: 'button', on: { click: function () {
          var a = sortear(ctx, [c.id], ['dobro']), b = a ? sortear(ctx, [c.id, a.id], ['dobro']) : null;
          if (!a) { UI.toast('Não há outras cartas no baralho.'); return; }
          registrar(ctx, a, e, 1); if (b) registrar(ctx, b, e, 2);
          Sfx.card(); desenhar();
          setTimeout(function () { Fx.burstAt(wrap, { count: 160, power: 12, hue: 35 }); }, 60);
        } } }, '🎴🎴 Puxar mais duas'));
        return;
      }
      wrap.appendChild(h('div.duas', fs.map(function (x) {
        var cc = App.cardOf(x);
        return h('div.uma', h('div.badge' + (x.ordem === 1 ? '.gold' : ''), x.ordem === 1 ? '1ª · prevalece se houver conflito' : '2ª'),
          App.cardEl(cc), painel(ctx, cc, x));
      })));
    }
    desenhar();
    return wrap;
  }

  /* ---------------- pontos das cartas ---------------- */
  /* {pid: pontos} das cartas das partidas já decididas de um minitorneio. */
  App.chaosPoints = function (cup, t) {
    var out = {};
    if (!t.bracket || !(t.chaos || []).length) return out;
    var res = B.resolve(t.bracket);
    function add(pid, n) { if (!pid || !n || cup.participantIds.indexOf(pid) < 0) return; out[pid] = Math.round(((out[pid] || 0) + n) * 10) / 10; }
    t.chaos.forEach(function (e) {
      var o = e.matchId ? res[e.matchId] : null;
      if (!o || o.state !== 'done') return;
      var w = o.winner, l = o.loser;
      if (e.especial === 'pontos' && e.pts) { add(w, e.pts.win); add(l, e.pts.lose); }
      else if (e.especial === 'ira' && e.lideres && e.lideres.length && e.lideres.indexOf(w) < 0) {
        add(w, 1); e.lideres.forEach(function (id) { add(id, -1); });
      } else if (e.especial === 'penalidade' && e.acusados) {
        Object.keys(e.acusados).forEach(function (pid) { if (e.acusados[pid] && (pid === w || pid === l)) add(pid, -(e.multa || 1)); });
      } else if (e.especial === 'profecia' && e.palpites) {
        Object.keys(e.palpites).forEach(function (pid) { if (pid !== w && pid !== l) add(pid, e.palpites[pid] === w ? 1 : -1); });
      }
    });
    return out;
  };
})(window);
