/* Copa God Gamer — motor de chaveamento (sem dependências, sem DOM).
 *
 * Um torneio guarda só a estrutura (partidas com as origens de cada lado) e os resultados (id do vencedor).
 * Quem joga cada partida é sempre recalculado a partir disso por resolve(), então desfazer um resultado
 * nunca deixa dados velhos para trás.
 *
 * Formatos:
 *   'double'  dupla eliminação: chave superior, repescagem (chave inferior) e grande final, com reset opcional
 *             (se quem veio da repescagem vencer a final, joga-se uma segunda final). A final da repescagem
 *             decide o 3º lugar.
 *   'single'  eliminação simples, com disputa de 3º lugar opcional.
 *
 * Origem de um lado: {seed: i} (vaga i da chave), {win: idPartida} ou {lose: idPartida}.
 */
(function (root) {
  'use strict';

  var BYE = '__BYE__';

  function nextPow2(n) { var s = 1; while (s < n) s *= 2; return s; }

  /* Ordem clássica de cabeças de chave: para 8 vagas, [1,8,4,5,2,7,3,6] (1 só encontra 2 na final). */
  function seedOrder(size) {
    var list = [1, 2];
    while (list.length < size) {
      var n = list.length * 2, out = [];
      list.forEach(function (x) { out.push(x, n + 1 - x); });
      list = out;
    }
    return list.slice(0, size);
  }

  /* Vagas (tamanho potência de 2) a partir de uma lista ordenada por força (o 1º é o cabeça de chave 1).
   * As vagas vazias (BYE) caem com os melhores cabeças de chave, como em qualquer chave seeded. */
  function slotsFromSeeds(ids) {
    var size = Math.max(2, nextPow2(ids.length)), order = seedOrder(size);
    return order.map(function (seed) { return seed <= ids.length ? ids[seed - 1] : null; });
  }

  /* Vagas em ordem direta (1x2, 3x4, ...) com os BYEs espalhados: nunca dois BYEs no mesmo confronto. */
  function slotsDirect(ids) {
    var size = Math.max(2, nextPow2(ids.length)), pairs = size / 2, byes = size - ids.length, slots = [], k = 0;
    for (var p = 0; p < pairs; p++) {
      var withBye = p >= pairs - byes;
      slots.push(ids[k++] || null);
      slots.push(withBye ? null : (ids[k++] || null));
    }
    return slots;
  }

  function shuffle(arr, rnd) {
    rnd = rnd || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* Cria a estrutura. slots: array de tamanho potência de 2 (id do participante ou null = BYE). */
  function build(slots, opts) {
    opts = opts || {};
    var format = opts.format === 'single' ? 'single' : 'double';
    var size = slots.length, k = Math.round(Math.log2(size));
    if (size < 2 || (1 << k) !== size) throw new Error('número de vagas precisa ser potência de 2');
    var matches = [], W = [], L = [];
    function add(m) { m.id = m.b + m.r + '-' + m.i; m.res = null; matches.push(m); return m; }

    for (var r = 1; r <= k; r++) {
      W[r] = [];
      var count = size >> r;
      for (var i = 0; i < count; i++) {
        var s1 = r === 1 ? { seed: 2 * i } : { win: W[r - 1][2 * i].id };
        var s2 = r === 1 ? { seed: 2 * i + 1 } : { win: W[r - 1][2 * i + 1].id };
        W[r].push(add({ b: 'W', r: r, i: i, s1: s1, s2: s2 }));
      }
    }

    if (format === 'single') {
      if (opts.thirdPlace && k >= 2) {
        add({ b: '3P', r: 1, i: 0, s1: { lose: W[k - 1][0].id }, s2: { lose: W[k - 1][1].id } });
      }
      return { format: format, size: size, rounds: k, slots: slots.slice(), matches: matches,
               thirdPlace: !!opts.thirdPlace && k >= 2, reset: false };
    }

    var lastL = null;
    if (k === 1) {
      lastL = null;   // dois participantes: o perdedor da única partida vai direto para a final
    } else {
      var lr = 1;
      L[lr] = [];
      for (var a = 0; a < (size >> 2); a++) {
        L[lr].push(add({ b: 'L', r: lr, i: a, s1: { lose: W[1][2 * a].id }, s2: { lose: W[1][2 * a + 1].id } }));
      }
      for (var j = 1; j <= k - 1; j++) {
        lr++;
        L[lr] = [];
        var cnt = size >> (j + 1), wr = W[j + 1];
        for (var b = 0; b < cnt; b++) {
          var wi = (j % 2 === 1) ? cnt - 1 - b : b;   // inverte a ordem em rodadas alternadas: evita revanche cedo
          L[lr].push(add({ b: 'L', r: lr, i: b, s1: { win: L[lr - 1][b].id }, s2: { lose: wr[wi].id } }));
        }
        if (j < k - 1) {
          lr++;
          L[lr] = [];
          var c2 = size >> (j + 2);
          for (var c = 0; c < c2; c++) {
            L[lr].push(add({ b: 'L', r: lr, i: c, s1: { win: L[lr - 1][2 * c].id }, s2: { win: L[lr - 1][2 * c + 1].id } }));
          }
        }
      }
      lastL = L[lr][0];
    }
    add({ b: 'GF', r: 1, i: 0, s1: { win: W[k][0].id }, s2: lastL ? { win: lastL.id } : { lose: W[k][0].id } });
    if (opts.reset !== false) add({ b: 'GF', r: 2, i: 0, s1: { gf: 1 }, s2: { gf: 2 } });
    return { format: format, size: size, rounds: k, slots: slots.slice(), matches: matches,
             thirdPlace: false, reset: opts.reset !== false, lRounds: lastL ? lastL.r : 0 };
  }

  function byId(t) { var m = {}; t.matches.forEach(function (x) { m[x.id] = x; }); return m; }

  /* Calcula quem joga cada partida. Devolve {id: {p1, p2, winner, loser, state}} onde state é
   * 'done' (decidida), 'auto' (decidida por BYE), 'ready' (os dois lados conhecidos), 'wait' ou 'skip'. */
  function resolve(t) {
    var out = {}, idx = byId(t);
    function side(src) {
      if (src.seed !== undefined) { var v = t.slots[src.seed]; return v ? v : BYE; }
      var o = out[src.win || src.lose];
      if (!o || (o.state !== 'done' && o.state !== 'auto')) return undefined;
      return src.win ? o.winner : o.loser;
    }
    t.matches.forEach(function (m) {
      var p1, p2;
      if (m.b === 'GF' && m.r === 2) {
        var g = out['GF1-0'];
        if (!g || g.state !== 'done') { out[m.id] = { p1: undefined, p2: undefined, state: 'wait' }; return; }
        if (g.winner === g.p1) { out[m.id] = { p1: g.p1, p2: g.p2, state: 'skip' }; return; }
        p1 = g.p1; p2 = g.p2;
      } else {
        p1 = side(m.s1); p2 = side(m.s2);
      }
      var o = { p1: p1, p2: p2, state: 'wait' };
      if (p1 !== undefined && p2 !== undefined) {
        if (p1 === BYE && p2 === BYE) { o.winner = BYE; o.loser = BYE; o.state = 'auto'; }
        else if (p1 === BYE) { o.winner = p2; o.loser = BYE; o.state = 'auto'; }
        else if (p2 === BYE) { o.winner = p1; o.loser = BYE; o.state = 'auto'; }
        else if (m.res && (m.res === p1 || m.res === p2)) {
          o.winner = m.res; o.loser = m.res === p1 ? p2 : p1; o.state = 'done';
        } else o.state = 'ready';
      }
      out[m.id] = o;
    });
    return out;
  }

  /* Partidas que dependem (direta ou indiretamente) do resultado de id. */
  function downstream(t, id) {
    var deps = {}, changed = true;
    deps[id] = true;
    while (changed) {
      changed = false;
      t.matches.forEach(function (m) {
        if (deps[m.id]) return;
        var srcs = [m.s1, m.s2], hit = false;
        srcs.forEach(function (s) { if (s && (deps[s.win] || deps[s.lose])) hit = true; });
        if (m.b === 'GF' && m.r === 2 && deps['GF1-0']) hit = true;
        if (hit) { deps[m.id] = true; changed = true; }
      });
    }
    delete deps[id];
    return Object.keys(deps);
  }

  /* Registra (ou limpa, com winner = null) um resultado; limpa os resultados que dependiam dele.
   * Devolve os ids das partidas cujos resultados foram apagados. */
  function setResult(t, id, winner, score) {
    var idx = byId(t), m = idx[id], cleared = [];
    if (!m) throw new Error('partida inexistente: ' + id);
    var before = m.res;
    m.res = winner || null;
    m.score = winner ? (score || null) : null;
    if (before !== m.res) {
      downstream(t, id).forEach(function (d) { if (idx[d].res) { idx[d].res = null; idx[d].score = null; cleared.push(d); } });
    }
    return cleared;
  }

  /* Profundidade (para uma ordem de jogo sugerida): uma partida vem depois das que a alimentam. */
  function depths(t) {
    var d = {};
    t.matches.forEach(function (m) {
      var x = 0;
      [m.s1, m.s2].forEach(function (s) { var o = s && (s.win || s.lose); if (o && d[o] !== undefined) x = Math.max(x, d[o] + 1); });
      if (m.b === 'GF' && m.r === 2) x = d['GF1-0'] + 1;
      d[m.id] = x;
    });
    return d;
  }

  /* Ordem sugerida de jogo: sempre que houver partida da repescagem com os dois lados definidos, ela vem antes da
   * chave superior (o melhor fica para o fim); depois a disputa de 3º e por último a grande final (na simples, a final).
   * Simula a chave sendo jogada nessa ordem: a cada passo escolhe, entre as partidas cujas origens já foram
   * jogadas, a de maior prioridade. */
  var PRIO = { L: 0, W: 1, '3P': 2, GF: 3 };
  function grupo(t, m) { return t.format === 'single' && m.b === 'W' && m.r === t.rounds ? PRIO.GF : PRIO[m.b]; }   // a final da simples fica depois da disputa de 3º
  function origens(m) {
    var o = [];
    [m.s1, m.s2].forEach(function (s) { var x = s && (s.win || s.lose); if (x) o.push(x); });
    if (m.b === 'GF' && m.r === 2) o.push('GF1-0');
    return o;
  }
  function playOrder(t) {
    var feito = {}, resta = t.matches.slice(), out = [];
    while (resta.length) {
      var prontas = resta.filter(function (m) { return origens(m).every(function (id) { return feito[id]; }); });
      if (!prontas.length) prontas = resta;   // não acontece numa chave bem formada; evita laço infinito
      var m = prontas.sort(function (a, b) { return (grupo(t, a) - grupo(t, b)) || (a.r - b.r) || (a.i - b.i); })[0];
      out.push(m); feito[m.id] = true; resta.splice(resta.indexOf(m), 1);
    }
    return out;
  }

  /* Próxima partida a jogar: entre as prontas, a repescagem tem a vez; depois segue a ordem sugerida. */
  function nextMatch(t, res) {
    res = res || resolve(t);
    var prontas = playOrder(t).filter(function (m) { return res[m.id].state === 'ready'; });
    return prontas.filter(function (m) { return m.b === 'L'; })[0] || prontas[0] || null;
  }

  /* Peso da partida para a chance da carta do caos: 'gf' (grande final; na eliminação simples, a final),
   * 'final' (finais da superior e da repescagem, na dupla) ou 'comum' (o resto, inclusive a disputa de 3º). */
  function matchKind(t, m) {
    if (m.b === 'GF') return 'gf';
    if (m.b === 'W' && m.r === t.rounds) return t.format === 'single' ? 'gf' : 'final';
    if (m.b === 'L') {
      var ult = Math.max.apply(null, t.matches.filter(function (x) { return x.b === 'L'; }).map(function (x) { return x.r; }));
      if (m.r === ult) return 'final';
    }
    return 'comum';
  }

  function champion(t, res) {
    res = res || resolve(t);
    if (t.format === 'single') {
      var f = res['W' + t.rounds + '-0'];
      return f && (f.state === 'done' || f.state === 'auto') && f.winner !== BYE ? f.winner : null;
    }
    var g1 = res['GF1-0'], g2 = res['GF2-0'];
    if (!g1 || g1.state !== 'done' && g1.state !== 'auto') return null;
    if (g2 && g2.state !== 'skip') return g2.state === 'done' ? g2.winner : null;
    return g1.winner !== BYE ? g1.winner : null;
  }

  function isFinished(t, res) {
    res = res || resolve(t);
    if (!champion(t, res)) return false;
    var tp = res['3P1-0'];
    return !(t.thirdPlace && tp && tp.state !== 'done' && tp.state !== 'auto');
  }

  /* Colocação final de cada participante: {id: lugar}. Empates dividem o lugar (ex.: dois 5ºs). */
  function placements(t, res) {
    res = res || resolve(t);
    if (!isFinished(t, res)) return null;
    var champ = champion(t, res);
    var groups = [];   // [[ids...], ...] do melhor para o pior
    function real(x) { return x && x !== BYE; }
    if (t.format === 'single') {
      var fin = res['W' + t.rounds + '-0'];
      groups.push([champ]);
      if (real(fin.loser)) groups.push([fin.loser]);
      var tp = res['3P1-0'];
      if (t.thirdPlace && tp && (tp.state === 'done' || tp.state === 'auto')) {
        if (real(tp.winner)) groups.push([tp.winner]);
        if (real(tp.loser)) groups.push([tp.loser]);
      }
      var startRound = t.thirdPlace ? t.rounds - 2 : t.rounds - 1;
      for (var r = startRound; r >= 1; r--) {
        var g = [];
        t.matches.forEach(function (m) { if (m.b === 'W' && m.r === r && real(res[m.id].loser)) g.push(res[m.id].loser); });
        if (g.length) groups.push(g);
      }
    } else {
      var g1 = res['GF1-0'], g2 = res['GF2-0'];
      var final = g2 && g2.state === 'done' ? g2 : g1;
      groups.push([champ]);
      if (real(final.loser)) groups.push([final.loser]);
      for (var lr = t.lRounds; lr >= 1; lr--) {
        var gg = [];
        t.matches.forEach(function (m) { if (m.b === 'L' && m.r === lr && real(res[m.id].loser)) gg.push(res[m.id].loser); });
        if (gg.length) groups.push(gg);
      }
    }
    var place = 1, out = {};
    groups.forEach(function (g) { g.forEach(function (id) { out[id] = place; }); place += g.length; });
    return out;
  }

  /* Vitórias de cada um (partidas jogadas, sem contar avanço por BYE). */
  function wins(t, res) {
    res = res || resolve(t);
    var w = {};
    t.matches.forEach(function (m) {
      var o = res[m.id];
      if (o.state === 'done') w[o.winner] = (w[o.winner] || 0) + 1;
    });
    return w;
  }

  /* Pontos de colocação com empates: 'best' (todos levam os pontos do melhor lugar do grupo), 'average' ou 'worst'. */
  function placementPoints(table, place, tiedCount, tieMode) {
    function at(p) { return p - 1 < table.length ? Number(table[p - 1]) || 0 : 0; }
    if (tiedCount <= 1 || tieMode === 'best' || !tieMode) return at(place);
    if (tieMode === 'worst') return at(place + tiedCount - 1);
    var s = 0;
    for (var p = place; p < place + tiedCount; p++) s += at(p);
    return Math.round(s / tiedCount * 10) / 10;
  }

  /* Pontuação de um torneio terminado: {id: {place, placePts, wins, winPts, total}}. */
  function score(t, scoring, ids) {
    var res = resolve(t), pl = placements(t, res);
    if (!pl) return null;
    var w = wins(t, res), count = {}, out = {};
    Object.keys(pl).forEach(function (id) { count[pl[id]] = (count[pl[id]] || 0) + 1; });
    (ids || Object.keys(pl)).forEach(function (id) {
      if (pl[id] === undefined) return;
      var pp = placementPoints(scoring.placement || [], pl[id], count[pl[id]], scoring.tieMode);
      var wp = (w[id] || 0) * (Number(scoring.winBonus) || 0);
      out[id] = { place: pl[id], placePts: pp, wins: w[id] || 0, winPts: wp, total: Math.round((pp + wp) * 10) / 10 };
    });
    return out;
  }

  /* Tabela padrão: N, N-1, ..., 1 (do primeiro ao último). */
  function linearTable(n) { var t = []; for (var i = n; i >= 1; i--) t.push(i); return t; }

  function roundName(t, m) {
    if (m.b === 'GF') return m.r === 2 ? 'Final (reset)' : 'Grande Final';
    if (m.b === '3P') return 'Disputa de 3º';
    if (m.b === 'W') {
      var left = t.rounds - m.r;
      if (t.format === 'single') return left === 0 ? 'Final' : left === 1 ? 'Semifinal' : left === 2 ? 'Quartas' : 'Rodada ' + m.r;
      return left === 0 ? 'Final da Superior' : left === 1 ? 'Semi da Superior' : 'Superior R' + m.r;
    }
    if (m.r === t.lRounds) return 'Final da Repescagem';
    if (m.r === t.lRounds - 1) return 'Semi da Repescagem';
    return 'Repescagem R' + m.r;
  }

  root.Bracket = {
    BYE: BYE, nextPow2: nextPow2, seedOrder: seedOrder, slotsFromSeeds: slotsFromSeeds, slotsDirect: slotsDirect,
    shuffle: shuffle, build: build, resolve: resolve, downstream: downstream, setResult: setResult,
    playOrder: playOrder, nextMatch: nextMatch, matchKind: matchKind, champion: champion, isFinished: isFinished, placements: placements, wins: wins,
    placementPoints: placementPoints, score: score, linearTable: linearTable, roundName: roundName
  };
})(typeof window !== 'undefined' ? window : this);
