/* Copa God Gamer — dados: um único objeto de estado, salvo no IndexedDB do navegador (com localStorage de reserva).
 * Imagens ficam dentro do estado como data URLs já reduzidas, então exportar/importar um arquivo .json leva tudo. */
(function (root) {
  'use strict';
  var DB = 'copa-god-gamer', STORE = 'kv', KEY = 'state', LS = 'copa-god-gamer-state';
  var VERSION = 1;

  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var DEFAULT_CARDS = [
    ['Controle Trocado', 'Os dois jogadores trocam de controle antes da partida. Sem reclamar.', 'comum', '🎮'],
    ['Pick do Inimigo', 'Cada jogador escolhe o personagem (ou time, carro, deck...) do adversário.', 'rara', '😈'],
    ['Narrador Oficial', 'Quem perdeu a última partida narra esta ao vivo, com emoção de final de campeonato.', 'comum', '🎙️'],
    ['Voto de Silêncio', 'Proibido falar durante a partida. Quem falar perde 1 ponto na copa.', 'rara', '🤐'],
    ['Torcida Organizada', 'A plateia escolhe o personagem de um dos jogadores (sorteiem qual).', 'comum', '📣'],
    ['Sangue Frio', 'Vencer esta partida vale +1 ponto extra na copa.', 'rara', '🩸'],
    ['Pacto Sombrio', 'O vencedor desta partida ganha +2 pontos, o perdedor perde 1.', 'epica', '🕯️'],
    ['Escudo Divino', 'O jogador com menos pontos na copa não perde pontos por cartas nesta partida e ganha +1 se vencer.', 'epica', '🛡️'],
    ['Mão Fraca', 'Um jogador sorteado joga com a mão não dominante no lado principal do controle.', 'rara', '🫲'],
    ['Botão Proibido', 'Cada jogador escolhe um botão que o adversário não pode usar.', 'comum', '🚫'],
    ['Troca de Lados', 'Os jogadores trocam de lugar no sofá (e de porta/lado da tela, se houver).', 'comum', '🔁'],
    ['Aquecimento de Guerreiro', 'Antes da partida, os dois fazem 10 polichinelos. A plateia conta.', 'comum', '💪'],
    ['Nada Acontece', 'Feijoada. Vida que segue.', 'comum', '🍲'],
    ['Profecia', 'Antes da partida, a plateia aposta em quem vence. Quem errar o palpite... só passa vergonha mesmo.', 'comum', '🔮'],
    ['Ira dos Deuses', 'O vencedor desta partida rouba 1 ponto de quem estiver em 1º no ranking (se não for ele mesmo).', 'lendaria', '⚡'],
    ['Ressurreição', 'Se o jogador sorteado perder esta partida, pode exigir revanche imediata. Vale o resultado da revanche.', 'lendaria', '🔥']
  ];

  function defaults() {
    return {
      version: VERSION,
      settings: { sfx: true, volume: 0.7, reduced: false, rarityWeights: { comum: 60, rara: 25, epica: 12, lendaria: 3 } },
      participants: [],
      games: [],
      cards: DEFAULT_CARDS.map(function (c) { return { id: uid('c'), name: c[0], effect: c[1], rarity: c[2], emoji: c[3], image: null, points: 0, active: true }; }),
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
    s.version = VERSION;
    return s;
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
    }).then(function (s) { state = migrate(s || defaults()); return state; });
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
    flushPending: function () { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; return writeNow(); } },
    defaults: defaults
  };
})(window);
