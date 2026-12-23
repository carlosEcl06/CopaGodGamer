/* Testes do motor de chaveamento. Rode com: cjs tests/bracket_test.js  (ou abra tests/index.html no navegador).
 * Simula centenas de torneios com resultados aleatórios, nos dois formatos e de 2 a 33 participantes, e confere
 * as invariantes: termina, ninguém joga contra si mesmo, todos recebem colocação, lugares coerentes, desfazer funciona. */
var out = [];
function log(s) { out.push(s); if (typeof print !== 'undefined') print(s); else if (typeof console !== 'undefined') console.log(s); }
function run(B) {
  var fails = 0, checks = 0, seed = 12345;
  function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  function ok(cond, msg) { checks++; if (!cond) { fails++; log('FALHOU: ' + msg); } }
  function ids(n) { var a = []; for (var i = 0; i < n; i++) a.push('p' + i); return a; }

  function playAll(t, guard) {
    var n = 0;
    while (!B.isFinished(t) && n++ < 500) {
      var res = B.resolve(t), ready = B.playOrder(t).filter(function (m) { return res[m.id].state === 'ready'; });
      if (!ready.length) return false;
      var m = B.nextMatch(t, res), o = res[m.id];
      ok(ready.indexOf(m) >= 0, 'próxima partida está pronta: ' + m.id);
      ok(m.b === 'L' || !ready.some(function (x) { return x.b === 'L'; }), 'repescagem pronta tem a vez sobre ' + m.id);
      ok(o.p1 !== o.p2, 'mesmo jogador dos dois lados em ' + m.id);
      B.setResult(t, m.id, rnd() < 0.5 ? o.p1 : o.p2);
    }
    return B.isFinished(t);
  }

  ['double', 'single'].forEach(function (format) {
    for (var n = 2; n <= 33; n++) {
      for (var rep = 0; rep < 6; rep++) {
        var people = B.shuffle(ids(n), rnd);
        var slots = rep % 2 ? B.slotsDirect(people) : B.slotsFromSeeds(people);
        var t = B.build(slots, { format: format, thirdPlace: rep % 3 !== 2, reset: rep % 3 !== 1 });
        var tag = format + ' n=' + n + ' rep=' + rep;
        var ord = B.playOrder(t), pos = {};
        ord.forEach(function (x, k) { pos[x.id] = k; });
        ok(ord.length === t.matches.length, 'ordem tem todas as partidas ' + tag);
        t.matches.forEach(function (x) {
          [x.s1, x.s2].forEach(function (sx) { var src = sx && (sx.win || sx.lose); if (src) ok(pos[src] < pos[x.id], 'ordem: ' + src + ' antes de ' + x.id + ' ' + tag); });
          var k = B.matchKind(t, x);
          ok(k === 'gf' ? (x.b === 'GF' || (format === 'single' && x.b === 'W' && x.r === t.rounds)) : x.b !== 'GF', 'tipo ' + k + ' de ' + x.id + ' ' + tag);
        });
        ok(B.matchKind(t, ord[ord.length - 1]) === 'gf', 'grande final por último ' + tag);
        ok(playAll(t), tag + ': não terminou');
        var pl = B.placements(t);
        ok(pl && Object.keys(pl).length === n, tag + ': colocações para ' + (pl ? Object.keys(pl).length : 0) + ' de ' + n);
        var champs = 0;
        Object.keys(pl || {}).forEach(function (k) { if (pl[k] === 1) champs++; ok(pl[k] >= 1 && pl[k] <= n, tag + ': lugar fora da faixa'); });
        ok(champs === 1, tag + ': campeões = ' + champs);
        if (n >= 3 && format === 'double') {
          var thirds = 0; Object.keys(pl).forEach(function (k) { if (pl[k] === 3) thirds++; });
          ok(thirds === 1, tag + ': terceiros = ' + thirds);
        }
        // em dupla eliminação ninguém é eliminado com uma derrota só (exceto o vice que perdeu a final... que perdeu 2 ou 1 se reset desligado)
        if (format === 'double') {
          var res = B.resolve(t), losses = {};
          t.matches.forEach(function (m) { var o = res[m.id]; if (o.state === 'done') losses[o.loser] = (losses[o.loser] || 0) + 1; });
          Object.keys(pl).forEach(function (k) {
            if (pl[k] > 2) ok((losses[k] || 0) === 2, tag + ': ' + k + ' eliminado com ' + (losses[k] || 0) + ' derrotas');
          });
        }
        // pontuação: soma coerente
        var sc = B.score(t, { placement: B.linearTable(n), winBonus: 1, tieMode: 'best' });
        Object.keys(sc).forEach(function (k) { ok(sc[k].total === sc[k].placePts + sc[k].winPts, tag + ': total errado'); });
        // desfazer a primeira partida jogada apaga o que dependia dela e o torneio volta a não ter campeão
        var first = B.playOrder(t).filter(function (m) { return m.res; })[0];
        if (first) {
          B.setResult(t, first.id, null);
          ok(!B.isFinished(t) || n === 2 && false, tag + ': ainda terminado depois de desfazer');
          ok(playAll(t), tag + ': não terminou depois de desfazer e rejogar');
        }
      }
    }
  });

  // casos conhecidos
  var t4 = B.build(B.slotsFromSeeds(['A', 'B', 'C', 'D']), { format: 'double', reset: true });
  ok(t4.matches.length === 2 + 1 + 1 + 1 + 1 + 1, 'dupla com 4: 7 partidas (W1x2, W2, L1, L2, GF, reset), tem ' + t4.matches.length);
  ok(JSON.stringify(B.seedOrder(8)) === '[1,8,4,5,2,7,3,6]', 'ordem de cabeças de chave de 8');
  // reset: quem vem da repescagem vence a 1ª final -> final de reset
  var t = B.build(['A', 'B', 'C', 'D'], { format: 'double', reset: true });
  B.setResult(t, 'W1-0', 'A'); B.setResult(t, 'W1-1', 'C'); B.setResult(t, 'W2-0', 'A');
  B.setResult(t, 'L1-0', 'B'); B.setResult(t, 'L2-0', 'B');
  var r = B.resolve(t);
  ok(r['GF1-0'].p1 === 'A' && r['GF1-0'].p2 === 'B', 'final: A x B');
  B.setResult(t, 'GF1-0', 'B');
  r = B.resolve(t);
  ok(r['GF2-0'].state === 'ready', 'reset fica pronta quando a repescagem vence');
  ok(!B.isFinished(t), 'sem campeão antes do reset');
  B.setResult(t, 'GF2-0', 'B');
  var pl = B.placements(t);
  ok(pl.B === 1 && pl.A === 2 && pl.C === 3 && pl.D === 4, 'colocações do reset: ' + JSON.stringify(pl));
  var sc = B.score(t, { placement: [4, 3, 2, 1], winBonus: 1 });
  ok(sc.B.wins === 4 && sc.B.total === 8, 'B: 4 vitórias (L1, L2, GF, reset) + 4 = 8, deu ' + JSON.stringify(sc.B));
  // empates
  ok(B.placementPoints([8, 7, 6, 5, 4, 3], 5, 2, 'best') === 4, 'empate best');
  ok(B.placementPoints([8, 7, 6, 5, 4, 3], 5, 2, 'average') === 3.5, 'empate média');
  ok(B.placementPoints([8, 7, 6, 5, 4, 3], 5, 2, 'worst') === 3, 'empate worst');

  log((fails ? 'FALHAS: ' + fails : 'TUDO OK') + ' (' + checks + ' verificações)');
  return fails;
}
if (typeof imports !== 'undefined') {   // cjs/gjs: carrega o motor pelo caminho do arquivo
  var GLib = imports.gi.GLib;
  var here = GLib.path_get_dirname(imports.system.programInvocationName || '');
  var src = GLib.file_get_contents(GLib.build_filenamev([here, '..', 'js', 'bracket.js']))[1];
  var code = (typeof TextDecoder !== 'undefined') ? new TextDecoder().decode(src) : imports.byteArray.toString(src);
  var window = {};
  (new Function('window', code))(window);
  var f = run(window.Bracket);
  imports.system.exit(f ? 1 : 0);
} else if (typeof window !== 'undefined' && window.Bracket) {
  window.addEventListener('load', function () { run(window.Bracket); document.body.textContent = out.join('\n'); });
}
