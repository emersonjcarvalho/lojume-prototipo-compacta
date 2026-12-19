/* SELL group: Vender (scan-first), Cobrar, Pronto, Recibo. Plain ES5 IIFE. */
(function () {
  'use strict';

  var C = window.C;
  var S = window.LojumeStore;
  var esc = C.esc;
  var money = C.money;

  function T(k, v) { return window.t('sell.' + k, v); }
  function st() { return S.getState(); }
  function pieces(n) { return T(n === 1 ? 'vender.piecesOne' : 'vender.piecesMany', { n: n }); }
  function methodLabel(m) { return window.t('payment.methods.' + m); }
  function el(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html != null) d.innerHTML = html;
    return d;
  }
  function avail(slug, color, size) {
    var p = S.getProductBySlug(slug);
    return Math.max(0, S.getVariantStock(p, color, size) - S.getCartQtyForVariant(slug, color, size));
  }
  function swatch(color) {
    var hex = (window.ProductArt && window.ProductArt.colorHex) ? window.ProductArt.colorHex(color) : '#b9bec4';
    return '<span class="sell-sw" style="background:' + hex + '"></span>';
  }
  function isCash(m) { return m === 'dinheiro'; }
  function firstName(n) { return String(n || '').trim().split(/\s+/)[0]; }

  var justDone = null; /* sale id that just completed (toast once) */
  var lastMethod = 'pix';

  /* ===================================================================
     Picker sheet (color chips + size grid with stock)
     =================================================================== */
  function openPicker(p, onAdded) {
    var color = null;
    var size = null;
    var i;
    for (i = 0; i < p.colors.length && !color; i++) {
      for (var s0 = 0; s0 < p.sizes.length; s0++) {
        if (avail(p.slug, p.colors[i], p.sizes[s0]) > 0) { color = p.colors[i]; break; }
      }
    }
    if (!color) color = p.colors[0];

    var headEl, colorsEl, sizesEl, noteEl, addBtn;

    function sizesInStock() {
      return p.sizes.filter(function (z) { return avail(p.slug, color, z) > 0; });
    }
    function autoSize() {
      var ok = sizesInStock();
      size = ok.length === 1 ? ok[0] : null;
    }
    autoSize();

    function paint() {
      headEl.innerHTML = C.thumb(p.slug, color, 96) +
        '<div><div class="sell-pk__name">' + esc(p.name) + '</div><div class="sell-pk__price">' + esc(money(p.priceCents)) + '</div></div>';
      colorsEl.innerHTML = '';
      p.colors.forEach(function (c) {
        var chip = C.chip({ label: c, selected: c === color, onClick: function () { color = c; autoSize(); paint(); } });
        chip.insertAdjacentHTML('afterbegin', swatch(c));
        colorsEl.appendChild(chip);
      });
      sizesEl.innerHTML = '';
      p.sizes.forEach(function (z) {
        var n = avail(p.slug, color, z);
        var b = el('button', 'sell-size' + (z === size ? ' is-selected' : ''), '<b>' + esc(z) + '</b><small>' + n + '</small>');
        b.type = 'button';
        b.setAttribute('aria-label', z + ' · ' + (n > 0 ? n : T('picker.noStock')));
        b.setAttribute('aria-pressed', z === size ? 'true' : 'false');
        if (n <= 0) b.disabled = true;
        b.addEventListener('click', function () { size = z; paint(); });
        sizesEl.appendChild(b);
      });
      noteEl.textContent = sizesInStock().length ? '' : T('picker.noStockColor');
      if (addBtn) {
        addBtn.disabled = !size;
        addBtn.setAttribute('aria-disabled', size ? 'false' : 'true');
        addBtn.querySelector('span').textContent = size ? T('picker.add') : T('picker.pickSize');
      }
    }

    var sh = C.sheet({
      body: function (b) {
        var wrap = el('div', 'sell-pk');
        headEl = el('div', 'sell-pk__head');
        colorsEl = el('div', 'c-chips');
        sizesEl = el('div', 'sell-sizes');
        noteEl = el('div', 'sell-pk__note');
        wrap.appendChild(headEl); wrap.appendChild(colorsEl); wrap.appendChild(sizesEl); wrap.appendChild(noteEl);
        b.appendChild(wrap);
      },
      footer: function (f) {
        addBtn = C.button({
          label: T('picker.pickSize'), icon: 'plus', variant: 'primary',
          onClick: function () {
            if (!size) return;
            if (addVariant(p, color, size)) {
              sh.close();
              if (onAdded) onAdded(p, color, size);
            }
          }
        });
        f.appendChild(addBtn);
      }
    });
    paint();
    return sh;
  }

  var DEMO_CODES = ['VM-AZ-M', 'BT-OW-P'];
  var demoStep = 0;

  /* add one unit respecting stock; returns true when added */
  function addVariant(p, color, size) {
    var left = avail(p.slug, color, size);
    if (left <= 0) {
      C.toast(S.getVariantStock(p, color, size) <= 0 ? T('vender.noStock') : T('vender.onlyN', { n: S.getVariantStock(p, color, size) }), { tone: 'warn' });
      return false;
    }
    S.addCartItem(p.slug, color, size, 1);
    C.vibrate(10);
    return true;
  }

  /* ===================================================================
     Vender
     =================================================================== */
  C.route('/vender', function (container, params, query) {
    var queryText = '';
    var flashTimer = null;
    var page, vf, flashEl, searchWrap, qInput, clearBtn, topEl, resultsEl, cartEl;

    function goCobrar() {
      var c = S.calculateCart(st().cart);
      if (!c.lines.length && !c.isExchange) return;
      C.go('/vender/cobrar');
    }

    function flash(text) {
      flashEl.innerHTML = C.icon('check', 18) + '<span>' + esc(text) + '</span>';
      flashEl.classList.add('is-on');
      vf.classList.add('is-hit');
      clearTimeout(flashTimer);
      flashTimer = setTimeout(function () { flashEl.classList.remove('is-on'); vf.classList.remove('is-hit'); }, 1400);
    }
    function added(p, color, size) {
      flash(T('vender.added', { name: p.name, color: color, size: size }));
      paintCart();
    }

    function simulate() {
      var list = [];
      st().products.forEach(function (p) {
        p.colors.forEach(function (c) {
          p.sizes.forEach(function (z) { if (avail(p.slug, c, z) > 0) list.push([p, c, z]); });
        });
      });
      if (!list.length) { C.toast(T('vender.noStock'), { tone: 'warn' }); return; }
      if (!st().cart.lines.length) demoStep = 0; /* cart cleared or sale done: restart the demo sequence */
      var pick = null;
      var first = DEMO_CODES[demoStep];
      if (first) {
        var v = S.findVariantByCode(first);
        if (v && avail(v.product.slug, v.color, v.size) > 0) pick = [v.product, v.color, v.size];
      }
      if (!pick) pick = list[(demoStep >= DEMO_CODES.length ? demoStep - DEMO_CODES.length : demoStep) % list.length];
      demoStep++;
      if (addVariant(pick[0], pick[1], pick[2])) added(pick[0], pick[1], pick[2]);
    }

    function setQuery(q) {
      queryText = q;
      qInput.value = q;
      paintLeft();
    }

    function onEnter() {
      var q = qInput.value.trim();
      if (!q) return;
      var v = S.findVariantByCode(q);
      if (v) {
        if (addVariant(v.product, v.color, v.size)) added(v.product, v.color, v.size);
        setQuery('');
        qInput.focus();
        return;
      }
      var found = S.searchProducts(q);
      if (found.length === 1) openPicker(found[0], function (p, c, z) { added(p, c, z); setQuery(''); });
    }

    function paintLeft() {
      var q = queryText.trim();
      clearBtn.hidden = !qInput.value;
      vf.hidden = !!q;
      topEl.hidden = !!q;
      resultsEl.hidden = !q;
      if (!q) return;
      resultsEl.innerHTML = '';
      var rows = [];
      var v = S.findVariantByCode(q);
      if (v && v.stock > 0) {
        rows.push(C.row({
          thumb: { slug: v.product.slug, color: v.color, size: 40 },
          title: v.product.name, sub: v.color + ' · ' + v.size, value: money(v.product.priceCents), chevron: false,
          onClick: function () { if (addVariant(v.product, v.color, v.size)) { added(v.product, v.color, v.size); setQuery(''); } }
        }));
      }
      S.searchProducts(q).forEach(function (p) {
        var total = S.getProductSummary(p).totalPieces;
        rows.push(C.row({
          thumb: { slug: p.slug, color: p.colors[0], size: 40 },
          title: p.name, sub: pieces(total), value: money(p.priceCents), chevron: true,
          onClick: function () { openPicker(p, function (pp, c, z) { added(pp, c, z); setQuery(''); }); }
        }));
      });
      if (!rows.length) resultsEl.appendChild(C.empty({ icon: 'search', text: T('vender.none') }));
      else resultsEl.appendChild(C.list(rows));
    }

    function removeLine(l) {
      var snap = { slug: l.productSlug, color: l.color, size: l.size, qty: l.qty };
      S.removeCartLine(l.id);
      paintCart();
      C.toast(T('vender.removed'), { undo: function () { S.addCartItem(snap.slug, snap.color, snap.size, snap.qty); paintCart(); } });
    }

    function lineRow(l) {
      var r = el('div', 'sell-line');
      r.innerHTML = C.thumb(l.productSlug, l.color, 40) +
        '<div class="sell-line__main"><span class="sell-line__name">' + esc(l.productName) + '</span>' +
        '<span class="sell-line__sub">' + esc(l.color + ' · ' + l.size) + '</span></div>' +
        '<div class="sell-line__end"><span class="sell-line__price c-num">' + esc(money(l.lineNetCents)) + '</span><span class="sell-step"></span></div>';
      var step = r.querySelector('.sell-step');
      var minus = el('button', l.qty === 1 ? 'is-del' : '', C.icon(l.qty === 1 ? 'trash' : 'minus', 18));
      minus.type = 'button';
      minus.setAttribute('aria-label', l.qty === 1 ? T('vender.remove') : T('vender.dec'));
      minus.addEventListener('click', function () {
        if (l.qty <= 1) removeLine(l);
        else { S.setCartLineQty(l.id, l.qty - 1); paintCart(); }
      });
      var qty = el('b', 'c-num', String(l.qty));
      var plus = el('button', '', C.icon('plus', 18));
      plus.type = 'button';
      plus.setAttribute('aria-label', T('vender.inc'));
      plus.addEventListener('click', function () {
        var p = S.getProductBySlug(l.productSlug);
        if (addVariant(p, l.color, l.size)) paintCart();
      });
      step.appendChild(minus); step.appendChild(qty); step.appendChild(plus);
      return r;
    }

    function paintCart() {
      var cart = st().cart;
      var calc = S.calculateCart(cart);
      cartEl.innerHTML = '';
      if (calc.isExchange) {
        var cr = el('div', 'sell-credit', C.icon('swap', 20) + '<span>' + esc(T('vender.exchange')) + '</span><span class="c-num">−' + esc(money(calc.exchangeCreditCents)) + '</span>');
        var x = el('button', '', C.icon('x', 18));
        x.type = 'button';
        x.setAttribute('aria-label', T('vender.exchangeCancel'));
        x.addEventListener('click', function () {
          C.confirm({ title: T('vender.exchangeCancel'), body: T('vender.exchangeCancelBody'), confirmLabel: T('vender.exchangeCancelOk'), cancelLabel: T('vender.keep'), danger: true })
            .then(function (ok) { if (ok) { S.cancelCartExchange(); paintCart(); } });
        });
        cr.appendChild(x);
        cartEl.appendChild(cr);
      }
      calc.lines.forEach(function (l) { cartEl.appendChild(lineRow(l)); });
      vf.classList.toggle('sell-vf--compact', calc.lines.length > 0);
      var empty = !calc.lines.length && !calc.isExchange;
      var label = empty ? T('vender.cartEmpty')
        : (calc.isExchange && !calc.lines.length ? T('vender.exchangeCta', { total: money(calc.totalCents) })
          : T('vender.cta', { pieces: pieces(calc.totalPieces), total: money(calc.totalCents) }));
      page.setCta({ label: label, disabled: empty, hotkey: 'f8', onClick: goCobrar });
    }

    function body(b) {
      var cols = el('div', 'sell-cols');
      var left = el('div', 'sell-left');
      var right = el('div', 'sell-right');

      vf = el('button', 'sell-vf');
      vf.type = 'button';
      vf.setAttribute('aria-label', T('vender.simulate'));
      vf.innerHTML = '<span class="sell-vf__frame"><i></i><i></i><i></i><i></i></span><span class="sell-vf__line"></span>';
      flashEl = el('div', 'sell-vf__flash');
      flashEl.setAttribute('aria-live', 'polite');
      vf.appendChild(flashEl);
      var btn = el('span', 'sell-vf__btn', C.icon('scan', 20) + '<span>' + esc(T('vender.simulate')) + '</span>');
      vf.appendChild(btn);
      vf.addEventListener('click', simulate);

      searchWrap = C.searchField({ placeholder: T('vender.search'), id: 'sell-q', name: 'q', inputmode: 'search', autocomplete: 'off',
        onInput: function (v) { queryText = v; paintLeft(); } });
      qInput = searchWrap.input;
      qInput.setAttribute('enterkeyhint', 'search');
      qInput.setAttribute('autocapitalize', 'characters');
      qInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); onEnter(); }
        else if (e.key === 'Escape' && qInput.value) { e.stopPropagation(); setQuery(''); }
      });
      clearBtn = el('button', 'sell-clear', C.icon('x', 18));
      clearBtn.type = 'button';
      clearBtn.hidden = true;
      clearBtn.setAttribute('aria-label', T('vender.clear'));
      clearBtn.addEventListener('click', function () { setQuery(''); qInput.focus(); });
      searchWrap.querySelector('.c-field__box').appendChild(clearBtn);

      topEl = el('div', 'sell-top');
      topEl.appendChild(el('div', 'c-label', esc(T('vender.top'))));
      var chips = el('div', 'c-chips');
      st().products.filter(function (p) { return p.isTopSeller; }).slice(0, 4).forEach(function (p) {
        chips.appendChild(C.chip({ label: p.name, onClick: function () { openPicker(p, added); } }));
      });
      topEl.appendChild(chips);

      resultsEl = el('div', 'sell-results');
      resultsEl.hidden = true;

      left.appendChild(vf);
      left.appendChild(searchWrap);
      left.appendChild(topEl);
      left.appendChild(resultsEl);

      cartEl = el('div', 'sell-cart');
      right.appendChild(cartEl);

      cols.appendChild(left);
      cols.appendChild(right);
      b.appendChild(cols);
    }

    page = C.page(container, { body: body, cta: { label: T('vender.cartEmpty'), disabled: true, hotkey: 'f8', onClick: goCobrar } });
    page.el.classList.add('sell-page');
    paintCart();

    /* deep links from other screens: ?q=text prefill, ?p=slug opens the picker */
    if (query && query.q) setQuery(String(query.q));
    if (query && query.p) {
      var pp = S.getProductBySlug(query.p);
      if (pp) setTimeout(function () { openPicker(pp, added); }, 0);
    } else if (C.isDesktop()) {
      setTimeout(function () { qInput.focus(); }, 0);
    }
    return function () { clearTimeout(flashTimer); };
  }, { tab: 'vender', title: T('titles.vender'), desktopWide: true, rerender: false });

  /* ===================================================================
     Cobrar
     =================================================================== */
  var PAY = { sig: '', method: 'pix', card: 'credito', cash: 0, splits: [], splitMethod: 'pix', entry: 0, openCash: null };

  function resetPay() {
    PAY.cash = 0; PAY.splits = []; PAY.entry = 0; PAY.splitMethod = 'pix';
    PAY.method = lastMethod;
  }

  function openChannel(onDone) {
    var sh = C.sheet({
      title: T('channel.title'),
      body: function (b) {
        var cur = st().cart.channel;
        var rows = ['balcao', 'whatsapp', 'instagram', 'outro'].map(function (k) {
          return C.row({
            title: window.t('pos.channels.' + k), chevron: false, html: false,
            value: k === cur ? '✓' : '', valueTone: k === cur ? 'ok' : null,
            onClick: function () { S.setCartChannel(k); sh.close(); onDone(); }
          });
        });
        b.appendChild(C.list(rows));
      }
    });
  }

  function openCustomer(onDone) {
    var found = null;
    var digits = '';
    var nameVal = '';
    var phoneField, nameField, infoEl, recentEl, footEl;

    function choose(c) { S.setCartCustomer(c); sh.close(); onDone(); }

    function primary() {
      if (found) { choose(found); return; }
      if (digits.length >= 10) {
        if (!nameVal.trim()) { nameField.setError(T('customer.nameMissing')); nameField.input.focus(); return; }
        choose(S.createCustomer(nameVal.trim(), digits));
      }
    }

    function paintFoot() {
      footEl.innerHTML = '';
      var label = found ? T('customer.use', { name: firstName(found.name) }) : T('customer.add');
      var ready = !!found || (digits.length >= 10 && nameVal.trim().length > 0);
      var b = C.button({ label: label, variant: 'primary', onClick: primary });
      if (!ready && !(digits.length >= 10)) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      footEl.appendChild(b);
      footEl.appendChild(C.button({ label: T('customer.none'), variant: 'ghost', onClick: function () { S.setCartCustomer(null); sh.close(); onDone(); } }));
    }

    function paintInfo() {
      infoEl.innerHTML = '';
      recentEl.hidden = digits.length >= 10;
      nameField.hidden = !(digits.length >= 10 && !found);
      if (found) {
        infoEl.appendChild(C.row({ avatar: found.name, title: found.name, sub: found.phone, chevron: false }));
      }
      paintFoot();
    }

    var sh = C.sheet({
      title: T('customer.title'),
      body: function (b) {
        var wrap = el('div', 'sell-stack');
        phoneField = C.field({
          label: T('customer.phone'), type: 'tel', inputmode: 'tel', name: 'phone', autocomplete: 'off', placeholder: '(11) 9XXXX-XXXX',
          onInput: function (v) {
            var m = S.formatPhoneMask(v);
            phoneField.input.value = m;
            digits = S.extractDigits(m);
            found = digits.length >= 10 ? S.findCustomerByPhone(digits) : null;
            paintInfo();
          }
        });
        phoneField.input.setAttribute('data-c-autofocus', '');
        phoneField.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); primary(); } });
        nameField = C.field({ label: T('customer.name'), name: 'cname', autocomplete: 'off', onInput: function (v) { nameVal = v; nameField.setError(''); paintFoot(); } });
        nameField.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); primary(); } });
        nameField.hidden = true;
        infoEl = el('div');
        recentEl = el('div');
        recentEl.appendChild(C.section(T('customer.recent')));
        recentEl.appendChild(C.list(st().customers.slice(0, 3).map(function (c) {
          return C.row({ avatar: c.name, title: c.name, sub: c.phone, chevron: false, onClick: function () { choose(c); } });
        })));
        wrap.appendChild(phoneField); wrap.appendChild(infoEl); wrap.appendChild(nameField); wrap.appendChild(recentEl);
        b.appendChild(wrap);
      },
      footer: function (f) { footEl = f; }
    });
    paintInfo();
  }

  function openDiscount(calc, onDone) {
    var cart = st().cart;
    var base = calc.grossSubtotalCents - calc.itemDiscountsCents;
    var mode = (cart.orderDiscount && cart.orderDiscount.mode) || 'money';
    var val = (cart.orderDiscount && cart.orderDiscount.rawValue) || 0;
    var seg, kp, pctField, sumEl, footEl, quickEl;
    var maxPct = (st().permissions && typeof st().permissions.maxDiscountWithoutApprovalPct === 'number') ? st().permissions.maxDiscountWithoutApprovalPct : 10;

    function discCents() {
      var d = mode === 'percent' ? Math.round(base * val / 100) : val;
      return Math.max(0, Math.min(d, base));
    }
    function needsOk() {
      if (C.isOwner() || base <= 0) return false;
      return (discCents() / base) * 100 > maxPct + 1e-9;
    }
    function paintFoot() {
      footEl.innerHTML = '';
      var ask = needsOk();
      var label = ask ? T('discount.ask') : T('discount.apply');
      footEl.appendChild(C.button({ label: label, variant: 'primary', icon: ask ? 'user' : null, onClick: function () {
        S.setOrderDiscount(mode, val, ask || C.isOwner());
        if (ask) C.toast(T('discount.approved'));
        sh.close(); onDone();
      } }));
      if (cart.orderDiscount && cart.orderDiscount.rawValue > 0) {
        footEl.appendChild(C.button({ label: T('discount.remove'), variant: 'ghost', onClick: function () { S.setOrderDiscount('money', 0, false); sh.close(); onDone(); } }));
      }
    }
    function paint() {
      seg.setValue(mode);
      kp.hidden = mode !== 'money';
      pctField.hidden = mode !== 'percent';
      var d = discCents();
      sumEl.innerHTML = '<span>' + esc(T('discount.newTotal')) + '</span><b class="c-num">' + esc(money(Math.max(0, base - d - calc.exchangeCreditCents))) + '</b>';
      sumEl.classList.toggle('is-warn', needsOk());
      if (needsOk()) sumEl.innerHTML += '<span class="is-warn">' + esc(T('discount.needsOk', { pct: maxPct })) + '</span>';
      paintFoot();
    }
    function parsePct(v) {
      var n = Number(String(v).replace(',', '.'));
      return isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
    }
    function setMode(m, v) {
      mode = m; val = v;
      if (m === 'money') kp.setValue(v);
      else pctField.input.value = v ? String(v).replace('.', ',') : '';
      paint();
    }

    var sh = C.sheet({
      title: T('discount.title'),
      body: function (b) {
        var wrap = el('div', 'sell-stack');
        seg = C.segmented({ value: mode, options: [{ value: 'money', label: T('discount.money') }, { value: 'percent', label: T('discount.percent') }],
          onChange: function (m) { setMode(m, 0); } });
        quickEl = C.chipRow([
          C.chip({ label: money(1000), onClick: function () { setMode('money', 1000); } }),
          C.chip({ label: '5%', onClick: function () { setMode('percent', 5); } }),
          C.chip({ label: '10%', onClick: function () { setMode('percent', 10); } })
        ]);
        kp = C.keypad({ value: mode === 'money' ? val : 0, onChange: function (v) { val = v; paint(); } });
        pctField = C.field({ type: 'text', inputmode: 'decimal', placeholder: T('discount.pctPlaceholder'), name: 'pct', autocomplete: 'off',
          onInput: function (v) { val = parsePct(v); paint(); } });
        if (mode === 'percent' && val) pctField.input.value = String(val).replace('.', ',');
        sumEl = el('div', 'sell-sheetline');
        wrap.appendChild(seg); wrap.appendChild(quickEl); wrap.appendChild(kp); wrap.appendChild(pctField); wrap.appendChild(sumEl);
        b.appendChild(wrap);
      },
      footer: function (f) { footEl = f; }
    });
    paint();
  }

  C.route('/vender/cobrar', function (container) {
    var cart0 = st().cart;
    var calc0 = S.calculateCart(cart0);
    if (!calc0.lines.length && !calc0.isExchange) {
      setTimeout(function () { C.go('/vender', true); }, 0);
      return;
    }

    var calc, tot, page, heroEl, chipsEl, tilesEl, panelEl;
    var liveCashEl = null, liveChangeEl = null;

    function sigOf(c) { return JSON.stringify([c.totalCents, c.lines.map(function (l) { return l.id + ':' + l.qty; })]); }

    function recalc() {
      calc = S.calculateCart(st().cart);
      tot = calc.totalCents;
      var sg = sigOf(calc);
      if (PAY.sig !== sg) { PAY.sig = sg; resetPay(); }
    }

    function info() {
      var payments = [], paid = 0, change = 0, remaining = 0, ok = false;
      if (tot === 0) { ok = true; }
      else if (PAY.method === 'pix') { payments = [{ method: 'pix', amountCents: tot }]; paid = tot; ok = true; }
      else if (PAY.method === 'cartao') { payments = [{ method: PAY.card, amountCents: tot }]; paid = tot; ok = true; }
      else if (PAY.method === 'dinheiro') {
        var v = PAY.cash || tot;
        if (v >= tot) { payments = [{ method: 'dinheiro', amountCents: v }]; paid = v; change = v - tot; ok = true; }
        else remaining = tot - v;
      } else {
        payments = PAY.splits.slice();
        payments.forEach(function (p) { paid += p.amountCents; });
        if (paid >= tot) { ok = true; change = paid - tot; } else remaining = tot - paid;
      }
      return { payments: payments, paid: paid, change: change, remaining: remaining, ok: ok };
    }

    function ctaLabel(i) {
      if (tot === 0) {
        if (calc.refundCents > 0) return T('cobrar.finishRefund', { v: money(calc.refundCents) });
        return calc.isExchange ? T('cobrar.finishExchange') : T('cobrar.finishZero');
      }
      if (i.ok) return T('cobrar.received', { v: money(i.paid) });
      if (PAY.method === 'dividir' && PAY.entry > 0) return T('cobrar.add', { v: money(PAY.entry) });
      return T('cobrar.missing', { v: money(i.remaining) });
    }
    function updateCta() {
      page.setCta({ label: ctaLabel(info()), hotkey: 'f8', onClick: onCta });
    }

    function needOpenCash() {
      if (st().cashSession.isOpen || tot === 0) return false;
      if (PAY.method === 'dinheiro') return true;
      if (PAY.method === 'dividir') return PAY.splitMethod === 'dinheiro' || PAY.splits.some(function (p) { return isCash(p.method); });
      return false;
    }

    function onCta() {
      var i = info();
      if (i.ok) { finish(i); return; }
      if (PAY.method === 'dinheiro') {
        PAY.splits = [{ method: 'dinheiro', amountCents: PAY.cash || 0 }];
        PAY.cash = 0; PAY.method = 'dividir'; PAY.splitMethod = 'pix'; PAY.entry = 0;
        paintTiles(); paintPanel(); updateCta();
      } else if (PAY.method === 'dividir' && PAY.entry > 0) {
        addSplit();
      }
    }

    function addSplit() {
      var i = info();
      var amt = PAY.entry;
      if (amt <= 0) return;
      var key = PAY.splitMethod;
      if (key !== 'dinheiro') amt = Math.min(amt, i.remaining);
      PAY.splits.push({ method: key === 'cartao' ? PAY.card : key, amountCents: amt });
      PAY.entry = 0;
      PAY.splitMethod = key === 'pix' ? 'dinheiro' : 'pix';
      C.vibrate(10);
      paintPanel(); updateCta();
    }

    function finish(i) {
      var needsCash = i.payments.some(function (p) { return isCash(p.method); });
      if (needsCash && !st().cashSession.isOpen) S.openCashSession(PAY.openCash || st().yesterdayClosingCents || 10000);
      var sale = S.completeSale(i.payments);
      if (!sale) { C.toast(T('cobrar.failed'), { tone: 'err' }); return; }
      if (PAY.method !== 'dividir') lastMethod = PAY.method; else lastMethod = 'pix';
      PAY.sig = '';
      justDone = sale.id;
      C.vibrate(20);
      C.go('/vender/pronto/' + encodeURIComponent(sale.id), true);
      C.maybeShowInstallHint();
    }

    /* ---- painting ---- */
    function paintTop() {
      var cart = st().cart;
      var label, value, sub = '';
      if (calc.refundCents > 0) { label = T('cobrar.refund'); value = calc.refundCents; }
      else if (calc.isExchange) { label = tot === 0 ? T('cobrar.diff') : T('cobrar.toPay'); value = tot; }
      else { label = T('cobrar.total'); value = tot; }
      if (calc.isExchange) sub = T('cobrar.credit', { v: money(calc.exchangeCreditCents) });
      heroEl.innerHTML = '<div class="sell-hero__label">' + esc(label) + '</div><div class="sell-hero__value">' + esc(money(value)) + '</div>' +
        (sub ? '<div class="sell-hero__sub">' + esc(sub) + '</div>' : '');
      chipsEl.innerHTML = '';
      var cust = cart.customer;
      chipsEl.appendChild(C.chip({ icon: cust ? 'user' : 'userPlus', label: cust ? firstName(cust.name) : T('cobrar.customer'), selected: !!cust,
        onClick: function () { openCustomer(refreshAll); } }));
      var disc = calc.orderDiscountCents;
      chipsEl.appendChild(C.chip({ icon: 'tag', label: disc > 0 ? '−' + money(disc) : T('cobrar.discount'), selected: disc > 0,
        onClick: function () { openDiscount(calc, refreshAll); } }));
      chipsEl.appendChild(C.chip({ label: window.t('pos.channels.' + cart.channel), caret: true, onClick: function () { openChannel(refreshAll); } }));
    }

    function paintTiles() {
      tilesEl.innerHTML = '';
      tilesEl.hidden = tot === 0;
      [['pix', 'pix'], ['dinheiro', 'cash'], ['cartao', 'card'], ['dividir', 'split']].forEach(function (m) {
        var b = el('button', 'sell-tile' + (PAY.method === m[0] ? ' is-selected' : ''), C.icon(m[1], 28) + '<span>' + esc(T('cobrar.' + m[1])) + '</span>');
        b.type = 'button';
        b.setAttribute('aria-pressed', PAY.method === m[0] ? 'true' : 'false');
        b.addEventListener('click', function () {
          if (PAY.method === m[0]) return;
          PAY.method = m[0]; PAY.cash = 0; PAY.entry = 0;
          if (m[0] === 'dividir') { PAY.splitMethod = 'pix'; }
          paintTiles(); paintPanel(); updateCta();
        });
        tilesEl.appendChild(b);
      });
    }

    function openCashBox() {
      var box = el('div', 'sell-open');
      box.appendChild(el('span', '', esc(T('cobrar.cashClosed'))));
      var y = st().yesterdayClosingCents || 0;
      var opts = [];
      if (y > 0) opts.push({ v: y, l: T('cobrar.openYesterday', { v: money(y) }) });
      [10000, 20000].forEach(function (v) { if (v !== y) opts.push({ v: v, l: money(v) }); });
      if (PAY.openCash == null) PAY.openCash = opts[0].v;
      var row = el('div', 'c-chips');
      opts.forEach(function (o) {
        row.appendChild(C.chip({ label: o.l, selected: PAY.openCash === o.v, onClick: function () { PAY.openCash = o.v; paintPanel(); } }));
      });
      box.appendChild(row);
      return box;
    }

    function paintPanel() {
      panelEl.innerHTML = '';
      liveCashEl = liveChangeEl = null;
      panelEl.hidden = tot === 0;
      if (tot === 0) return;
      if (PAY.method === 'cartao') {
        panelEl.appendChild(C.segmented({ value: PAY.card, options: [{ value: 'credito', label: T('cobrar.creditCard') }, { value: 'debito', label: T('cobrar.debit') }],
          onChange: function (v) { PAY.card = v; updateCta(); } }));
      } else if (PAY.method === 'dinheiro') {
        var box = el('div', 'sell-cash');
        liveCashEl = el('div', 'sell-cash__val');
        liveChangeEl = el('div', 'sell-cash__change');
        box.appendChild(liveCashEl); box.appendChild(liveChangeEl);
        panelEl.appendChild(box);
        panelEl.appendChild(C.keypad({ value: PAY.cash, display: false, quick: [5000, 10000, 20000], onChange: function (v) { PAY.cash = v; updateLive(); } }));
        if (needOpenCash()) panelEl.appendChild(openCashBox());
        updateLive();
      } else if (PAY.method === 'dividir') {
        paintSplit();
      }
    }

    function updateLive() {
      if (liveCashEl) {
        var v = PAY.cash || tot;
        liveCashEl.textContent = money(v);
        liveCashEl.classList.toggle('is-muted', !PAY.cash);
        if (v >= tot) {
          liveChangeEl.className = 'sell-cash__change is-ok';
          liveChangeEl.textContent = T('cobrar.change') + ' ' + money(v - tot);
        } else {
          liveChangeEl.className = 'sell-cash__change is-warn';
          liveChangeEl.textContent = T('cobrar.remaining') + ' ' + money(tot - v);
        }
      }
      updateCta();
    }

    function paintSplit() {
      var i = info();
      if (PAY.splits.length) {
        var list = el('div');
        PAY.splits.forEach(function (p, idx) {
          var ico = isCash(p.method) ? 'cash' : (p.method === 'pix' ? 'pix' : 'card');
          var r = el('div', 'sell-pay', '<span class="sell-pay__ico">' + C.icon(ico, 22) + '</span><span class="sell-pay__t">' + esc(methodLabel(p.method)) + '</span><span class="sell-pay__v">' + esc(money(p.amountCents)) + '</span>');
          var x = el('button', '', C.icon('x', 18));
          x.type = 'button';
          x.setAttribute('aria-label', T('cobrar.removePay'));
          x.addEventListener('click', function () { PAY.splits.splice(idx, 1); paintPanel(); updateCta(); });
          r.appendChild(x);
          list.appendChild(r);
        });
        panelEl.appendChild(list);
      }
      if (i.remaining > 0) {
        panelEl.appendChild(el('div', 'sell-rest', '<span>' + esc(T('cobrar.remaining')) + '</span><span class="is-warn c-num">' + esc(money(i.remaining)) + '</span>'));
        panelEl.appendChild(C.segmented({
          value: PAY.splitMethod,
          options: [{ value: 'pix', label: T('cobrar.pix') }, { value: 'dinheiro', label: T('cobrar.cash') }, { value: 'cartao', label: T('cobrar.card') }],
          onChange: function (v) { PAY.splitMethod = v; PAY.entry = 0; paintPanel(); updateCta(); }
        }));
        panelEl.appendChild(C.keypad({ value: PAY.entry, quick: [i.remaining], onChange: function (v) { PAY.entry = v; updateCta(); } }));
      } else if (i.change > 0) {
        panelEl.appendChild(el('div', 'sell-rest', '<span>' + esc(T('cobrar.change')) + '</span><span class="is-ok c-num">' + esc(money(i.change)) + '</span>'));
      }
      if (needOpenCash()) panelEl.appendChild(openCashBox());
    }

    function refreshAll() { recalc(); paintTop(); paintTiles(); paintPanel(); updateCta(); }

    recalc();
    page = C.page(container, {
      body: function (b) {
        heroEl = el('div', 'sell-hero');
        chipsEl = el('div', 'sell-chips');
        tilesEl = el('div', 'sell-tiles');
        panelEl = el('div', 'sell-panel');
        b.appendChild(heroEl); b.appendChild(chipsEl); b.appendChild(tilesEl); b.appendChild(panelEl);
      },
      cta: { label: '', hotkey: 'f8', onClick: onCta }
    });
    paintTop(); paintTiles(); paintPanel(); updateCta();
  }, { tab: 'vender', title: T('titles.cobrar'), back: true, backTo: '/vender', hideTabbar: true, rerender: false });

  /* ===================================================================
     Share / print helpers (simulated)
     =================================================================== */
  function receiptText(sale) {
    var info = S.getStoreInfo();
    var items = sale.items.map(function (it) { return it.qty + 'x ' + it.productName + ' ' + it.color + ' ' + it.size; }).join('\n');
    return T('pronto.shareText', { store: info.name, num: sale.number, items: items, total: money(sale.totalCents), thanks: window.t('receipt.thanksFooter') });
  }

  function openShare(sale) {
    var phoneField, footBtn;
    var sh = C.sheet({
      title: T('pronto.shareTitle'),
      body: function (b) {
        var wrap = el('div', 'sell-stack');
        wrap.appendChild(C.row({ icon: 'receipt', title: T('pronto.pdfFile', { num: String(sale.number).replace('#', '') }), sub: 'PDF · 18 KB', chevron: false }));
        phoneField = C.field({
          label: T('pronto.phone'), type: 'tel', inputmode: 'tel', name: 'sharephone', autocomplete: 'off',
          value: sale.customer ? S.formatPhoneMask(sale.customer.phone) : '', placeholder: '(11) 9XXXX-XXXX',
          onInput: function () { phoneField.input.value = S.formatPhoneMask(phoneField.input.value); phoneField.setError(''); }
        });
        phoneField.input.setAttribute('data-c-autofocus', '');
        wrap.appendChild(phoneField);
        b.appendChild(wrap);
      },
      footer: function (f) {
        footBtn = C.button({ label: T('pronto.shareSend'), icon: 'whatsapp', onClick: function () {
          var d = S.extractDigits(phoneField.input.value);
          if (d.length < 10) { phoneField.setError(T('pronto.needPhone')); phoneField.input.focus(); return; }
          var text = receiptText(sale);
          if (!C.isDesktop() && navigator.share) { try { navigator.share({ title: sale.number, text: text }).catch(function () {}); } catch (e) { /* ignore */ } }
          var who = (sale.customer && S.extractDigits(sale.customer.phone) === d) ? sale.customer.name : '';
          sh.close();
          C.toast(who ? T('pronto.sentTo', { name: who }) : T('pronto.sentPhone'));
        } });
        f.appendChild(footBtn);
        f.appendChild(C.button({ label: T('pronto.shareCopy'), icon: 'copy', variant: 'ghost', onClick: function () {
          try { if (navigator.clipboard) navigator.clipboard.writeText(receiptText(sale)); } catch (e) { /* ignore */ }
          sh.close(); C.toast(T('pronto.copied'));
        } }));
      }
    });
  }

  function doPrint(sale) {
    var printer = S.getPairedPrinter();
    if (printer) {
      var timer = null;
      var sh = C.sheet({
        body: function (b) { b.appendChild(el('div', 'sell-printing', '<div class="sell-spin"></div><span>' + esc(T('pronto.printing')) + '</span><span class="c-muted">' + esc(printer.name) + '</span>')); },
        onClose: function () { clearTimeout(timer); }
      });
      timer = setTimeout(function () { sh.close(); C.toast(T('pronto.printed')); }, 1400);
      return;
    }
    var sh2 = C.sheet({
      title: T('pronto.noPrinter'),
      body: function (b) {
        b.appendChild(C.list([
          C.row({ icon: 'printer', title: T('pronto.connect'), onClick: function () { sh2.close(); C.go('/impressora'); } }),
          C.row({ icon: 'share', title: T('pronto.sendPdf'), onClick: function () { sh2.close(); setTimeout(function () { openShare(sale); }, 200); } })
        ]));
      }
    });
  }

  /* ===================================================================
     Pronto
     =================================================================== */
  C.route('/vender/pronto/:id', function (container, params) {
    var sale = S.getSaleById(params.id);
    if (!sale) { setTimeout(function () { C.go('/vender', true); }, 0); return; }
    document.body.classList.add('sell-pronto');

    var pending = sale.syncStatus === 'pending';
    var refund = (sale.exchangeInfo && sale.exchangeInfo.refundCents) || 0;
    var label, hero, heroOk = false;
    if (refund > 0) { label = T('pronto.refund'); hero = refund; heroOk = true; }
    else if (sale.changeCents > 0) { label = T('pronto.change'); hero = sale.changeCents; heroOk = true; }
    else { label = T('pronto.total'); hero = sale.totalCents; }
    var title = pending ? T('pronto.offline') : (sale.isExchange ? T('pronto.exchangeDone') : T('pronto.done'));
    var who = sale.customer ? sale.customer.name : T('pronto.noCustomer');

    var page = C.page(container, {
      body: function (b) {
        var d = el('div', 'sell-done');
        d.innerHTML = '<div class="sell-check' + (pending ? ' is-warn' : '') + '">' + C.icon(pending ? 'clock' : 'check', 48) + '</div>' +
          '<div class="sell-done__label">' + esc(label) + '</div>' +
          '<div class="sell-done__hero' + (heroOk ? ' is-ok' : '') + '">' + esc(money(hero)) + '</div>' +
          '<div class="sell-done__meta">' + esc(sale.number + ' · ' + who) + '</div>' +
          (pending || sale.isExchange ? '<div class="c-muted">' + esc(title) + '</div>' : '');
        var link = el('div', 'sell-done__link');
        link.appendChild(C.row({ icon: 'receipt', title: T('pronto.viewReceipt'), href: '/recibo/' + encodeURIComponent(sale.id) }));
        d.appendChild(link);
        b.appendChild(d);
      },
      cta: { label: T('pronto.send'), icon: 'whatsapp', onClick: function () { openShare(sale); } },
      secondary: [
        { label: T('pronto.print'), icon: 'printer', variant: 'outline', onClick: function () { doPrint(sale); } },
        { label: T('pronto.newSale'), variant: 'ghost', onClick: function () { C.go('/vender'); } }
      ]
    });
    page.el.classList.add('sell-pronto-page');

    if (justDone === sale.id) {
      justDone = null;
      C.toast(T('pronto.undoToast'), { undo: function () {
        if (S.cancelSale(sale.id, T('pronto.undoReason'), C.isOwner())) {
          C.go('/vender', true);
          C.toast(T('pronto.undone'));
        }
      } });
    }
    return function () { document.body.classList.remove('sell-pronto'); };
  }, { tab: 'vender', title: T('titles.pronto'), hideTabbar: true, rerender: false });

  /* ===================================================================
     Recibo (thermal preview)
     =================================================================== */
  function paperHtml(sale, query) {
    var tt = window.t;
    var info = S.getStoreInfo();
    var cancelled = sale.syncStatus === 'cancelled' || (query && query.tipo === 'cancelamento');
    var exch = !!sale.isExchange && !cancelled;
    var dup = !!(query && query.via === '2');
    var head = tt('receipt.headerTitle');
    if (cancelled) head = tt('receipt.headerCancelTitle');
    else if (exch) head = tt('receipt.headerExchangeTitle');
    var customer = sale.customer ? sale.customer.name : tt('pos.customerConsumer');
    var h = '';
    function row(a, b2, cls) { return '<div class="sell-paper__r' + (cls ? ' ' + cls : '') + '"><span>' + esc(a) + '</span><span>' + esc(b2) + '</span></div>'; }

    h += '<div class="sell-paper__c"><b>' + esc(info.name.toUpperCase()) + '</b><div>' + esc(info.address) + '</div><div>' + esc(info.phone + ' · ' + info.instagram) + '</div></div><hr>';
    h += '<div class="sell-paper__c"><b>' + esc(head) + '</b><div><b>' + esc(tt('receipt.nonFiscalNotice')) + '</b></div>' +
      (exch ? '<div><b>' + esc(tt('receipt.exchangeBanner')) + '</b></div>' : '') +
      (cancelled ? '<div><b>' + esc(tt('receipt.cancelledBanner')) + '</b></div>' : '') +
      (dup ? '<div><b>' + esc(tt('receipt.duplicateCopyBanner')) + '</b></div>' : '') + '</div><hr>';
    h += '<div>' + esc(tt('receipt.saleNumLine', { num: sale.number })) + '</div>';
    if (exch && sale.exchangeInfo && sale.exchangeInfo.originSaleNumber) h += '<div>' + esc(tt('receipt.exchangeOriginLine', { num: sale.exchangeInfo.originSaleNumber })) + '</div>';
    h += '<div>' + esc(tt('receipt.dateLine', { date: sale.dateStr + ' ' + sale.timeStr })) + '</div>' +
      '<div>' + esc(tt('receipt.sellerLine', { seller: sale.seller })) + '</div>' +
      '<div>' + esc(tt('receipt.customerLine', { customer: customer })) + '</div>' +
      '<div>' + esc(tt('receipt.channelLine', { channel: tt('pos.channels.' + sale.channel) })) + '</div>';
    if (cancelled && sale.cancelInfo) {
      h += '<div>' + esc(tt('receipt.cancelByLine', { by: sale.cancelInfo.cancelledBy, time: sale.cancelInfo.timeStr })) + '</div>' +
        '<div>' + esc(tt('receipt.cancelReasonLine', { reason: sale.cancelInfo.reason })) + '</div>';
    }
    h += '<hr>';

    if (exch && sale.exchangeInfo && sale.exchangeInfo.returnedItems && sale.exchangeInfo.returnedItems.length) {
      h += '<div><b>' + esc(tt('receipt.returnedItemsSection')) + '</b></div>';
      sale.exchangeInfo.returnedItems.forEach(function (r) {
        h += '<div class="sell-paper__item"><div><b>' + esc(r.productName) + '</b></div>' +
          row(tt('receipt.itemSubline', { color: r.color, size: r.size, qty: r.qty, unit: money(r.unitCreditCents) }), '-' + money(r.lineCreditCents)) + '</div>';
      });
      h += '<hr>';
    }
    if (sale.items.length) {
      var hd = cancelled ? tt('receipt.returnedSectionCancel') : (exch ? tt('receipt.newItemsSection') : tt('receipt.itemsSection'));
      h += '<div><b>' + esc(hd) + '</b></div>';
      var count = 0;
      sale.items.forEach(function (it) {
        count += it.qty;
        var disc = it.discountCents || 0;
        h += '<div class="sell-paper__item"><div><b>' + esc(it.productName) + '</b></div>' +
          row(tt('receipt.itemSubline', { color: it.color, size: it.size, qty: it.qty, unit: money(it.unitPriceCents) }), money(it.qty * it.unitPriceCents - disc)) +
          (disc > 0 ? '<div>' + esc(tt('receipt.itemDiscountLine', { amount: money(disc) })) + '</div>' : '') + '</div>';
      });
      h += '<hr>';
    }
    var allDisc = (sale.itemDiscountsCents || 0) + (sale.orderDiscountCents || 0);
    var credit = (sale.exchangeInfo && sale.exchangeInfo.creditCents) || 0;
    var refund = (sale.exchangeInfo && sale.exchangeInfo.refundCents) || 0;
    h += row(tt('receipt.subtotalRow'), money(sale.subtotalCents));
    if (allDisc > 0) h += row(tt('receipt.discountRow'), '-' + money(allDisc));
    if (credit > 0) h += row(tt('receipt.exchangeCreditRow'), '-' + money(credit));
    h += '<div class="sell-paper__tot"><span>' + esc(cancelled ? tt('receipt.voidedTotalRow') : tt('receipt.totalRow')) + '</span><span>' + esc(money(sale.totalCents)) + '</span></div>';
    if (refund > 0) h += row(tt('receipt.exchangeRefundRow'), money(refund), 'b');
    var pcs = 0; sale.items.forEach(function (it) { pcs += it.qty; });
    h += '<div>' + esc(tt('receipt.piecesCountRow', { count: pcs })) + '</div><hr>';
    h += '<div><b>' + esc(tt('receipt.paymentsSection')) + '</b></div>';
    if (!sale.payments.length) h += '<div>' + esc(tt('receipt.noExtraPaymentLine')) + '</div>';
    sale.payments.forEach(function (p) { h += row(methodLabel(p.method), money(p.amountCents)); });
    if (sale.changeCents > 0) h += row(tt('receipt.changeRow'), money(sale.changeCents), 'b');
    h += '<hr><div class="sell-paper__c"><div>' + esc(cancelled ? tt('receipt.cancelFooter') : info.exchangePolicy) + '</div><div>' + esc(tt('receipt.thanksFooter')) + '</div></div>';
    return h;
  }

  C.route('/recibo/:id', function (container, params, query) {
    var sale = S.getSaleById(params.id);
    if (!sale) { setTimeout(function () { C.go('/vender', true); }, 0); return; }
    var paper, seg;

    function paintPaper() {
      var w = st().receiptWidthMm === 58 ? 58 : 80;
      paper.className = 'sell-paper sell-paper--' + w;
      paper.innerHTML = paperHtml(sale, query);
      if (seg && seg.getValue() !== w) seg.setValue(w);
    }
    var hasPrinter = !!S.getPairedPrinter();
    var page = C.page(container, {
      body: function (b) {
        seg = C.segmented({ value: st().receiptWidthMm === 58 ? 58 : 80,
          options: [{ value: 58, label: T('receipt.mm58') }, { value: 80, label: T('receipt.mm80') }],
          onChange: function (v) { S.setReceiptWidth(v); paintPaper(); } });
        var stage = el('div', 'sell-stage');
        paper = el('article', 'sell-paper');
        stage.appendChild(paper);
        b.appendChild(seg); b.appendChild(stage);
        paintPaper();
      },
      cta: hasPrinter
        ? { label: T('receipt.print'), icon: 'printer', onClick: function () { doPrint(sale); } }
        : { label: T('receipt.connect'), icon: 'printer', onClick: function () { C.go('/impressora'); } },
      secondary: [{ label: T('receipt.pdf'), icon: 'share', variant: 'outline', onClick: function () { openShare(sale); } }]
    });
    return function () {};
  }, { tab: null, title: T('titles.recibo'), back: true, backTo: '/vendas', hideTabbar: true, rerender: false });
})();
