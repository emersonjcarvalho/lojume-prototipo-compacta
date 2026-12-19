/* MANAGE-1: Vendas, detalhe, Cancelar, Troca. */
(function () {
  var C = window.C, S = window.LojumeStore, t = window.t;
  var M1 = window.M1;
  function pl(base, n) { return t(base + (n === 1 ? '.one' : '.other'), { n: n }); }
  function norm(s) { return S.normalizeText(s || ''); }
  function digitsOf(s) { return String(s || '').replace(/\D/g, ''); }

  var METHOD_ICON = { pix: 'pix', dinheiro: 'cash', debito: 'card', credito: 'card' };
  var filter = 'hoje'; /* survives re-renders */
  /* previous days (Qui..Dom 13) for the "Semana" chip: label, count, cents */
  var WEEK_PREV = [['Qui 17/12', 12, 205500], ['Qua 16/12', 14, 242000], ['Ter 15/12', 9, 158000], ['Seg 14/12', 13, 214500], ['Dom 13/12', 11, 186000]];

  function notFound(el) {
    el.appendChild(C.empty({ icon: 'receipt', text: t('m1.sales.notFound'), action: { label: t('m1.sales.title'), href: '/vendas' } }));
  }

  /* ---------------- Lista ---------------- */
  C.route('/vendas', function (el) {
    var wrap = document.createElement('div');
    wrap.className = 'c-pad';
    var chips = C.chipRow([
      { label: t('m1.sales.today'), selected: filter === 'hoje', onClick: function () { filter = 'hoje'; C.refresh(); } },
      { label: t('m1.sales.week'), selected: filter === 'semana', onClick: function () { filter = 'semana'; C.refresh(); } }
    ]);
    wrap.appendChild(chips);
    var sales = S.getState().sales;
    var m = S.getTodayMetrics();
    var body = document.createElement('div');
    body.style.marginTop = 'var(--sp-3)';
    if (filter === 'hoje') {
      if (!sales.length) body.appendChild(C.empty({ icon: 'receipt', text: t('m1.sales.empty'), action: { label: window.t('m1.home.sell'), href: '/vender' } }));
      else body.appendChild(C.list(sales.map(function (s) { return M1.saleRow(s); })));
    } else {
      var total = WEEK_PREV.reduce(function (a, d) { return a + d[2]; }, m.totalCents);
      var count = WEEK_PREV.reduce(function (a, d) { return a + d[1]; }, m.count);
      body.appendChild(C.stat({ value: C.money(total), sub: pl('m1.sales.count', count) }));
      var rows = [C.row({ icon: 'calendar', title: t('m1.sales.today'), sub: pl('m1.sales.count', m.count), value: C.money(m.totalCents),
        onClick: function () { filter = 'hoje'; C.refresh(); } })];
      WEEK_PREV.forEach(function (d) { rows.push(C.row({ icon: 'calendar', title: d[0], sub: pl('m1.sales.count', d[1]), value: C.money(d[2]), chevron: false })); });
      body.appendChild(C.list(rows));
    }
    wrap.appendChild(body);
    el.appendChild(wrap);
  }, { tab: 'vendas', title: 'Vendas' });

  /* ---------------- Troca (escolher venda) ---------------- */
  var pickQ = '';
  C.route('/troca', function (el) {
    var wrap = document.createElement('div');
    wrap.className = 'c-pad';
    var results = document.createElement('div');
    var field = C.searchField({ placeholder: t('m1.exch.pickPlaceholder'), id: 'm1-exq', value: pickQ, onInput: function (v) { pickQ = v; paint(); } });
    field.input.setAttribute('data-c-key', 'm1-exq');
    field.input.setAttribute('autofocus', '');
    wrap.appendChild(field); wrap.appendChild(results); el.appendChild(wrap);
    function paint() {
      results.innerHTML = '';
      var nq = norm(pickQ), dq = digitsOf(pickQ);
      var list = S.getState().sales.filter(function (s) {
        if (s.syncStatus === 'cancelled') return false;
        if (!nq) return true;
        return norm(s.number).indexOf(nq) !== -1 || (dq && digitsOf(s.number).indexOf(dq) !== -1) ||
          (s.customer && norm(s.customer.name).indexOf(nq) !== -1) ||
          (s.items || []).some(function (i) { return norm(i.productName).indexOf(nq) !== -1; });
      }).slice(0, 8);
      if (!list.length) { results.appendChild(C.empty({ icon: 'search', text: t('m1.exch.none') })); return; }
      var wrapList = C.list(list.map(function (s) {
        var r = M1.saleRow(s);
        r.href = C.href('/vendas/' + encodeURIComponent(s.id) + '/troca');
        return r;
      }));
      results.appendChild(wrapList);
    }
    paint();
  }, { back: true, backTo: '/inicio', title: 'Troca', tab: 'vendas', rerender: false });

  /* ---------------- Troca (itens) ---------------- */
  var exSel = {}; /* saleId -> {idx: qty} */
  C.route('/vendas/:id/troca', function (el, params) {
    var sale = S.getSaleById(params.id);
    if (!sale || sale.syncStatus === 'cancelled') { notFound(el); return; }
    var sel = exSel[sale.id] || (exSel[sale.id] = {});
    var hero = C.stat({ label: t('m1.exch.credit'), value: '' });
    var listBox = document.createElement('div');
    var page = C.page(el, {
      body: function (b) { b.appendChild(hero); b.appendChild(listBox); },
      cta: { label: t('m1.exch.use'), disabled: true, onClick: go }
    });
    function remaining(it) { return Math.max(0, it.qty - (it.exchangedQty || 0)); }
    function credit() {
      var c = 0;
      sale.items.forEach(function (it, i) { if (sel[i]) c += sel[i] * S.getSaleItemUnitPaidCents(sale, i); });
      return c;
    }
    function paint() {
      var c = credit();
      hero.querySelector('.c-stat__value').textContent = C.money(c);
      page.setCta({ disabled: c <= 0 });
      listBox.innerHTML = '';
      var any = false;
      sale.items.forEach(function (it, i) {
        var rem = remaining(it);
        if (rem <= 0) return;
        any = true;
        var on = (sel[i] || 0) > 0;
        var wrapRow = document.createElement('div');
        wrapRow.className = 'm1-rowwrap';
        var btn = C.row({
          thumb: { slug: it.productSlug, color: it.color, size: 48 },
          title: it.productName, sub: it.color + ' · ' + it.size,
          value: C.money(S.getSaleItemUnitPaidCents(sale, i)), chevron: false,
          onClick: function () { sel[i] = on ? 0 : 1; paint(); }
        });
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.style.flex = '1';
        var tick = document.createElement('span');
        tick.className = 'm1-tick';
        tick.style.cssText = on ? 'background:var(--primary);border-color:var(--primary)' : '';
        tick.innerHTML = on ? C.icon('check', 16) : '';
        wrapRow.appendChild(tick);
        wrapRow.appendChild(btn);
        if (on && rem > 1) {
          var st = document.createElement('div');
          st.className = 'm1-step';
          st.innerHTML = '<button type="button" aria-label="-">' + C.icon('minus', 16) + '</button><span>' + sel[i] + '</span><button type="button" aria-label="+">' + C.icon('plus', 16) + '</button>';
          st.children[0].addEventListener('click', function () { sel[i] = Math.max(0, sel[i] - 1); paint(); });
          st.children[2].addEventListener('click', function () { sel[i] = Math.min(rem, sel[i] + 1); paint(); });
          wrapRow.appendChild(st);
        }
        tick.addEventListener('click', function () { sel[i] = on ? 0 : 1; paint(); });
        listBox.appendChild(wrapRow);
      });
      if (!any) listBox.appendChild(C.empty({ icon: 'box', text: t('m1.exch.soldOut') }));
    }
    function go() {
      var returned = [];
      sale.items.forEach(function (it, i) {
        if (sel[i] > 0) returned.push({ productSlug: it.productSlug, productName: it.productName, color: it.color, size: it.size, qty: sel[i], unitCreditCents: S.getSaleItemUnitPaidCents(sale, i) });
      });
      if (!returned.length) return;
      if (S.startExchange({ originSaleId: sale.id, returnedItems: returned })) {
        delete exSel[sale.id];
        C.vibrate(10);
        C.go('/vender');
      }
    }
    paint();
  }, { back: true, backTo: '/troca', title: 'Troca', tab: 'vendas', rerender: false });

  /* ---------------- Cancelar ---------------- */
  C.route('/vendas/:id/cancelar', function (el, params) {
    var sale = S.getSaleById(params.id);
    if (!sale || sale.syncStatus === 'cancelled') { notFound(el); return; }
    var reason = '', other = '';
    var box = document.createElement('div');
    var otherField = C.field({ multiline: true, placeholder: t('m1.cancel.otherPlaceholder'), id: 'm1-other', onInput: function (v) { other = v; refresh(); } });
    otherField.input.setAttribute('data-c-key', 'm1-other');
    otherField.hidden = true;
    var chipsBox = document.createElement('div');
    var page = C.page(el, {
      body: function (b) {
        b.appendChild(C.stat({ label: sale.number, value: C.money(sale.totalCents) }));
        var r = document.createElement('div'); r.className = 'm1-reason';
        r.appendChild(chipsBox); r.appendChild(otherField);
        b.appendChild(r);
      }
    });
    var bar = document.createElement('div');
    bar.className = 'c-cta';
    var btn = C.button({ label: t('m1.cancel.submit'), variant: 'danger', disabled: true, onClick: submit });
    bar.appendChild(btn); page.el.appendChild(bar);

    function reasonText() {
      if (!reason) return '';
      if (reason === 'outro') return other.trim();
      return t('m1.cancel.reasons.' + reason);
    }
    function refresh() { btn.disabled = !reasonText(); }
    function paintChips() {
      chipsBox.innerHTML = '';
      var row = C.chipRow(['erro', 'desistiu', 'outro'].map(function (k) {
        return { label: t('m1.cancel.reasons.' + k), selected: reason === k, onClick: function () { reason = k; otherField.hidden = k !== 'outro'; paintChips(); refresh(); if (k === 'outro') otherField.input.focus(); } };
      }));
      chipsBox.appendChild(row);
    }
    paintChips();

    function finish(approved) {
      var res = S.cancelSale(sale.id, reasonText(), approved);
      if (!res) return;
      C.vibrate(10);
      C.toast(t('m1.cancel.done', { num: sale.number }));
      C.go('/vendas/' + encodeURIComponent(sale.id), true);
    }
    function submit() {
      var txt = reasonText();
      if (!txt) return;
      C.confirm({ title: t('m1.cancel.confirmTitle', { num: sale.number }), body: t('m1.cancel.confirmBody'), confirmLabel: t('m1.cancel.confirmYes'), cancelLabel: t('m1.cancel.confirmNo'), danger: true }).then(function (ok) {
        if (!ok) return;
        if (S.canEmployeeCancelDirectly(sale)) { finish(S.getState().profile === 'dona'); return; }
        var timer;
        C.sheet({
          body: '<div class="m1-pending"><div class="m1-spin"></div><div>' + C.esc(t('m1.cancel.needsOwner')) + '</div><div class="c-muted">' + C.esc(t('m1.cancel.waiting')) + '</div></div>',
          onClose: function () { clearTimeout(timer); }
        });
        timer = setTimeout(function () {
          C.closeSheets();
          finish(true);
        }, 2000);
      });
    }
  }, { back: true, backTo: '/vendas', title: 'Cancelar', tab: 'vendas', rerender: false });

  /* ---------------- Detalhe ---------------- */
  C.route('/vendas/:id', function (el, params) {
    var sale = S.getSaleById(params.id);
    if (!sale) { notFound(el); return; }
    C.setTitle(sale.number);
    var cancelled = sale.syncStatus === 'cancelled';
    var hasRemaining = sale.items.some(function (it) { return it.qty - (it.exchangedQty || 0) > 0; });
    var id = encodeURIComponent(sale.id);
    var sub = sale.timeStr + ' · ' + t('m1.sales.channels.' + sale.channel) + ' · ' + sale.seller;

    var opts = {
      body: function (b) {
        var st = C.stat({ value: C.money(sale.totalCents), sub: sub });
        if (cancelled) st.classList.add('is-muted');
        b.appendChild(st);
        if (cancelled || sale.isExchange) {
          var bd = document.createElement('div');
          bd.innerHTML = cancelled ? C.badge(t('m1.sales.cancelled'), 'err') : C.badge(t('m1.sales.exchange'), 'warn');
          bd.style.marginBottom = 'var(--sp-2)';
          b.appendChild(bd);
        }
        if (cancelled && sale.cancelInfo) {
          b.appendChild(C.list([C.row({ icon: 'info', title: sale.cancelInfo.reason, sub: sale.cancelInfo.cancelledBy + ' · ' + sale.cancelInfo.timeStr, chevron: false })]));
        }
        b.appendChild(C.section(t('m1.sales.items')));
        b.appendChild(C.list(sale.items.map(function (it) {
          return C.row({
            thumb: { slug: it.productSlug, color: it.color, size: 44 }, title: it.productName,
            sub: t('m1.sales.qtyLine', { color: it.color, size: it.size, qty: it.qty }) + (it.exchangedQty ? t('m1.sales.exchangedNote') : ''),
            value: C.money(it.qty * it.unitPriceCents - (it.discountCents || 0)), chevron: false
          });
        })));
        if (sale.exchangeInfo && sale.exchangeInfo.creditCents) {
          b.appendChild(C.list([C.row({ icon: 'swap', title: t('m1.sales.credit'), value: '−' + C.money(sale.exchangeInfo.creditCents), chevron: false })]));
        }
        b.appendChild(C.section(t('m1.sales.payments')));
        var prow = (sale.payments || []).map(function (p) {
          return C.row({ icon: METHOD_ICON[p.method] || 'cash', title: t('m1.sales.methods.' + p.method), value: C.money(p.amountCents), chevron: false });
        });
        if (sale.changeCents > 0) prow.push(C.row({ icon: 'cash', title: t('m1.sales.change'), value: C.money(sale.changeCents), valueTone: 'muted', chevron: false }));
        b.appendChild(C.list(prow));
        b.appendChild(C.section(t('m1.sales.customer')));
        var cu = sale.customer;
        b.appendChild(C.list([cu && cu.name
          ? C.row({ avatar: cu.name, title: cu.name, sub: cu.phone, href: cu.id ? '/clientes/' + cu.id : null })
          : C.row({ icon: 'user', title: t('m1.sales.noCustomer'), valueTone: 'muted', chevron: false })]));
      }
    };
    if (!cancelled) {
      opts.cta = { label: t('m1.sales.exchangeBtn'), icon: 'swap', disabled: !hasRemaining, onClick: function () { C.go('/vendas/' + id + '/troca'); } };
      opts.secondary = [
        { label: t('m1.sales.receiptBtn'), variant: 'outline', href: '/recibo/' + id },
        { label: t('m1.sales.cancelBtn'), variant: 'ghost', danger: true, href: '/vendas/' + id + '/cancelar' }
      ];
    }
    C.page(el, opts);
  }, { back: true, backTo: '/vendas', title: 'Venda', tab: 'vendas' });
})();
