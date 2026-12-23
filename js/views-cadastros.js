/* Copa God Gamer — cadastros: guerreiros (participantes), jogos e cartas do caos. */
(function (root) {
  'use strict';
  var h = UI.h, App = root.App;

  /* ---------------- guerreiros ---------------- */
  App.route(/^#\/guerreiros$/, function (v) {
    var s = Store.state;
    v.appendChild(h('div.row.between',
      h('div', h('h1.flame-text', 'Guerreiros'), h('p.sub', 'Quem entra na arena. Nome, apelido, cor e foto.')),
      h('button.fire', { on: { click: function () { editParticipant(null); } } }, '+ Novo guerreiro')));
    if (!s.participants.length) { v.appendChild(h('div.empty', 'Nenhum guerreiro ainda. Clique em "+ Novo guerreiro".')); return; }
    var active = s.participants.filter(function (p) { return !p.retired; }), retired = s.participants.filter(function (p) { return p.retired; });
    function tile(p) {
      var titles = s.cups.filter(function (c) { return c.championId === p.id; }).length;
      return h('div.panel.tile', { style: p.retired ? { opacity: .55 } : null, on: { click: function () { editParticipant(p); } } },
        h('div.entity', UI.avatar(p, 'lg'),
          h('div', h('div.name', p.name), p.nick ? h('div.muted', '"' + p.nick + '"') : null,
            titles ? h('div.badge.gold', { style: { marginTop: '6px' } }, '👑 ' + titles + (titles > 1 ? ' títulos' : ' título')) : null)));
    }
    v.appendChild(h('div.grid.g3', active.map(tile)));
    if (retired.length) {
      v.appendChild(h('h3', { style: { marginTop: '28px' } }, '🪦 Aposentados'));
      v.appendChild(h('p.small.muted', 'Continuam no histórico e nas estatísticas, mas não aparecem nas copas novas. Clique para trazer de volta.'));
      v.appendChild(h('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' } }, retired.map(tile)));
    }
  });

  function editParticipant(p) {
    var s = Store.state, isNew = !p;
    var d = p ? JSON.parse(JSON.stringify(p)) : { id: Store.uid('p'), name: '', nick: '', photo: null, color: '#ff5a1f' };
    var m, name = h('input', { type: 'text', value: d.name, placeholder: 'Nome do guerreiro' });
    var nick = h('input', { type: 'text', value: d.nick || '', placeholder: 'Apelido / título (opcional)' });
    var color = h('input', { type: 'color', value: d.color || '#ff5a1f', style: { width: '64px', height: '40px', background: 'none', border: 0 } });
    var body = h('form', { on: { submit: function (e) {
        e.preventDefault();
        d.name = name.value.trim(); d.nick = nick.value.trim(); d.color = color.value;
        if (!d.name) { UI.toast('Dê um nome ao guerreiro.'); return; }
        if (isNew) s.participants.push(d); else Object.assign(p, d);
        App.save(); Sfx.boom(); m.close(); App.render();
      } } },
      h('h2', isNew ? 'Novo guerreiro' : 'Editar guerreiro'),
      h('div.row', { style: { alignItems: 'flex-start', gap: '22px' } },
        UI.imagePicker(d.photo, function (x) { d.photo = x; }, { round: true, label: '+ foto', max: 320 }),
        h('div', { style: { flex: 1 } }, h('label', 'Nome'), name, h('label', 'Apelido'), nick, h('label', 'Cor'), color)),
      h('div.row.between', { style: { marginTop: '18px' } },
        !isNew ? h('button.danger', { type: 'button', on: { click: function () {
          var used = s.cups.some(function (c) { return c.participantIds.indexOf(p.id) >= 0; });
          if (used) {   // já jogou: aposenta em vez de apagar, para o histórico continuar com o nome e a foto
            UI.confirm(p.retired ? 'Trazer ' + p.name + ' de volta?' : 'Aposentar ' + p.name + '?',
              p.retired ? 'Volta a aparecer nas copas novas.' : 'Já jogou copas, então fica no histórico e nas estatísticas, mas some das copas novas. Dá para desfazer depois.',
              p.retired ? 'Trazer de volta' : 'Aposentar').then(function (ok) {
              if (!ok) return; p.retired = !p.retired; App.save(); m.close(); App.render();
            });
            return;
          }
          UI.confirm('Remover ' + p.name + '?', '', 'Remover', true).then(function (ok) {
            if (!ok) return;
            s.participants.splice(s.participants.indexOf(p), 1); App.save(); m.close(); App.render();
          });
        } } }, s.cups.some(function (c) { return c.participantIds.indexOf(p.id) >= 0; }) ? (p.retired ? 'Tirar da aposentadoria' : 'Aposentar') : 'Remover') : h('span'),
        h('div.row', h('button.ghost', { type: 'button', on: { click: function () { m.close(); } } }, 'Cancelar'), h('button.fire', { type: 'submit' }, 'Salvar'))));
    m = UI.modal(body);
    setTimeout(function () { name.focus(); }, 30);
  }

  /* ---------------- jogos ---------------- */
  App.route(/^#\/jogos$/, function (v) {
    var s = Store.state;
    v.appendChild(h('div.row.between',
      h('div', h('h1.flame-text', 'Arsenal de Jogos'), h('p.sub', 'Os jogos que podem cair na roleta. Capa e regras da casa opcionais.')),
      h('button.fire', { on: { click: function () { editGame(null); } } }, '+ Novo jogo')));
    if (!s.games.length) { v.appendChild(h('div.empty', 'Nenhum jogo ainda.')); return; }
    v.appendChild(h('div.grid.g4', s.games.map(function (g) {
      var played = 0;
      s.cups.forEach(function (c) { (c.tournaments || []).forEach(function (t) { if (t.gameId === g.id) played++; }); });
      return h('div.tile', { on: { click: function () { editGame(g); } } }, UI.cover(g),
        h('div.cap', g.name), played ? h('div.center.small.muted', played + (played > 1 ? ' minitorneios' : ' minitorneio')) : null);
    })));
  });

  function editGame(g) {
    var s = Store.state, isNew = !g;
    var d = g ? JSON.parse(JSON.stringify(g)) : { id: Store.uid('g'), name: '', cover: null, notes: '', format: '' };
    var m, name = h('input', { type: 'text', value: d.name, placeholder: 'Nome do jogo' });
    var notes = h('textarea', { placeholder: 'Regras da casa: personagens banidos, modo, número de vidas, melhor de 3...' }, d.notes || '');
    var fmt = h('select',
      h('option', { value: '' }, 'Usar o padrão da copa'),
      h('option', { value: 'double' }, 'Sempre dupla eliminação'),
      h('option', { value: 'single' }, 'Sempre eliminação simples'));
    fmt.value = d.format || '';
    var body = h('form', { on: { submit: function (e) {
        e.preventDefault();
        d.name = name.value.trim(); d.notes = notes.value; d.format = fmt.value;
        if (!d.name) { UI.toast('Dê um nome ao jogo.'); return; }
        if (isNew) s.games.push(d); else Object.assign(g, d);
        App.save(); Sfx.boom(); m.close(); App.render();
      } } },
      h('h2', isNew ? 'Novo jogo' : 'Editar jogo'),
      h('div.row', { style: { alignItems: 'flex-start', gap: '22px' } },
        UI.imagePicker(d.cover, function (x) { d.cover = x; }, { w: '120px', h: '160px', label: '+ capa', max: 480 }),
        h('div', { style: { flex: 1 } }, h('label', 'Nome'), name, h('label', 'Formato'), fmt, h('label', 'Regras da casa'), notes)),
      h('div.row.between', { style: { marginTop: '18px' } },
        !isNew ? h('button.danger', { type: 'button', on: { click: function () {
          UI.confirm('Remover ' + g.name + '?', '', 'Remover', true).then(function (ok) {
            if (!ok) return;
            s.games.splice(s.games.indexOf(g), 1);
            s.cups.forEach(function (c) { c.gamePoolIds = c.gamePoolIds.filter(function (x) { return x !== g.id; }); });
            App.save(); m.close(); App.render();
          });
        } } }, 'Remover') : h('span'),
        h('div.row', h('button.ghost', { type: 'button', on: { click: function () { m.close(); } } }, 'Cancelar'), h('button.fire', { type: 'submit' }, 'Salvar'))));
    m = UI.modal(body);
    setTimeout(function () { name.focus(); }, 30);
  }

  /* ---------------- cartas do caos ---------------- */
  var RAR = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária' };
  App.RAR = RAR;
  App.cardEl = function (c, big) {
    var longo = (c.effect || '').length > 105 || App.cardTags(c).length > 1;
    return h('div.ccard.r-' + (c.rarity || 'comum') + (big ? '.big' : '') + (c.active === false ? '.off' : '') + (longo ? '.longo' : ''),
      h('div.art', c.image ? h('img', { src: c.image, alt: '' }) : (c.emoji || '🔥')),
      h('div.cname', c.name),
      h('div.ceff', c.effect),
      (function () { var t = App.cardTags(c); return t.length ? h('div.ctags', t.map(function (x) { return h('span', x); })) : null; })(),
      h('div.crar', RAR[c.rarity] || 'Comum'));
  };

  App.route(/^#\/cartas$/, function (v) {
    var s = Store.state;
    v.appendChild(h('div.row.between',
      h('div', h('h1.flame-text', 'Cartas do Caos'), h('p.sub', 'Efeitos que bagunçam as partidas. Crie as suas, com imagem e raridade.')),
      h('div.row',
        h('button.gold', { on: { click: function () { App.drawCard(null); } } }, '🎴 Sortear carta'),
        h('button.fire', { on: { click: function () { editCard(null); } } }, '+ Nova carta'))));
    var on = s.cards.filter(function (c) { return c.active !== false; }).length;
    v.appendChild(h('p.muted', on + ' de ' + s.cards.length + ' cartas ativas no baralho. Clique numa carta para editar.'));
    v.appendChild(h('div.row', { style: { gap: '18px', alignItems: 'stretch' } }, s.cards.map(function (c) {
      var el = App.cardEl(c);
      el.addEventListener('click', function () { editCard(c); });
      return el;
    })));
  });

  function editCard(c) {
    var s = Store.state, isNew = !c;
    var d = c ? JSON.parse(JSON.stringify(c)) : { id: Store.uid('c'), name: '', effect: '', rarity: 'comum', emoji: '🔥', image: null, active: true, first: true, especial: '', pts: null, sorteio: null };
    var m, name = h('input', { type: 'text', value: d.name, placeholder: 'Nome da carta' });
    var eff = h('textarea', { placeholder: 'O que acontece quando ela é sorteada' }, d.effect);
    var emoji = h('input', { type: 'text', value: d.emoji || '', style: { width: '90px' } });
    var rar = h('select', Object.keys(RAR).map(function (k) { return h('option', { value: k }, RAR[k]); }));
    rar.value = d.rarity;
    var act = h('input', { type: 'checkbox', checked: d.active !== false });
    var first = h('input', { type: 'checkbox', checked: d.first !== false });
    var esp = h('select', Object.keys(App.ESPECIAIS).map(function (k) { return h('option', { value: k }, App.ESPECIAIS[k]); }));
    esp.value = d.especial || '';
    var ptW = h('input', { type: 'number', step: 1, value: d.pts ? d.pts.win : 1, style: { width: '90px' } });
    var ptL = h('input', { type: 'number', step: 1, value: d.pts ? d.pts.lose : 0, style: { width: '90px' } });
    var multaIn = h('input', { type: 'number', min: 1, step: 1, value: d.multa || 1, style: { width: '90px' } });
    var multaBox = h('div', h('label', 'Pontos perdidos por quem for acusado'), multaIn, h('p.small.muted', 'Uma vez só por partida: acusar de novo não soma.'));
    var ptsBox = h('div.row', h('div', h('label', 'Vencedor ganha'), ptW), h('div', h('label', 'Perdedor ganha (negativo tira)'), ptL));
    var sItens = h('input', { type: 'text', value: d.sorteio ? d.sorteio.itens.join(', ') : '', placeholder: 'ex.: A, B, X, Y, L, R' });
    var sQtd = h('input', { type: 'number', min: 1, step: 1, value: d.sorteio ? d.sorteio.qtd || 1 : 1, style: { width: '80px' } });
    var sPorJ = h('input', { type: 'checkbox', checked: !!(d.sorteio && d.sorteio.porJogador) });
    var sPlat = h('input', { type: 'checkbox', checked: !!(d.sorteio && d.sorteio.plateia) });
    var sRer = h('input', { type: 'checkbox', checked: !!(d.sorteio && d.sorteio.rerrolar) });
    var preview = h('div');
    function upd() {
      d.name = name.value || 'Sem nome'; d.effect = eff.value; d.emoji = emoji.value; d.rarity = rar.value; d.active = act.checked;
      d.first = first.checked; d.especial = esp.value;
      d.pts = esp.value === 'pontos' ? { win: Number(ptW.value) || 0, lose: Number(ptL.value) || 0 } : null;
      var itens = sItens.value.split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
      d.sorteio = itens.length || sPlat.checked ? { itens: sPlat.checked ? [] : itens, qtd: Math.max(1, Number(sQtd.value) || 1), porJogador: sPorJ.checked, plateia: sPlat.checked, rerrolar: sRer.checked } : null;
      sItens.disabled = sPlat.checked;
      ptsBox.style.display = esp.value === 'pontos' ? '' : 'none';
      d.multa = esp.value === 'penalidade' ? Math.max(1, Math.round(Number(multaIn.value) || 1)) : null;
      multaBox.style.display = esp.value === 'penalidade' ? '' : 'none';
      sQtd.disabled = sPorJ.checked;
      UI.clear(preview).appendChild(App.cardEl(d));
    }
    [name, eff, emoji, rar, act, first, esp, ptW, ptL, multaIn, sItens, sQtd, sPorJ, sPlat, sRer].forEach(function (x) { x.addEventListener('input', upd); x.addEventListener('change', upd); });
    var body = h('form', { on: { submit: function (e) {
        e.preventDefault(); upd(); d.name = name.value.trim();
        if (!d.name) { UI.toast('Dê um nome à carta.'); return; }
        if (isNew) s.cards.push(d); else Object.assign(c, d);
        App.save(); Sfx.card(); m.close(); App.render();
      } } },
      h('h2', isNew ? 'Nova carta do caos' : 'Editar carta'),
      h('div.row', { style: { alignItems: 'flex-start', gap: '22px' } },
        h('div', { style: { flex: 1, minWidth: '260px' } },
          h('label', 'Nome'), name, h('label', 'Efeito'), eff,
          h('div.row', h('div', h('label', 'Raridade'), rar), h('div', h('label', 'Emoji (sem imagem)'), emoji)),
          h('label', 'O que o app faz sozinho'), esp, ptsBox, multaBox,
          h('label', 'Sortear na hora (opcional)'), sItens,
          h('div.row', h('div', h('label', 'Quantos'), sQtd), h('label.check', { style: { marginTop: '26px' } }, sPorJ, 'Um para cada jogador'), h('label.check', { style: { marginTop: '26px' } }, sPlat, 'Sortear entre a plateia'), h('label.check', { style: { marginTop: '26px' } }, sRer, 'Permitir rerrolar')),
          h('p.small.muted', 'Itens separados por vírgula. Ao revelar a carta aparece um botão que sorteia (um botão do controle, uma letra...). Com “Sortear entre a plateia” a lista é ignorada: sai quem não joga a partida, sem repetir ninguém.'),
          h('label', 'Imagem'), UI.imagePicker(d.image, function (x) { d.image = x; upd(); }, { w: '150px', h: '100px', max: 512 }),
          h('label.check', act, 'Ativa no baralho'),
          h('label.check', first, 'Pode sair no 1º minitorneio'),
          h('p.small.muted', 'Desmarque para cartas que dependem do ranking (no 1º minitorneio ninguém tem pontos ainda).')),
        preview),
      h('div.row.between', { style: { marginTop: '18px' } },
        !isNew ? h('button.danger', { type: 'button', on: { click: function () {
          UI.confirm('Remover a carta ' + c.name + '?', 'O diário do caos das copas antigas continua mostrando o nome dela.', 'Remover', true).then(function (ok) {
            if (!ok) return; s.cards.splice(s.cards.indexOf(c), 1); App.save(); m.close(); App.render();
          });
        } } }, 'Remover') : h('span'),
        h('div.row',
          h('button.gold', { type: 'button', title: 'Revela a carta como no sorteio, com o que ela faz sozinha (nada é gravado)', on: { click: function () {
            upd(); App.drawCard({ carta: JSON.parse(JSON.stringify(d)) });
          } } }, '👁 Prévia'),
          h('button.ghost', { type: 'button', on: { click: function () { m.close(); } } }, 'Cancelar'), h('button.fire', { type: 'submit' }, 'Salvar'))));
    m = UI.modal(body, { wide: true });
    upd();
    setTimeout(function () { name.focus(); }, 30);
  }
})(window);
