/* MANAGE-1: Início (Funcionária / Dona), Notificações, Busca. */
(function () {
  var C = window.C, S = window.LojumeStore, t = window.t;

  function pl(base, n) { return t(base + (n === 1 ? '.one' : '.other'), { n: n }); }
  function norm(s) { return S.normalizeText(s || ''); }
  function digitsOf(s) { return String(s || '').replace(/\D/g, ''); }

  /* ---- shared sale helpers (also used by sales.js through window.M1) ---- */
  var CHANNEL_ICON = { balcao: 'store', whatsapp: 'whatsapp', instagram: 'camera', outro: 'tag' };

  function saleBadge(sale) {
    if (sale.syncStatus === 'cancelled') return C.badge(t('m1.sales.cancelled'), 'err');
    if (sale.isExchange) return C.badge(t('m1.sales.exchange'), 'warn');
    return '';
  }

  function saleRow(sale, o) {
    o = o || {};
    var cust = sale.customer && sale.customer.name ? sale.customer.name : t('m1.sales.channels.' + sale.channel);
    var cancelled = sale.syncStatus === 'cancelled';
    var row = C.row({
      icon: CHANNEL_ICON[sale.channel] || 'receipt',
      html: true,
      title: C.esc(sale.number) + ' · ' + C.esc(sale.timeStr) + (saleBadge(sale) ? ' ' + saleBadge(sale) : ''),
      sub: C.esc(cust),
      value: cancelled ? '<s>' + C.esc(C.money(sale.totalCents)) + '</s>' : C.esc(C.money(sale.totalCents)),
      valueTone: cancelled ? 'muted' : null,
      href: '/vendas/' + encodeURIComponent(sale.id)
    });
    row.classList.add('m1-sale');
    return row;
  }
  window.M1 = { saleRow: saleRow, pl: pl, CHANNEL_ICON: CHANNEL_ICON };

  /* ---------------- Início ---------------- */
  var WEEK_MOCK = [186000, 214500, 158000, 242000, 205500]; /* 5 previous days (13..17/12) */

  function renderFuncionaria(el) {
    var m = S.getTodayMetrics();
    var cash = S.getState().cashSession;
    var cashOpen = !!(cash && cash.isOpen);

    var search = C.searchField({ placeholder: t('m1.home.searchPlaceholder'), id: 'm1-home-search' });
    search.input.readOnly = true;
    search.input.addEventListener('click', function () { C.go('/busca'); });
    search.input.addEventListener('focus', function () { C.go('/busca'); });

    C.page(el, {
      body: function (b) {
        b.appendChild(search);
        var hero = document.createElement('div');
        hero.className = 'm1-hero';
        hero.appendChild(C.stat({ label: t('m1.home.today'), value: C.money(m.totalCents), sub: pl('m1.home.sales', m.count) }));
        var chips = document.createElement('div');
        chips.className = 'm1-chiprow';
        chips.appendChild(cashOpen
          ? C.chip({ icon: 'cash', label: t('m1.home.cash', { v: C.money(m.expectedCashCents) }), onClick: function () { C.go('/caixa'); } })
          : C.chip({ icon: 'cash', label: t('m1.home.openCash'), tone: 'warn', onClick: function () { C.go('/caixa/abrir'); } }));
        hero.appendChild(chips);
        b.appendChild(hero);

        var short = document.createElement('div');
        short.className = 'm1-short';
        [['swap', 'exchange', '/troca'], ['truck', 'entry', '/entrada'], ['tag', 'labels', '/etiquetas']].forEach(function (s) {
          var a = document.createElement('a');
          a.className = 'm1-short__btn';
          a.href = C.href(s[2]);
          a.innerHTML = '<span class="m1-short__ico">' + C.icon(s[0], 24) + '</span><span>' + C.esc(t('m1.home.' + s[1])) + '</span>';
          short.appendChild(a);
        });
        b.appendChild(short);
      },
      cta: { label: t('m1.home.sell'), icon: 'plus', onClick: function () { C.go('/vender'); } }
    });
  }

  function renderDona(el) {
    var m = S.getTodayMetrics();
    var low = S.getReplenishmentList('7d').totalVariants;
    var pct = m.vsLastWeekPct;
    var vals = WEEK_MOCK.concat([m.totalCents]);
    var max = Math.max.apply(null, vals.concat([1]));
    var days = t('m1.home.days');
    /* 18/12/2026 is a Friday: bars cover Sun 13 .. Fri 18 */
    var lbls = [0, 1, 2, 3, 4, 5].map(function (i) { return i === 5 ? t('m1.home.today') : days[i]; });

    var page = C.page(el, {
      body: function (b) {
        var stat = C.stat({
          value: C.money(m.totalCents),
          sub: t('m1.home.vsWeek', { pct: (pct >= 0 ? '+' : '') + pct + '%' }), tone: pct >= 0 ? 'ok' : 'err'
        });
        stat.classList.add('m1-stat');
        b.appendChild(stat);
        var bars = document.createElement('div');
        bars.className = 'm1-bars';
        bars.setAttribute('aria-hidden', 'true');
        bars.innerHTML = vals.map(function (v, i) {
          return '<div class="m1-bar' + (i === 5 ? ' is-now' : '') + '"><i style="height:' + Math.max(6, Math.round(v / max * 100)) + '%"></i></div>';
        }).join('');
        b.appendChild(bars);
        var lb = document.createElement('div');
        lb.className = 'm1-barlbl';
        lb.setAttribute('aria-hidden', 'true');
        lb.innerHTML = lbls.map(function (l, i) { return '<span' + (i === 5 ? ' class="is-now"' : '') + '>' + C.esc(l) + '</span>'; }).join('');
        b.appendChild(lb);

        b.appendChild(C.list([
          C.row({ icon: 'receipt', title: pl('m1.home.sales', m.count), href: '/vendas' }),
          C.row({ icon: 'cash', title: t('m1.home.cashRow'), value: C.money(m.expectedCashCents), href: '/caixa' }),
          low > 0 ? C.row({ icon: 'alert', iconTone: 'warn', title: t('m1.home.low', { n: low }), valueTone: 'warn', href: '/repor' }) : null
        ]));
      }
    });
    if (low > 0) {
      var bar = document.createElement('div');
      bar.className = 'c-cta';
      bar.appendChild(C.button({ label: t('m1.home.restock'), variant: 'outline', icon: 'truck', href: '/repor' }));
      page.el.appendChild(bar);
    }
    /* warn colour on the "acabando" title */
    var rows = el.querySelectorAll('.c-row');
    if (low > 0 && rows[2]) rows[2].querySelector('.c-row__title').classList.add('is-warn');
  }

  C.route('/inicio', function (el) {
    var owner = C.isOwner();
    C.setTitle(owner ? t('m1.home.today') : t('m1.home.title'));
    if (owner) renderDona(el); else renderFuncionaria(el);
  }, { tab: 'inicio', title: 'Início' });

  /* ---------------- Notificações ---------------- */
  function notifIcon(n) {
    var h = String(n.targetHash || '');
    if (h.indexOf('#/vendas') === 0) return n.id && String(n.id).indexOf('n_cancel') === 0 ? 'alert' : 'receipt';
    if (h.indexOf('#/estoque') === 0) return 'box';
    if (h.indexOf('#/caixa') === 0) return 'cash';
    return 'bell';
  }

  C.route('/notificacoes', function (el) {
    var list = S.getState().notifications || [];
    var unread = S.getUnreadNotificationCount();
    var wrap = document.createElement('div');
    wrap.className = 'c-pad';
    if (!list.length) {
      wrap.appendChild(C.empty({ icon: 'bell', text: t('m1.notif.empty') }));
    } else {
      if (unread > 0) {
        var head = document.createElement('div');
        head.style.cssText = 'display:flex;justify-content:flex-end';
        head.appendChild(C.button({ label: t('m1.notif.markAll'), variant: 'ghost', small: true, block: false, onClick: function () { S.markAllNotificationsRead(); } }));
        wrap.appendChild(head);
      }
      wrap.appendChild(C.list(list.map(function (n) {
        var r = C.row({
          icon: notifIcon(n), html: true,
          title: C.esc(n.title) + (n.unread ? '<span class="m1-dot" aria-label="novo"></span>' : ''),
          value: n.time, valueTone: 'muted',
          chevron: false,
          onClick: function () {
            S.markNotificationRead(n.id);
            if (n.targetHash) C.go(n.targetHash);
          }
        });
        r.classList.add('m1-nrow');
        if (!n.unread) r.classList.add('is-read');
        return r;
      })));
    }
    el.appendChild(wrap);
  }, { back: true, backTo: '/inicio', title: 'Notificações', tab: null });

  /* ---------------- Busca ---------------- */
  var searchState = { q: '', open: {} };

  C.route('/busca', function (el) {
    searchState.open = {};
    var wrap = document.createElement('div');
    wrap.className = 'c-pad';
    var results = document.createElement('div');
    var field = C.searchField({
      placeholder: t('m1.home.searchPlaceholder'), id: 'm1-q', value: searchState.q,
      onInput: function (v) { searchState.q = v; searchState.open = {}; paint(); }
    });
    field.input.setAttribute('autofocus', '');
    field.input.setAttribute('data-c-key', 'm1-q');
    wrap.appendChild(field);
    wrap.appendChild(results);
    el.appendChild(wrap);

    function section(key, title, items, build) {
      if (!items.length) return;
      var open = searchState.open[key];
      var shown = open ? items : items.slice(0, 3);
      results.appendChild(C.section(title, items.length > 3 && !open ? { label: t('m1.search.all'), onClick: function () { searchState.open[key] = true; paint(); } } : null));
      results.appendChild(C.list(shown.map(build)));
    }

    function paint() {
      results.innerHTML = '';
      var q = searchState.q.trim();
      var nq = norm(q), dq = digitsOf(q);
      var prods = S.searchProducts(q);
      var custs = S.searchCustomers(q);
      var sales = S.getState().sales.filter(function (s) {
        if (!nq) return true;
        if (norm(s.number).indexOf(nq) !== -1) return true;
        if (dq && digitsOf(s.number).indexOf(dq) !== -1) return true;
        if (s.customer && norm(s.customer.name).indexOf(nq) !== -1) return true;
        return (s.items || []).some(function (i) { return norm(i.productName).indexOf(nq) !== -1; });
      });
      section('p', t('m1.search.products'), prods, function (p) {
        return C.row({ thumb: { slug: p.slug, color: p.colors[0], size: 40 }, title: p.name, value: C.money(p.priceCents), href: '/estoque/' + p.slug });
      });
      section('c', t('m1.search.customers'), custs, function (c) {
        return C.row({ avatar: c.name, title: c.name, sub: c.phone, href: '/clientes/' + c.id });
      });
      section('s', t('m1.search.sales'), sales, function (s) { return saleRow(s); });
      if (!results.firstChild) results.appendChild(C.empty({ icon: 'search', text: t('m1.search.none') }));
    }
    paint();
    setTimeout(function () { try { field.input.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 30);
  }, { back: true, backTo: '/inicio', title: 'Busca', tab: 'inicio', rerender: false });
})();
