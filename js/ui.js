/* Copa God Gamer — utilitários de interface: criação de elementos, modais, avisos, seletor de imagem. */
(function (root) {
  'use strict';

  /* h('div.cls#id', {attrs, on: {click}}, ...filhos) */
  function h(sel, attrs) {
    var m = sel.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i) || [];
    var el = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([.#])([\w-]+)/g, function (_, t, v) { if (t === '.') el.classList.add(v); else el.id = v; });
    var kids = Array.prototype.slice.call(arguments, 2);
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (k === 'on') Object.keys(v).forEach(function (e) { el.addEventListener(e, v[e]); });
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
      else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
    });
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    kids.forEach(function (k) {
      if (k === null || k === undefined || k === false) return;
      if (Array.isArray(k)) add(el, k);
      else el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
    });
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  function initials(name) {
    var p = String(name || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
  function avatar(p, cls) {
    if (!p) return h('div.avatar' + (cls ? '.' + cls : ''), '?');
    if (p.photo) return h('img.avatar' + (cls ? '.' + cls : ''), { src: p.photo, alt: p.name });
    var el = h('div.avatar' + (cls ? '.' + cls : ''), initials(p.name));
    if (p.color) el.style.borderColor = p.color;
    return el;
  }
  function cover(g, cls) {
    if (g && g.cover) return h('img' + (cls || '.cover'), { src: g.cover, alt: g.name });
    return h('div' + (cls || '.cover'), g ? initials(g.name) : '?');
  }

  /* Modal. content: elemento; opts: {wide, bare, onClose, closable}. Devolve {close, el}. */
  function modal(content, opts) {
    opts = opts || {};
    var box = h('div.modal' + (opts.bare ? '.bare' : '.panel') + (opts.wide ? '.wide' : ''), h('div.modal-in', content));
    var bg = h('div.modal-bg', box);
    function close(v) {
      if (!bg.parentNode) return;
      bg.parentNode.removeChild(bg);
      document.removeEventListener('keydown', key);
      if (opts.onClose) opts.onClose(v);
    }
    function key(e) { if (e.key === 'Escape' && opts.closable !== false) close(); }
    if (opts.closable !== false) bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', key);
    document.body.appendChild(bg);
    return { close: close, el: box };
  }
  function confirmBox(title, text, okLabel, danger) {
    return new Promise(function (res) {
      var m;
      var body = h('div',
        h('h2', title), text ? h('p', text) : null,
        h('div.row.end',
          h('button.ghost', { on: { click: function () { m.close(false); } } }, 'Cancelar'),
          h('button' + (danger ? '.danger' : '.fire'), { on: { click: function () { m.close(true); } } }, okLabel || 'Confirmar')));
      m = modal(body, { onClose: function (v) { res(!!v); } });
    });
  }
  function promptBox(title, label, value) {
    return new Promise(function (res) {
      var m, inp = h('input', { type: 'text', value: value || '' });
      var body = h('form', { on: { submit: function (e) { e.preventDefault(); m.close(inp.value); } } },
        h('h2', title), h('label', label), inp,
        h('div.row.end', { style: { marginTop: '14px' } },
          h('button.ghost', { type: 'button', on: { click: function () { m.close(null); } } }, 'Cancelar'),
          h('button.fire', { type: 'submit' }, 'OK')));
      m = modal(body, { onClose: function (v) { res(v === undefined ? null : v); } });
      setTimeout(function () { inp.focus(); inp.select(); }, 30);
    });
  }
  function toast(text, ms) {
    var box = document.getElementById('toasts');
    var t = h('div.toast', text);
    box.appendChild(t);
    setTimeout(function () { t.style.transition = 'opacity .4s'; t.style.opacity = 0; setTimeout(function () { t.remove(); }, 400); }, ms || 3000);
  }

  /* Botão/área que escolhe uma imagem e chama onPick(dataURL). */
  function imagePicker(current, onPick, opts) {
    opts = opts || {};
    var input = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
    var preview = h('div', { style: { cursor: 'pointer' }, title: 'Clique para escolher uma imagem' });
    function show(src) {
      clear(preview);
      if (src) preview.appendChild(h('img', { src: src, style: { width: opts.w || '110px', height: opts.h || '110px', objectFit: 'cover', borderRadius: opts.round ? '50%' : '10px', border: '2px solid var(--gold2)' } }));
      else preview.appendChild(h('div.empty', { style: { width: opts.w || '110px', height: opts.h || '110px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px', borderRadius: opts.round ? '50%' : '10px', fontSize: '14px' } }, opts.label || '+ imagem'));
    }
    show(current);
    preview.addEventListener('click', function () { input.click(); });
    input.addEventListener('change', function () {
      var f = input.files[0];
      if (!f) return;
      root.Store.imageFromFile(f, opts.max || 384, opts.alpha).then(function (d) { show(d); onPick(d); })
        .catch(function (e) { toast('Não consegui ler a imagem: ' + e.message); });
    });
    var rm = h('button.tiny.ghost', { type: 'button', on: { click: function () { show(null); onPick(null); } } }, 'remover');
    return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' } }, preview, input, rm);
  }

  function download(name, text, type) {
    var a = h('a', { href: URL.createObjectURL(new Blob([text], { type: type || 'application/json' })), download: name });
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function fmt(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  root.UI = { h: h, clear: clear, avatar: avatar, cover: cover, initials: initials, modal: modal, confirm: confirmBox,
              prompt: promptBox, toast: toast, imagePicker: imagePicker, download: download, fmt: fmt, sleep: sleep };
})(window);
