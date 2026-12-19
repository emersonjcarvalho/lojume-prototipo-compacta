/* Lojume Compacta - app shell: boot, frame (top bar, tab bar, rail), picker, profile sheet, demo panel. */
(function () {
  'use strict';

  var C = window.C;
  var Store = window.LojumeStore;
  var Router = window.LojumeRouter;
  var t = window.t;

  var TABS = [
    { id: 'inicio', hash: '/inicio', icon: 'home', label: 'shell.tabs.home' },
    { id: 'estoque', hash: '/estoque', icon: 'box', label: 'shell.tabs.stock' },
    { id: 'vender', hash: '/vender', icon: 'scan', label: 'shell.tabs.sell', center: true },
    { id: 'clientes', hash: '/clientes', icon: 'users', label: 'shell.tabs.customers' },
    { id: 'vendas', hash: '/vendas', icon: 'receipt', label: 'shell.tabs.sales' }
  ];

  var appEl, topEl, viewEl, screenEl, tabEl, railEl;
  var current = null;     // { match, cfg }
  var cleanup = null;
  var titleOverride = null;
  var rendering = false;
  var queued = false;

  /* ---------- frame ---------- */
  function buildFrame() {
    var root = document.getElementById('app');
    root.innerHTML =
      '<div class="c-app" id="c-app">' +
      '<aside class="c-rail" aria-label="' + C.esc(t('shell.nav')) + '"></aside>' +
      '<div class="c-main">' +
      '<header class="c-top"></header>' +
      '<main class="c-screen" id="c-screen"><div class="c-view" id="c-view"></div></main>' +
      '<nav class="c-tabbar" aria-label="' + C.esc(t('shell.nav')) + '"></nav>' +
      '</div></div><div id="c-layers"></div>';
    appEl = document.getElementById('c-app');
    topEl = appEl.querySelector('.c-top');
    railEl = appEl.querySelector('.c-rail');
    tabEl = appEl.querySelector('.c-tabbar');
    screenEl = document.getElementById('c-screen');
    viewEl = document.getElementById('c-view');
  }

  function logoMark(size) {
    return '<span class="c-logo" data-c-logo role="img" aria-label="' + C.esc(t('shell.logoAria')) + '" style="width:' + size + 'px;height:' + size + 'px">' +
      '<svg viewBox="0 0 512 512" width="' + size + '" height="' + size + '" aria-hidden="true"><rect width="512" height="512" rx="112" fill="#0866d9"/>' +
      '<rect x="170" y="120" width="64" height="244" rx="22" fill="#fff"/><rect x="170" y="300" width="190" height="64" rx="22" fill="#fff"/><circle cx="332" cy="186" r="34" fill="#fff"/></svg></span>';
  }

  var taps = 0, tapTimer = null;
  function logoTap() {
    taps++;
    clearTimeout(tapTimer);
    tapTimer = setTimeout(function () { taps = 0; }, 800);
    if (taps >= 3) { taps = 0; C.openDemo(); }
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-c-logo]')) logoTap();
  });

  function tabsHtml() {
    return TABS.map(function (tb) {
      return '<a class="c-tab' + (tb.center ? ' c-tab--sell' : '') + '" href="#' + tb.hash + '" data-tab="' + tb.id + '">' +
        '<span class="c-tab__ico">' + C.icon(tb.icon, tb.center ? 26 : 24) + '</span><span class="c-tab__lbl">' + C.esc(t(tb.label)) + '</span></a>';
    }).join('');
  }

  function buildRail() {
    var op = Store.getActiveOperator();
    railEl.innerHTML =
      '<div class="c-rail__brand">' + logoMark(36) + '<span class="c-rail__name">' + C.esc(t('brand.name')) + '</span></div>' +
      '<nav class="c-rail__nav">' + tabsHtml() + '</nav>' +
      '<button type="button" class="c-rail__me" data-c-profile>' + C.avatar(op.initials, 36) +
      '<span class="c-rail__who"><b>' + C.esc(op.name) + '</b><small>' + C.esc(op.roleLabel) + '</small></span></button>';
  }

  function buildTabbar() { tabEl.innerHTML = tabsHtml(); }

  function renderTop() {
    var cfg = current && current.cfg;
    var meta = (cfg && cfg.meta) || {};
    var st = Store.getState();
    var op = Store.getActiveOperator();
    var title = titleOverride != null ? titleOverride : (meta.title || '');
    var offline = !st.isOnline;
    var syncing = st.isOnline && st.syncingCount > 0;
    var unread = C.isOwner() ? Store.getUnreadNotificationCount() : 0;
    var html = '';
    if (meta.back) {
      html += '<button type="button" class="c-icon-btn" data-c-back aria-label="' + C.esc(t('shell.back')) + '">' + C.icon('back', 24) + '</button>';
    } else {
      html += '<span class="c-top__logo">' + logoMark(30) + '</span>';
    }
    html += '<h1 class="c-top__title">' + C.esc(title) + '</h1>';
    if (offline) html += '<span class="c-pill">' + C.icon('wifiOff', 14) + C.esc(t('shell.offline')) + '</span>';
    else if (syncing) html += '<span class="c-pill">' + C.esc(t('shell.syncing')) + '</span>';
    if (C.isOwner()) {
      html += '<a class="c-icon-btn c-top__bell" href="#/notificacoes" aria-label="' + C.esc(t('shell.notifications')) + '">' + C.icon('bell', 22) +
        (unread ? '<span class="c-count">' + (unread > 9 ? '9+' : unread) + '</span>' : '') + '</a>';
    }
    html += '<button type="button" class="c-top__me" data-c-profile aria-label="' + C.esc(t('shell.profileMenu')) + '">' + C.avatar(op.initials, 34) + '</button>';
    topEl.innerHTML = html;
  }

  function updateChrome() {
    var meta = (current && current.cfg.meta) || {};
    appEl.classList.toggle('is-bare', !!meta.bare);
    appEl.classList.toggle('is-notabs', !!meta.hideTabbar);
    appEl.classList.toggle('is-wide', !!meta.desktopWide);
    document.body.classList.toggle('c-notabs', !!meta.hideTabbar || !!meta.bare);
    var active = meta.tab || '';
    Array.prototype.forEach.call(document.querySelectorAll('.c-tab'), function (a) {
      var on = a.getAttribute('data-tab') === active;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    renderTop();
    buildRailMe();
  }
  function buildRailMe() {
    var me = railEl.querySelector('.c-rail__me');
    if (!me) return;
    var op = Store.getActiveOperator();
    me.innerHTML = C.avatar(op.initials, 36) + '<span class="c-rail__who"><b>' + C.esc(op.name) + '</b><small>' + C.esc(op.roleLabel) + '</small></span>';
  }

  C.setTitle = function (s) {
    titleOverride = s;
    var h = topEl && topEl.querySelector('.c-top__title');
    if (h) h.textContent = s || '';
  };

  /* ---------- focus / scroll preservation ---------- */
  function keyOf(el) {
    if (!el || !el.getAttribute) return null;
    var k = el.getAttribute('data-c-key');
    if (k) return '[data-c-key="' + k + '"]';
    if (el.id) return '#' + (window.CSS && CSS.escape ? CSS.escape(el.id) : el.id);
    if (el.name) return '[name="' + el.name + '"]';
    return null;
  }
  function snapshotFocus() {
    var a = document.activeElement;
    if (!a || !viewEl.contains(a)) return null;
    var sel = keyOf(a);
    if (!sel) return null;
    var textual = a.tagName === 'INPUT' || a.tagName === 'TEXTAREA';
    return { sel: sel, value: textual ? a.value : null, s: textual ? a.selectionStart : null, e: textual ? a.selectionEnd : null };
  }
  function restoreFocus(snap) {
    if (!snap) return;
    var n = viewEl.querySelector(snap.sel);
    if (!n) return;
    if (snap.value != null && n.value !== snap.value) n.value = snap.value;
    try { n.focus({ preventScroll: true }); if (snap.s != null && n.setSelectionRange) n.setSelectionRange(snap.s, snap.e); } catch (e) { /* ignore */ }
  }

  /* ---------- rendering ---------- */
  function renderScreen(isRerender) {
    if (!current) return;
    var snap = isRerender ? snapshotFocus() : null;
    var scroll = isRerender ? screenEl.scrollTop : 0;
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = null;
    rendering = true;
    viewEl.innerHTML = '';
    viewEl.classList.remove('is-enter');
    try {
      var r = current.cfg.render(viewEl, current.match.params, current.match.query);
      if (typeof r === 'function') cleanup = r;
    } catch (err) {
      console.error(err);
      viewEl.appendChild(C.empty({ icon: 'alert', text: String(err && err.message || err) }));
    }
    rendering = false;
    if (!isRerender) { void viewEl.offsetWidth; viewEl.classList.add('is-enter'); }
    screenEl.scrollTop = scroll;
    restoreFocus(snap);
  }

  function onRoute(match) {
    var cfg = match.config || { render: function () {}, meta: {} };
    current = { match: match, cfg: cfg };
    titleOverride = null;
    C._navCount++;
    C.closeSheets();
    C.dismissToast();
    updateChrome();
    renderScreen(false);
    if (!(cfg.meta && cfg.meta.keepFocus)) { /* move focus to view start for a11y without scrolling */
      viewEl.setAttribute('tabindex', '-1');
      try { viewEl.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }

  C.refresh = function () {
    if (!current) return;
    if (rendering) return;
    renderTop();
    renderScreen(true);
  };

  Store.subscribe(function () {
    if (rendering || queued || !current) return;
    queued = true;
    Promise.resolve().then(function () {
      queued = false;
      var meta = current.cfg.meta || {};
      updateChrome();
      if (meta.rerender !== false) renderScreen(true);
    });
  });

  /* ---------- profile / demo sheets ---------- */
  C.openProfile = function () {
    var op = Store.getActiveOperator();
    var items = [
      { icon: 'cash', title: t('shell.profile.cash'), href: '/caixa' },
      { icon: 'tag', title: t('shell.profile.labels'), href: '/etiquetas' },
      { icon: 'truck', title: t('shell.profile.entry'), href: '/entrada' },
      { icon: 'printer', title: t('shell.profile.printer'), href: '/impressora' }
    ];
    if (C.isOwner()) {
      items.push({ icon: 'users', title: t('shell.profile.team'), href: '/equipe' });
      items.push({ icon: 'store', title: t('shell.profile.store'), href: '/loja' });
    }
    var sh = C.sheet({
      title: op.name + ' · ' + op.roleLabel,
      body: function (el) {
        var list = C.list(items.map(function (it) {
          var row = C.row({ icon: it.icon, title: it.title, onClick: function () { sh.close(); C.go(it.href); } });
          return row;
        }));
        list.appendChild(C.row({ icon: 'logout', title: t('shell.profile.switch'), onClick: function () { sh.close(); C.go('/'); } }));
        list.appendChild(C.row({ icon: 'settings', title: t('shell.profile.demo'), onClick: function () { sh.close(); C.openDemo(); } }));
        el.appendChild(list);
      }
    });
    return sh;
  };

  C.openDemo = function () {
    return C.sheet({
      title: t('shell.demo.title'),
      body: function (el, sh) {
        var wrap = document.createElement('div');
        wrap.className = 'c-stack';
        var lbl = document.createElement('div');
        lbl.className = 'c-label';
        lbl.textContent = t('shell.demo.connection');
        var seg = C.segmented({
          value: Store.getState().isOnline ? 'on' : 'off',
          options: [{ value: 'on', label: t('shell.demo.online'), icon: 'check' }, { value: 'off', label: t('shell.demo.offline'), icon: 'wifiOff' }],
          onChange: function (v) {
            Store.setOnline(v === 'on', function (nums) { C.toast(t('shell.demo.synced') + ' · ' + nums.join(', ')); });
          }
        });
        wrap.appendChild(lbl);
        wrap.appendChild(seg);
        wrap.appendChild(C.row({ icon: 'bell', title: t('shell.demo.push'), onClick: function () {
          var txt = Store.triggerSimulatedNotification();
          sh.close();
          C.toast(txt, { action: { label: t('shell.notifications'), onClick: function () { C.go('/notificacoes'); } } });
        } }));
        wrap.appendChild(C.row({ icon: 'undo', title: t('shell.demo.reset'), danger: true, onClick: function () {
          Store.resetData();
          sh.close();
          C.go('/');
          C.toast(t('shell.demo.resetDone'));
        } }));
        el.appendChild(wrap);
      }
    });
  };

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-c-profile]')) { C.openProfile(); return; }
    if (e.target.closest('[data-c-back]')) {
      var m = current && current.cfg.meta;
      C.back(m && m.backTo);
    }
  });

  /* ---------- picker (route '/') ---------- */
  C.route('/', function (el) {
    var box = document.createElement('div');
    box.className = 'c-picker';
    box.innerHTML = '<div class="c-picker__brand">' + logoMark(72) + '<div class="c-picker__name">' + C.esc(t('shell.picker.brand')) + '</div>' +
      '<div class="c-picker__ver">' + C.esc(t('shell.picker.version')) + '</div></div>' +
      '<h1 class="c-picker__title">' + C.esc(t('shell.picker.title')) + '</h1>';
    var cards = [
      { id: 'funcionaria', name: t('shell.picker.employee'), role: t('shell.picker.employeeRole'), ini: 'JF' },
      { id: 'dona', name: t('shell.picker.owner'), role: t('shell.picker.ownerRole'), ini: 'DD' }
    ];
    var wrap = document.createElement('div');
    wrap.className = 'c-picker__cards';
    cards.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'c-pick';
      b.innerHTML = C.avatar(c.ini, 56) + '<span class="c-pick__txt"><b>' + C.esc(c.name) + '</b><small>' + C.esc(c.role) + '</small></span>' + C.icon('chevronRight', 20);
      b.addEventListener('click', function () {
        Store.setProfile(c.id);
        buildRail();
        C.go('/inicio');
      });
      wrap.appendChild(b);
    });
    box.appendChild(wrap);
    el.appendChild(box);
  }, { bare: true, title: '', rerender: false });

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'F2') {
      var s = document.querySelector('[data-c-search]');
      if (s) { e.preventDefault(); s.focus(); if (s.select) s.select(); }
    } else if (e.key === 'F8') {
      var h = document.querySelector('[data-c-hotkey="f8"]');
      if (h) { e.preventDefault(); if (!h.disabled) h.click(); }
    }
  });

  /* ---------- boot ---------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    var force = /[?&]sw=1/.test(location.search);
    if (local && !force) {
      // avoid stale cache while developing: drop any previous worker on localhost
      navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }).catch(function () {});
      return;
    }
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (err) { console.warn('SW', err); });
    });
  }

  function boot() {
    buildFrame();
    buildRail();
    buildTabbar();
    Router.start(onRoute);
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
