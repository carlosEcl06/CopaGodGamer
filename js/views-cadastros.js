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
    return h('div.ccard.r-' + (c.rarity || 'comum') + (big ? '.big' : '') + (c.active === false ? '.off' : ''),
      h('div.art', c.image ? h('img', { src: c.image, alt: '' }) : (c.emoji || '🔥')),
      h('div.cname', c.name),
      h('div.ceff', c.effect),
      c.points ? h('div.center', h('span.badge.fire', (c.points > 0 ? '+' : '') + c.points + ' pts')) : null,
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
    var d = c ? JSON.parse(JSON.stringify(c)) : { id: Store.uid('c'), name: '', effect: '', rarity: 'comum', emoji: '🔥', image: null, points: 0, active: true };
    var m, name = h('input', { type: 'text', value: d.name, placeholder: 'Nome da carta' });
    var eff = h('textarea', { placeholder: 'O que acontece quando ela é sorteada' }, d.effect);
    var emoji = h('input', { type: 'text', value: d.emoji || '', style: { width: '90px' } });
    var pts = h('input', { type: 'number', step: 1, value: d.points || 0 });
    var rar = h('select', Object.keys(RAR).map(function (k) { return h('option', { value: k }, RAR[k]); }));
    rar.value = d.rarity;
    var act = h('input', { type: 'checkbox', checked: d.active !== false });
    var preview = h('div');
    function upd() {
      d.name = name.value || 'Sem nome'; d.effect = eff.value; d.emoji = emoji.value; d.rarity = rar.value; d.points = Number(pts.value) || 0; d.active = act.checked;
      UI.clear(preview).appendChild(App.cardEl(d));
    }
    [name, eff, emoji, pts, rar, act].forEach(function (x) { x.addEventListener('input', upd); x.addEventListener('change', upd); });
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
          h('div.row', h('div', h('label', 'Raridade'), rar), h('div', h('label', 'Emoji (sem imagem)'), emoji),
            h('div', h('label', 'Pontos sugeridos'), pts)),
          h('p.small.muted', 'Pontos sugeridos: ao sortear, a tela oferece aplicar esse ajuste (+ ou -) a um jogador. Deixe 0 se o efeito não mexe em pontos.'),
          h('label', 'Imagem'), UI.imagePicker(d.image, function (x) { d.image = x; upd(); }, { w: '150px', h: '100px', max: 512 }),
          h('label.check', act, 'Ativa no baralho')),
        preview),
      h('div.row.between', { style: { marginTop: '18px' } },
        !isNew ? h('button.danger', { type: 'button', on: { click: function () {
          UI.confirm('Remover a carta ' + c.name + '?', '', 'Remover', true).then(function (ok) {
            if (!ok) return; s.cards.splice(s.cards.indexOf(c), 1); App.save(); m.close(); App.render();
          });
        } } }, 'Remover') : h('span'),
        h('div.row', h('button.ghost', { type: 'button', on: { click: function () { m.close(); } } }, 'Cancelar'), h('button.fire', { type: 'submit' }, 'Salvar'))));
    m = UI.modal(body, { wide: true });
    upd();
    setTimeout(function () { name.focus(); }, 30);
  }

  /* Sorteia uma carta (respeitando raridade e, se pedido, sem repetir as já usadas). */
  App.pickCard = function (exclude) {
    var s = Store.state, w = s.settings.rarityWeights;
    var pool = s.cards.filter(function (c) { return c.active !== false && (!exclude || exclude.indexOf(c.id) < 0); });
    if (!pool.length) pool = s.cards.filter(function (c) { return c.active !== false; });
    if (!pool.length) return null;
    var total = 0;
    pool.forEach(function (c) { total += Number(w[c.rarity] || 1) || 0.0001; });
    var r = Math.random() * total;
    for (var i = 0; i < pool.length; i++) { r -= Number(w[pool[i].rarity] || 1) || 0.0001; if (r <= 0) return pool[i]; }
    return pool[pool.length - 1];
  };

  /* Revela uma carta com animação. ctx (opcional): {cup, tour, match, players: [ids]} para registrar e aplicar pontos. */
  App.drawCard = function (ctx) {
    var used = [];
    if (ctx && ctx.cup && ctx.cup.chaos.noRepeat) {
      ctx.cup.tournaments.forEach(function (t) { (t.chaos || []).forEach(function (x) { used.push(x.cardId); }); });
    }
    var c = App.pickCard(used);
    if (!c) { UI.toast('Não há cartas ativas no baralho.'); return; }
    var front = App.cardEl(c, true); front.classList.add('front');
    var back = h('div.ccard.big.card-back', '☠');
    var flip = h('div.flip', back, front);
    var actions = h('div.row', { style: { justifyContent: 'center', marginTop: '18px', opacity: 0, transition: 'opacity .4s' } });
    var m = UI.modal(h('div.center', h('h2.flame-text', { style: { fontFamily: 'var(--font-title)', fontSize: '44px' } }, 'Carta do Caos!'),
      h('div.flip-wrap', { style: { display: 'flex', justifyContent: 'center' } }, flip), actions), { bare: true });
    Sfx.whoosh(0.7);
    setTimeout(function () {
      flip.classList.add('done'); Sfx.card();
      setTimeout(function () {
        Fx.burstAt(flip, { count: c.rarity === 'lendaria' ? 220 : 110, power: c.rarity === 'lendaria' ? 14 : 9, hue: c.rarity === 'lendaria' ? 35 : c.rarity === 'epica' ? 280 : c.rarity === 'rara' ? 205 : 18 });
        if (c.rarity === 'lendaria') { Sfx.riff(); Fx.shake(); }
        actions.style.opacity = 1;
      }, 500);
    }, 900);
    if (ctx && ctx.tour) {
      ctx.tour.chaos = ctx.tour.chaos || [];
      ctx.tour.chaos.push({ id: Store.uid('k'), matchId: ctx.match ? ctx.match.id : null, cardId: c.id, at: Date.now() });
      App.save();
    }
    if (ctx && ctx.cup && ctx.players && ctx.players.length) {
      var who = h('select', ctx.players.map(function (pid) { return h('option', { value: pid }, App.pname(pid)); }));
      var amt = h('input', { type: 'number', step: 1, value: c.points || 1 });
      actions.appendChild(h('div.panel.row', { style: { padding: '10px 16px' } },
        h('span.small', 'Ajuste de pontos:'), amt, who,
        h('button.gold.tiny', { on: { click: function () {
          var n = Number(amt.value) || 0; if (!n) return;
          ctx.cup.adjustments.push({ id: Store.uid('a'), pid: who.value, points: n, reason: 'Carta: ' + c.name, tIndex: ctx.cup.tournaments.indexOf(ctx.tour), at: Date.now() });
          App.save(); UI.toast((n > 0 ? '+' : '') + n + ' pts para ' + App.pname(who.value)); Sfx.boom();
        } } }, 'Aplicar')));
    }
    actions.appendChild(h('button.fire', { on: { click: function () { m.close(); if (ctx && ctx.after) ctx.after(); } } }, 'Que comece o caos!'));
  };
})(window);
