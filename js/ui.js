/* Lojume Compacta - UI kit. Exposes window.C. See docs/ARCH.md for the full contract. */
(function () {
  'use strict';

  var Store = window.LojumeStore;
  var Router = window.LojumeRouter;
  var C = {};

  /* ---------- basics ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  C.esc = esc;
  C.t = function (k, v) { return window.t(k, v); };
  C.el = function (html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = String(html).trim();
    return tpl.content.firstElementChild;
  };
  C.money = function (cents) { return Store.formatMoney(cents); };
  C.parseMoney = function (str) { return Store.parseMoneyInput(str); };
  C.isOwner = function () { return Store.getState().profile === 'dona'; };
  C.isDesktop = function () { return !!(window.matchMedia && window.matchMedia('(min-width: 900px)').matches); };
  C.vibrate = function (ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 10); } catch (e) { /* ignore */ }
  };
  function toHash(h) {
    h = String(h || '/');
    if (h.charAt(0) === '#') return h;
    return '#' + (h.charAt(0) === '/' ? h : '/' + h);
  }
  C.href = toHash;
  C.go = function (hash, replace) { Router.navigate(toHash(hash), !!replace); };
  C._navCount = 0;
  C.back = function (fallback) {
    if (C._navCount > 1 && window.history.length > 1) window.history.back();
    else C.go(fallback || '/inicio', true);
  };

  /* ---------- routes ---------- */
  C.route = function (pattern, render, meta) {
    Router.register(pattern, { render: render, meta: meta || {} });
  };

  /* ---------- icons ---------- */
  var P = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
    scan: '<path d="M4 8V5a1 1 0 011-1h3"/><path d="M16 4h3a1 1 0 011 1v3"/><path d="M20 16v3a1 1 0 01-1 1h-3"/><path d="M8 20H5a1 1 0 01-1-1v-3"/><path d="M4 12h16"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 010 6.8"/><path d="M18 14.3c2.2.7 3.5 2.6 3.5 5.7"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    chevronRight: '<path d="M9 5l7 7-7 7"/>',
    chevronLeft: '<path d="M15 5l-7 7 7 7"/>',
    chevronDown: '<path d="M5 9l7 7 7-7"/>',
    chevronUp: '<path d="M5 15l7-7 7 7"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v.01M18 14.5v.01"/>',
    pix: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20.5 14v.01M14 20.5h.01M17 20.5h3.5V17"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
    split: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 12h9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7"/>',
    userPlus: '<circle cx="9.5" cy="8" r="3.8"/><path d="M2.5 20c0-3.8 3.1-6.2 7-6.2 1.5 0 2.8.3 4 .9"/><path d="M18 14v6M15 17h6"/>',
    whatsapp: '<path d="M3.5 20.5l1.4-4.6A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-4-1z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2z"/>',
    printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    share: '<path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/>',
    tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    barcode: '<path d="M4 5v14M7 5v14M11 5v14M14 5v14M17 5v14M20 5v14"/>',
    truck: '<path d="M2 6h11v10H2z"/><path d="M13 9h4.5l3.5 3.5V16h-8"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/>',
    swap: '<path d="M4 8h15l-4-4"/><path d="M20 16H5l4 4"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
    bell: '<path d="M6 16v-5a6 6 0 1112 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
    wifiOff: '<path d="M3 3l18 18"/><path d="M5 10.5a11 11 0 013.2-1.9M10.5 6.2a11 11 0 0110.5 3.8M8.5 13.8a6.5 6.5 0 014.3-1.1M16 14.5a6 6 0 011 .8"/><path d="M12 19v.01"/>',
    camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    logout: '<path d="M10 4H5v16h5"/><path d="M15 8l4 4-4 4M19 12H9"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    download: '<path d="M12 3v12"/><path d="M8 11l4 4 4-4"/><path d="M5 20h14"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
    store: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.5 2.5 0 005 0 2.5 2.5 0 006 0 2.5 2.5 0 005 0"/><path d="M5 12v8h14v-8"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4.5 4"/>'
  };
  C.icons = Object.keys(P);
  C.icon = function (name, size) {
    var s = size || 22;
    var d = P[name] || P.info;
    return '<svg class="c-ico" xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + d + '</svg>';
  };

  /* ---------- thumb / avatar ---------- */
  C.thumb = function (slugOrName, color, size) {
    var s = size || 40;
    var inner;
    if (window.ProductArt && typeof window.ProductArt.img === 'function') {
      try { inner = window.ProductArt.img(slugOrName, color, s); } catch (e) { inner = ''; }
    }
    if (!inner) inner = C.icon('box', Math.round(s * 0.5));
    return '<span class="c-thumb" style="width:' + s + 'px;height:' + s + 'px">' + inner + '</span>';
  };
  function initials(name) {
    var n = String(name || '').trim();
    if (!n) return '?';
    if (n.length <= 2) return n.toUpperCase();
    var parts = n.split(/\s+/);
    var a = parts[0].charAt(0);
    var b = parts.length > 1 ? parts[parts.length - 1].charAt(0) : parts[0].charAt(1);
    return (a + (b || '')).toUpperCase();
  }
  C.initials = initials;
  C.avatar = function (name, size) {
    var s = size || 40;
    return '<span class="c-avatar" style="width:' + s + 'px;height:' + s + 'px;font-size:' + Math.round(s * 0.36) + 'px">' + esc(initials(name)) + '</span>';
  };

  /* ---------- buttons, chips, rows ---------- */
  C.button = function (o) {
    o = o || {};
    var b = document.createElement(o.href ? 'a' : 'button');
    if (o.href) b.href = toHash(o.href); else b.type = 'button';
    b.className = 'c-btn c-btn--' + (o.variant || 'primary') + (o.block === false ? '' : ' c-btn--block') + (o.small ? ' c-btn--sm' : '') + (o.danger ? ' is-danger' : '');
    b.innerHTML = (o.icon ? C.icon(o.icon, 20) : '') + '<span>' + esc(o.label) + '</span>';
    if (o.disabled) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
    if (o.hotkey) b.setAttribute('data-c-hotkey', o.hotkey);
    if (o.onClick) b.addEventListener('click', function (e) { if (!b.disabled) o.onClick(e); });
    return b;
  };

  C.chip = function (o) {
    o = o || {};
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'c-chip' + (o.selected ? ' is-selected' : '') + (o.tone ? ' c-chip--' + o.tone : '');
    b.setAttribute('aria-pressed', o.selected ? 'true' : 'false');
    b.innerHTML = (o.icon ? C.icon(o.icon, 16) : '') + '<span>' + esc(o.label) + '</span>' + (o.caret ? C.icon('chevronDown', 14) : '');
    if (o.disabled) b.disabled = true;
    if (o.onClick) b.addEventListener('click', function (e) { o.onClick(e); });
    return b;
  };
  C.chipRow = function (chips) {
    var d = document.createElement('div');
    d.className = 'c-chips';
    (chips || []).forEach(function (c) { d.appendChild(c.nodeType ? c : C.chip(c)); });
    return d;
  };

  C.row = function (o) {
    o = o || {};
    var tag = o.href ? 'a' : (o.onClick ? 'button' : 'div');
    var el = document.createElement(tag);
    if (o.href) el.href = toHash(o.href);
    else if (o.onClick) el.type = 'button';
    var interactive = !!(o.href || o.onClick);
    var txt = function (v) { return o.html ? String(v) : esc(v); };
    var lead = '';
    if (o.thumb) lead = typeof o.thumb === 'string' ? o.thumb : C.thumb(o.thumb.slug || o.thumb.name, o.thumb.color, o.thumb.size || 40);
    else if (o.avatar) lead = C.avatar(o.avatar, 40);
    else if (o.icon) lead = '<span class="c-row__icon' + (o.iconTone ? ' is-' + o.iconTone : '') + '">' + C.icon(o.icon, 22) + '</span>';
    var chevron = o.chevron != null ? o.chevron : interactive;
    el.className = 'c-row' + (interactive ? ' is-link' : '') + (o.danger ? ' is-danger' : '');
    el.innerHTML = lead +
      '<span class="c-row__main"><span class="c-row__title">' + txt(o.title) + '</span>' +
      (o.sub != null && o.sub !== '' ? '<span class="c-row__sub">' + txt(o.sub) + '</span>' : '') + '</span>' +
      (o.value != null && o.value !== '' ? '<span class="c-row__value' + (o.valueTone ? ' is-' + o.valueTone : '') + '">' + txt(o.value) + '</span>' : '') +
      (chevron ? '<span class="c-row__chev">' + C.icon('chevronRight', 18) + '</span>' : '');
    if (o.onClick) el.addEventListener('click', function (e) { o.onClick(e); });
    return el;
  };
  C.list = function (rows) {
    var d = document.createElement('div');
    d.className = 'c-list';
    (rows || []).forEach(function (r) { if (r) d.appendChild(r); });
    return d;
  };
  C.section = function (title, right) {
    var d = document.createElement('div');
    d.className = 'c-section';
    d.innerHTML = '<h2 class="c-section__title">' + esc(title) + '</h2>';
    if (right) {
      if (right.nodeType) d.appendChild(right);
      else d.appendChild(C.button({ label: right.label, variant: 'ghost', small: true, block: false, onClick: right.onClick, href: right.href }));
    }
    return d;
  };
  C.stat = function (o) {
    o = o || {};
    var d = document.createElement('div');
    d.className = 'c-stat' + (o.tone ? ' is-' + o.tone : '');
    d.innerHTML = (o.label ? '<div class="c-stat__label">' + esc(o.label) + '</div>' : '') +
      '<div class="c-stat__value">' + esc(o.value) + '</div>' +
      (o.sub ? '<div class="c-stat__sub">' + esc(o.sub) + '</div>' : '');
    return d;
  };
  C.badge = function (label, tone) {
    return '<span class="c-badge' + (tone ? ' c-badge--' + tone : '') + '">' + esc(label) + '</span>';
  };
  C.empty = function (o) {
    o = o || {};
    var d = document.createElement('div');
    d.className = 'c-empty';
    d.innerHTML = '<div class="c-empty__ico">' + C.icon(o.icon || 'box', 32) + '</div><p class="c-empty__text">' + esc(o.text) + '</p>';
    if (o.action) d.appendChild(C.button({ label: o.action.label, variant: 'outline', block: false, onClick: o.action.onClick, href: o.action.href }));
    return d;
  };
  C.field = function (o) {
    o = o || {};
    var w = document.createElement('label');
    w.className = 'c-field';
    var id = o.id || ('c-f-' + Math.random().toString(36).slice(2, 8));
    w.innerHTML = (o.label ? '<span class="c-field__label">' + esc(o.label) + '</span>' : '') +
      '<span class="c-field__box">' + (o.icon ? '<span class="c-field__ico">' + C.icon(o.icon, 20) + '</span>' : '') +
      (o.multiline ? '<textarea class="c-input" rows="3"></textarea>' : '<input class="c-input">') + '</span>' +
      '<span class="c-field__msg"></span>';
    var inp = w.querySelector('.c-input');
    inp.id = id;
    if (!o.multiline) inp.type = o.type || 'text';
    if (o.name) inp.name = o.name;
    if (o.placeholder) inp.placeholder = o.placeholder;
    if (o.inputmode) inp.setAttribute('inputmode', o.inputmode);
    if (o.autocomplete) inp.setAttribute('autocomplete', o.autocomplete);
    if (o.search) inp.setAttribute('data-c-search', '');
    if (o.value != null) inp.value = o.value;
    if (o.onInput) inp.addEventListener('input', function (e) { o.onInput(inp.value, e); });
    if (o.onChange) inp.addEventListener('change', function (e) { o.onChange(inp.value, e); });
    w.input = inp;
    w.setError = function (m) { w.querySelector('.c-field__msg').textContent = m || ''; w.classList.toggle('has-error', !!m); };
    if (o.error) w.setError(o.error);
    return w;
  };
  C.searchField = function (o) {
    o = o || {};
    o.icon = 'search'; o.search = true; o.type = 'search';
    var f = C.field(o);
    f.classList.add('c-field--search');
    return f;
  };
  C.segmented = function (o) {
    o = o || {};
    var d = document.createElement('div');
    d.className = 'c-seg';
    d.setAttribute('role', 'radiogroup');
    var cur = o.value;
    function paint() {
      d.innerHTML = '';
      (o.options || []).forEach(function (op) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'c-seg__opt' + (op.value === cur ? ' is-selected' : '');
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', op.value === cur ? 'true' : 'false');
        b.innerHTML = (op.icon ? C.icon(op.icon, 18) : '') + '<span>' + esc(op.label) + '</span>';
        b.addEventListener('click', function () {
          if (cur === op.value) return;
          cur = op.value; paint();
          if (o.onChange) o.onChange(cur);
        });
        d.appendChild(b);
      });
    }
    d.setValue = function (v) { cur = v; paint(); };
    d.getValue = function () { return cur; };
    paint();
    return d;
  };

  /* ---------- money keypad ---------- */
  C.keypad = function (o) {
    o = o || {};
    var cents = Math.max(0, Math.round(o.value || 0));
    var max = o.max || 99999999;
    var d = document.createElement('div');
    d.className = 'c-kp';
    var quick = (o.quick || []).map(function (q) {
      return '<button type="button" class="c-chip" data-q="' + q + '">' + esc(C.money(q)) + '</button>';
    }).join('');
    d.innerHTML =
      (o.display === false ? '' : '<div class="c-kp__display" aria-live="polite"></div>') +
      (quick ? '<div class="c-chips c-kp__quick" role="group" aria-label="' + esc(window.t('shell.keypad.quick')) + '">' + quick + '</div>' : '') +
      '<div class="c-kp__grid">' +
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'].map(function (k) {
        return '<button type="button" class="c-kp__key' + (k === 'del' ? ' is-del' : '') + '" data-k="' + k + '"' +
          (k === 'del' ? ' aria-label="' + esc(window.t('shell.keypad.backspace')) + '">' + C.icon('back', 24) : '>' + k) + '</button>';
      }).join('') + '</div>';
    var disp = d.querySelector('.c-kp__display');
    function paint() { if (disp) disp.textContent = C.money(cents); }
    function set(v, silent) {
      cents = Math.max(0, Math.min(max, Math.round(v)));
      paint();
      if (!silent && o.onChange) o.onChange(cents);
    }
    d.addEventListener('click', function (e) {
      var q = e.target.closest('[data-q]');
      if (q) { C.vibrate(5); set(parseInt(q.getAttribute('data-q'), 10)); return; }
      var k = e.target.closest('[data-k]');
      if (!k) return;
      C.vibrate(5);
      var key = k.getAttribute('data-k');
      if (key === 'del') set(Math.floor(cents / 10));
      else set(parseInt(String(cents) + key, 10) || 0);
    });
    d.getValue = function () { return cents; };
    d.setValue = function (v) { set(v, true); };
    paint();
    return d;
  };

  /* ---------- page with pinned CTA ---------- */
  function mountInto(target, content) {
    if (content == null) return;
    if (typeof content === 'string') target.innerHTML = content;
    else if (content.nodeType) target.appendChild(content);
    else if (typeof content === 'function') content(target);
  }
  C.page = function (a, b) {
    var container = null, o;
    if (a && a.nodeType) { container = a; o = b || {}; } else { o = a || {}; }
    var el = document.createElement('div');
    el.className = 'c-page';
    var body = document.createElement('div');
    body.className = 'c-page__body';
    el.appendChild(body);
    mountInto(body, o.body);
    var page = { el: el, bodyEl: body, ctaEl: null, barEl: null };
    function renderCta(cta) {
      if (!cta) return;
      if (!page.barEl) {
        page.barEl = document.createElement('div');
        page.barEl.className = 'c-cta';
        el.appendChild(page.barEl);
      }
      var bar = page.barEl;
      bar.innerHTML = '';
      var btn = C.button({ label: cta.label, icon: cta.icon, variant: 'primary', hotkey: cta.hotkey, disabled: cta.disabled, onClick: cta.onClick });
      page.ctaEl = btn;
      bar.appendChild(btn);
      var sec = (o.secondary || []).slice(0, 2);
      if (sec.length) {
        var row = document.createElement('div');
        row.className = 'c-cta__sec';
        sec.forEach(function (s) {
          row.appendChild(C.button({ label: s.label, icon: s.icon, variant: s.variant || 'ghost', danger: s.danger, disabled: s.disabled, href: s.href, onClick: s.onClick }));
        });
        bar.appendChild(row);
      }
    }
    renderCta(o.cta);
    page.setCta = function (patch) {
      o.cta = Object.assign({}, o.cta || {}, patch || {});
      renderCta(o.cta);
    };
    if (container) container.appendChild(el);
    return page;
  };

  /* ---------- sheets ---------- */
  var layers = null;
  function getLayers() {
    if (!layers) layers = document.getElementById('c-layers') || document.body;
    return layers;
  }
  var stack = [];
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  C.sheet = function (o) {
    o = o || {};
    var prevFocus = document.activeElement;
    var wrap = document.createElement('div');
    wrap.className = 'c-sheet-wrap';
    var titleId = 'c-sh-' + Math.random().toString(36).slice(2, 7);
    wrap.innerHTML =
      '<div class="c-backdrop"></div>' +
      '<section class="c-sheet" role="dialog" aria-modal="true" aria-labelledby="' + titleId + '" tabindex="-1">' +
      '<div class="c-sheet__grab"></div>' +
      '<header class="c-sheet__head"><h2 class="c-sheet__title" id="' + titleId + '"></h2>' +
      '<button type="button" class="c-icon-btn" aria-label="' + esc(window.t('shell.close')) + '">' + C.icon('x', 22) + '</button></header>' +
      '<div class="c-sheet__body"></div><div class="c-sheet__foot" hidden></div></section>';
    var sheetEl = wrap.querySelector('.c-sheet');
    var bodyEl = wrap.querySelector('.c-sheet__body');
    var footEl = wrap.querySelector('.c-sheet__foot');
    wrap.querySelector('.c-sheet__title').textContent = o.title || '';
    if (!o.title) wrap.querySelector('.c-sheet__head').classList.add('is-bare');
    var closed = false;
    var api = { el: sheetEl, bodyEl: bodyEl, footEl: footEl };
    api.close = function (result) {
      if (closed) return;
      closed = true;
      var i = stack.indexOf(api);
      if (i !== -1) stack.splice(i, 1);
      wrap.classList.add('is-closing');
      var done = function () {
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        if (!stack.length) document.documentElement.classList.remove('c-lock');
        if (prevFocus && prevFocus.focus && document.contains(prevFocus)) { try { prevFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
        if (o.onClose) o.onClose(result);
      };
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) done(); else setTimeout(done, 170);
    };
    api.setTitle = function (s) { wrap.querySelector('.c-sheet__title').textContent = s || ''; };
    wrap.querySelector('.c-backdrop').addEventListener('click', function () { api.close(); });
    wrap.querySelector('.c-icon-btn').addEventListener('click', function () { api.close(); });
    sheetEl.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(sheetEl.querySelectorAll(FOCUSABLE), function (x) { return x.offsetParent !== null || x === document.activeElement; });
      if (!f.length) { e.preventDefault(); return; }
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheetEl)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    var content = o.body != null ? o.body : o.html;
    if (typeof content === 'function') content(bodyEl, api); else mountInto(bodyEl, content);
    if (o.footer != null) { footEl.hidden = false; if (typeof o.footer === 'function') o.footer(footEl, api); else mountInto(footEl, o.footer); }
    getLayers().appendChild(wrap);
    document.documentElement.classList.add('c-lock');
    stack.push(api);
    var auto = bodyEl.querySelector('[autofocus],[data-c-autofocus]');
    (auto || sheetEl).focus({ preventScroll: true });
    return api;
  };
  C.closeSheets = function () { stack.slice().forEach(function (s) { s.close(); }); };
  C.hasSheet = function () { return stack.length > 0; };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && stack.length) { e.preventDefault(); stack[stack.length - 1].close(); }
  });

  C.confirm = function (o) {
    o = o || {};
    return new Promise(function (resolve) {
      var answered = false;
      function answer(v, sh) { if (answered) return; answered = true; resolve(v); sh.close(); }
      var sh = C.sheet({
        title: o.title,
        body: function (el) {
          if (o.body) { var p = document.createElement('p'); p.className = 'c-muted'; p.textContent = o.body; el.appendChild(p); }
        },
        footer: function (el) {
          el.appendChild(C.button({ label: o.confirmLabel || window.t('shell.confirm'), variant: o.danger ? 'danger' : 'primary', onClick: function () { answer(true, sh); } }));
          el.appendChild(C.button({ label: o.cancelLabel || window.t('shell.cancel'), variant: 'ghost', onClick: function () { answer(false, sh); } }));
        },
        onClose: function () { if (!answered) { answered = true; resolve(false); } }
      });
    });
  };

  /* ---------- toast ---------- */
  var toastTimer = null;
  var toastEl = null;
  var toastAt = 0;
  /* Called on route change: drop the toast unless it was just created for the navigation (toast + go). */
  C.dismissToast = function () {
    if (!toastEl) return;
    if (Date.now() - toastAt < 400) return;
    clearTimeout(toastTimer);
    if (toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    toastEl = null;
  };
  C.toast = function (msg, o) {
    o = o || {};
    if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
    clearTimeout(toastTimer);
    var box = document.createElement('div');
    box.className = 'c-toasts';
    var t = document.createElement('div');
    t.className = 'c-toast' + (o.tone ? ' is-' + o.tone : '');
    t.setAttribute('role', 'status');
    t.innerHTML = '<span class="c-toast__msg">' + esc(msg) + '</span>';
    function dismiss() {
      clearTimeout(toastTimer);
      if (box.parentNode) box.parentNode.removeChild(box);
      if (toastEl === box) toastEl = null;
    }
    var act = o.undo ? { label: window.t('shell.undo'), onClick: o.undo } : o.action;
    if (act) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'c-toast__btn'; b.textContent = act.label;
      b.addEventListener('click', function () { dismiss(); act.onClick(); });
      t.appendChild(b);
    }
    box.appendChild(t);
    getLayers().appendChild(box);
    toastEl = box;
    toastAt = Date.now();
    toastTimer = setTimeout(dismiss, o.ms || 6000);
    return { dismiss: dismiss };
  };

  /* ---------- install hint ---------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });
  C.maybeShowInstallHint = function () {
    var dismissed = false;
    try { dismissed = window.localStorage.getItem('lojume.installHint') === '1'; } catch (e) { /* ignore */ }
    if (!deferredPrompt || dismissed || document.querySelector('.c-install')) return false;
    var b = document.createElement('div');
    b.className = 'c-install';
    b.innerHTML = C.icon('download', 20) + '<span class="c-install__txt">' + esc(window.t('shell.install.label')) + '</span>';
    function dismiss() {
      try { window.localStorage.setItem('lojume.installHint', '1'); } catch (e) { /* ignore */ }
      if (b.parentNode) b.parentNode.removeChild(b);
    }
    var go = C.button({ label: window.t('shell.install.action'), variant: 'primary', small: true, block: false, onClick: function () {
      var p = deferredPrompt; deferredPrompt = null; dismiss();
      if (p && p.prompt) { p.prompt(); }
    } });
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'c-icon-btn'; x.setAttribute('aria-label', window.t('shell.close')); x.innerHTML = C.icon('x', 18);
    x.addEventListener('click', dismiss);
    b.appendChild(go); b.appendChild(x);
    getLayers().appendChild(b);
    return true;
  };

  window.C = C;
})();
