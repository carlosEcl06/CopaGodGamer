/* Copa God Gamer — dados: um único objeto de estado, salvo no IndexedDB do navegador (com localStorage de reserva).
 * Imagens ficam dentro do estado como data URLs já reduzidas, então exportar/importar um arquivo .json leva tudo. */
(function (root) {
  'use strict';
  var DB = 'copa-god-gamer', STORE = 'kv', KEY = 'state', LS = 'copa-god-gamer-state';
  var VERSION = 6;

  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* Baralho padrão. Campos além do texto:
   *  first:    pode sair no 1º minitorneio (false para cartas que dependem do ranking)
   *  especial: o que o app faz sozinho — 'pontos' (vencedor/perdedor ganham pts), 'ira' (vencedor rouba 1 do líder),
   *            'profecia' (palpites da plateia valem ±1), 'arena' (gira a roleta de jogos), 'dobro' (puxa mais duas)
   *  pts:      {win, lose} para especial 'pontos'
   *  sorteio:  {itens: [...], qtd: n, porJogador: bool} — o app sorteia na hora (botão, letra...) */
  var LETRAS = 'A B C D E F G H I J K L M N O P R S T V Z'.split(' ');
  var TECNICO = 'Um técnico é sorteado na plateia para cada jogador: ele pode gritar instruções a partida inteira. O resto da plateia fica quieta.';
  var ENGLISH = 'Durante a partida, os dois jogadores só podem falar em inglês. Escapou português, é acusado e perde 1 ponto na copa (uma vez só por partida).';
  var ENGLISH_V3 = 'Durante a partida, os dois jogadores só podem falar em inglês. Escapou português, a plateia vaia.';
  var TECNICO_V2 = 'Cada jogador escolhe alguém da plateia para ser seu técnico, que pode gritar instruções a partida inteira. O resto da plateia fica quieta.';
  var DEFAULT_CARDS = [
    { name: 'Pick do Inimigo', effect: 'Cada jogador escolhe o personagem (ou time, carro, deck...) do adversário.', rarity: 'rara', emoji: '😈' },
    { name: 'Narrador Oficial', effect: 'Quem perdeu a última partida narra esta ao vivo, com emoção de final de campeonato.', rarity: 'comum', emoji: '🎙️' },
    { name: 'Torcida Organizada', effect: 'A plateia escolhe o personagem do jogador mais bem colocado na copa (entre os dois desta partida).', rarity: 'comum', emoji: '📣', first: false },
    { name: 'Pacto Sombrio', effect: 'O vencedor desta partida ganha +2 pontos na copa e o perdedor perde 1.', rarity: 'epica', emoji: '🕯️', especial: 'pontos', pts: { win: 2, lose: -1 } },
    { name: 'Botão Proibido', effect: 'Um botão é sorteado e fica proibido para os dois jogadores durante a partida.', rarity: 'comum', emoji: '🚫', sorteio: { itens: ['A', 'B', 'X', 'Y', 'L', 'R', 'ZL', 'ZR'], qtd: 1, rerrolar: true } },
    { name: 'Aquecimento de Guerreiro', effect: 'Antes da partida, os dois fazem 10 polichinelos. A plateia conta.', rarity: 'comum', emoji: '💪' },
    { name: 'Profecia', effect: 'Antes da partida, cada guerreiro da plateia crava quem vai vencer. Quem acertar ganha 1 ponto na copa; quem errar perde 1.', rarity: 'rara', emoji: '🔮', especial: 'profecia' },
    { name: 'Ira dos Deuses', effect: 'O vencedor desta partida rouba 1 ponto de quem estiver em 1º na copa (se não for ele mesmo). Empate no topo: todos os líderes perdem 1.', rarity: 'lendaria', emoji: '⚡', especial: 'ira', first: false },
    { name: 'Melhor de Três', effect: 'Esta partida vira melhor de 3: leva quem vencer duas.', rarity: 'rara', emoji: '3️⃣' },
    { name: 'Mudança de Arena', effect: 'Esta partida é disputada em outro jogo, sorteado agora na roleta.', rarity: 'epica', emoji: '🎡', especial: 'arena' },
    { name: 'Tudo Aleatório', effect: 'Personagens, fases, mapas, carros, armas: o que o jogo deixar sortear, vai no aleatório.', rarity: 'comum', emoji: '🎲' },
    { name: 'Espelho', effect: 'Um personagem sorteado (pelo aleatório do jogo) é usado pelos dois jogadores.', rarity: 'comum', emoji: '🪞' },
    { name: 'O Pior Mapa', effect: 'Jogadores e plateia entram em consenso sobre o pior mapa (fase, pista, arena...) deste jogo. A partida é nele.', rarity: 'rara', emoji: '🗺️' },
    { name: 'Caos em Dobro', effect: 'Sozinha, esta carta não faz nada: puxe mais duas e aplique as duas. Se uma contrariar a outra, vale a primeira.', rarity: 'lendaria', emoji: '🃏', especial: 'dobro' },
    { name: 'Sopa de Letrinhas', effect: 'Uma letra é sorteada para cada jogador: só vale escolher personagem (ou time, carro...) cujo nome comece com ela. Se não houver nenhum, vale a letra seguinte.', rarity: 'rara', emoji: '🔤', sorteio: { itens: LETRAS, qtd: 2, porJogador: true } },
    { name: 'Técnico de Sofá', effect: TECNICO, rarity: 'comum', emoji: '📋', sorteio: { itens: [], qtd: 1, porJogador: true, plateia: true } },
    { name: 'Pick do Pé-Frio', effect: 'Quem está em último na copa (e não joga esta partida) escolhe os personagens dos dois jogadores.', rarity: 'rara', emoji: '🥶', first: false },
    { name: 'Only English', effect: ENGLISH, rarity: 'comum', emoji: '🇺🇸', especial: 'penalidade', multa: 1 },
    { name: 'Era das Máquinas', effect: 'Se o jogo permitir, entra um CPU no nível mais difícil. Vence quem terminar à frente do outro humano.', rarity: 'epica', emoji: '🤖' },
    { name: 'Classe Sorteada', effect: 'A plateia define uma categoria (pesados, vilões, velozes, animais...) e os dois só podem escolher dentro dela.', rarity: 'comum', emoji: '🏷️' },
    { name: 'Veto Duplo', effect: 'Antes de escolher, cada jogador veta 2 personagens (ou times, carros...) para o adversário.', rarity: 'comum', emoji: '⛔' },
    { name: 'Modo Turbo', effect: 'Se o jogo tiver opção de velocidade (turbo, 200cc, modo rápido...), a partida é na mais rápida.', rarity: 'comum', emoji: '⏩' },
    { name: 'Convocação', effect: 'Se o jogo permitir mais gente, cada jogador convoca alguém da plateia para jogar em dupla com ele. O resultado vale para os dois guerreiros da partida.', rarity: 'rara', emoji: '📯' },
    { name: 'Regra da Casa', effect: 'A plateia inventa, por maioria, uma restrição que vale para os dois (sem pular, sem itens, só um botão de ataque...).', rarity: 'rara', emoji: '📜' },
  ];
  // Cartas do baralho antigo (versão 1) que saíram na versão 2.
  var REMOVIDAS_V2 = ['Controle Trocado', 'Voto de Silêncio', 'Sangue Frio', 'Escudo Divino', 'Mão Fraca', 'Troca de Lados', 'Nada Acontece', 'Ressurreição'];

  function newCard(c) {
    return { id: uid('c'), name: c.name, effect: c.effect, rarity: c.rarity, emoji: c.emoji, image: null, active: true,
             first: c.first !== false, especial: c.especial || '', multa: c.multa || null, pts: c.pts ? { win: c.pts.win, lose: c.pts.lose } : null,
             sorteio: c.sorteio ? { itens: c.sorteio.itens.slice(), qtd: c.sorteio.qtd, porJogador: !!c.sorteio.porJogador, plateia: !!c.sorteio.plateia, rerrolar: !!c.sorteio.rerrolar } : null };
  }

  function defaults() {
    return {
      version: VERSION,
      settings: { sfx: true, volume: 0.7, reduced: false, rarityWeights: { comum: 60, rara: 25, epica: 12, lendaria: 3 } },
      participants: [],
      games: [],
      cards: DEFAULT_CARDS.map(newCard),
      cups: [],
      activeCupId: null
    };
  }

  var state = defaults(), dbp = null, saveTimer = null, listeners = [];

  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!root.indexedDB) return rej(new Error('sem IndexedDB'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }

  function migrate(s) {
    var d = defaults();
    s = s || {};
    Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; });
    Object.keys(d.settings).forEach(function (k) { if (s.settings[k] === undefined) s.settings[k] = d.settings[k]; });
    if ((s.version || 1) < 2) baralhoV2(s);
    else {
      if (s.version < 3) tecnicoV3(s);
      if (s.version < 4) englishV4(s);
    }
    if ((s.version || 1) < 5) s.cards = s.cards.filter(function (c) { return c.name !== 'Nostalgia'; });   // versão 5: a Nostalgia saiu (o diário guarda o nome)
    if ((s.version || 1) < 6) s.cards.forEach(function (c) {   // versão 6: o Botão Proibido pode rerrolar
      if (c.name === 'Botão Proibido' && c.sorteio) c.sorteio.rerrolar = true;
    });
    s.cards.forEach(function (c) {   // cartas criadas antes dos campos novos
      if (c.first === undefined) c.first = true;
      if (c.especial === undefined) c.especial = '';
      if (c.pts === undefined) c.pts = null;
      if (c.sorteio === undefined) c.sorteio = null;
    });
    s.version = VERSION;
    return s;
  }

  /* Versão 2 do baralho: sai o que o dono da copa não quis, as que ficaram ganham texto e regras novas e entram as
   * cartas novas. Cartas criadas pelo usuário (nomes fora do baralho padrão) ficam como estão. O diário do caos guarda
   * nome e emoji de cada carta jogada, para o histórico continuar legível mesmo depois de a carta sair do baralho. */
  function baralhoV2(s) {
    var porId = {};
    s.cards.forEach(function (c) { porId[c.id] = c; });
    (s.cups || []).forEach(function (cup) { (cup.tournaments || []).forEach(function (t) { (t.chaos || []).forEach(function (x) {
      var c = porId[x.cardId]; if (c && !x.name) { x.name = c.name; x.emoji = c.emoji; }
    }); }); });
    s.cards = s.cards.filter(function (c) { return REMOVIDAS_V2.indexOf(c.name) < 0; });
    DEFAULT_CARDS.forEach(function (def) {
      var c = s.cards.find(function (x) { return x.name === def.name; }), n = newCard(def);
      if (!c) { s.cards.push(n); return; }
      ['effect', 'rarity', 'first', 'especial', 'multa', 'pts', 'sorteio'].forEach(function (k) { c[k] = n[k]; });
    });
    var ordem = DEFAULT_CARDS.map(function (x) { return x.name; });
    s.cards.sort(function (a, b) {   // padrão na ordem do baralho, as do usuário no fim
      var ia = ordem.indexOf(a.name), ib = ordem.indexOf(b.name);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
  }

  /* Versão 3: o Técnico de Sofá sorteia os técnicos na plateia. O texto só muda se ainda for o padrão antigo. */
  function tecnicoV3(s) {
    var c = s.cards.find(function (x) { return x.name === 'Técnico de Sofá'; });
    if (!c) return;
    if (c.effect === TECNICO_V2) c.effect = TECNICO;
    c.sorteio = { itens: [], qtd: 1, porJogador: true, plateia: true };
  }

  /* Versão 4: Only English ganha o botão de acusar (−1, uma vez por partida). O texto só muda se ainda for o padrão. */
  function englishV4(s) {
    var c = s.cards.find(function (x) { return x.name === 'Only English'; });
    if (!c) return;
    if (c.effect === ENGLISH_V3) c.effect = ENGLISH;
    c.especial = 'penalidade'; c.multa = 1;
  }

  function load() {
    return open().then(function (db) {
      return new Promise(function (res) {
        var r = db.transaction(STORE).objectStore(STORE).get(KEY);
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      });
    }).catch(function () {
      try { return JSON.parse(localStorage.getItem(LS)); } catch (e) { return null; }
    }).then(function (s) {
      var velho = s && (s.version || 1) < VERSION;
      state = migrate(s || defaults());
      if (velho) save();   // grava já migrado
      return state;
    });
  }

  /* Várias abas/janelas abertas ao mesmo tempo: cada gravação avisa as outras, que recarregam o estado. Sem isso, a
     aba mais antiga sobrescreveria o que foi feito na outra. */
  var TAB = uid('tab'), chan = null, remoteCbs = [];
  try { chan = root.BroadcastChannel ? new BroadcastChannel('copa-god-gamer') : null; } catch (e) { chan = null; }
  if (chan) chan.onmessage = function (ev) {
    if (!ev.data || ev.data.from === TAB || ev.data.type !== 'saved') return;
    clearTimeout(saveTimer); saveTimer = null;        // a versão da outra aba é a mais nova
    load().then(function () { remoteCbs.forEach(function (f) { try { f(state); } catch (e) { console.error(e); } }); });
  };

  function writeNow() {
    var snap = JSON.parse(JSON.stringify(state));
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(snap, KEY);
        tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
      });
    }).catch(function () {
      try { localStorage.setItem(LS, JSON.stringify(snap)); } catch (e) { console.error('não consegui salvar', e); }
    }).then(function () { if (chan) try { chan.postMessage({ type: 'saved', from: TAB }); } catch (e) { /* nada */ } });
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; writeNow(); }, 250);
    listeners.forEach(function (f) { try { f(state); } catch (e) { console.error(e); } });
  }

  function exportJSON() {
    return JSON.stringify({ app: 'copa-god-gamer', exportedAt: new Date().toISOString(), state: state }, null, 1);
  }
  function importJSON(text) {
    var o = JSON.parse(text);
    var s = o && o.app === 'copa-god-gamer' ? o.state : o;
    if (!s || !Array.isArray(s.participants) || !Array.isArray(s.cups)) throw new Error('arquivo não parece um backup da Copa God Gamer');
    state = migrate(s);
    return writeNow().then(function () { save(); return state; });
  }
  function reset() { state = defaults(); return writeNow().then(function () { save(); return state; }); }

  /* Reduz uma imagem (File) para no máximo `max` px no maior lado e devolve um data URL JPEG/PNG. */
  function imageFromFile(file, max, keepAlpha) {
    max = max || 384;
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onerror = function () { rej(fr.error); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { rej(new Error('imagem inválida')); };
        img.onload = function () {
          var s = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(keepAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  root.Store = {
    get state() { return state; }, uid: uid, load: load, save: save, flush: writeNow, exportJSON: exportJSON,
    importJSON: importJSON, reset: reset, imageFromFile: imageFromFile, onChange: function (f) { listeners.push(f); },
    onRemote: function (f) { remoteCbs.push(f); },
    simularRemoto: function () { remoteCbs.forEach(function (f) { f(state); }); },   // usado pelos testes
    flushPending: function () { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; return writeNow(); } },
    defaults: defaults, migrate: migrate
  };
})(window);
