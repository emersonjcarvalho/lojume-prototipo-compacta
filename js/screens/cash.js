/* MANAGE-2 (cash): Caixa, Abrir, Movimento, Fechar, Comprovante, Turnos. */
(function () {
  'use strict';
  var C = window.C;
  var S = window.LojumeStore;
  var t = window.t;
  var esc = C.esc;

  var movOpen = false;      /* "Movimentos (N)" disclosure survives re-renders */
  var shiftFilter = 'all';  /* Turnos filter */

  function shortMoney(cents) {
    var v = Math.round(cents);
    var neg = v < 0; v = Math.abs(v);
    var r = Math.floor(v / 100), c = v % 100;
    var s = String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (c ? ',' + (c < 10 ? '0' + c : c) : '');
    return (neg ? '−' : '') + s;
  }
  function moneyNoSymbol(cents) { return C.money(cents).replace(/^-?R\$\s*/, ''); }
  function emptyPage(el, icon, text, action) {
    el.appendChild(C.empty({ icon: icon, text: text, action: action }));
  }
  function diffTone(d) { return d === 0 ? 'ok' : (d < 0 ? 'err' : 'warn'); }
  function diffLabel(d, ns) {
    if (d === 0) return t('m2.' + ns + '.ok');
    return d < 0 ? t('m2.' + ns + '.short', { amount: C.money(Math.abs(d)) }) : t('m2.' + ns + '.over', { amount: C.money(d) });
  }

  /* ================= Caixa ================= */
  C.route('/caixa', function (el) {
    var st = S.getState();
    var cs = st.cashSession;
    var owner = C.isOwner();
    var last = (st.shiftHistory || [])[0];

    if (!cs || !cs.isOpen) {
      var rows = [];
      if (last) rows.push(C.row({ icon: 'receipt', title: t('m2.cash.lastClose'), sub: last.dateStr.slice(0, 5) + ' · ' + diffLabel(last.diffCents, 'close'), href: '/caixa/comprovante/' + encodeURIComponent(last.id) }));
      if (owner) rows.push(C.row({ icon: 'clock', title: t('m2.cash.shifts'), href: '/caixa/turnos' }));
      C.page(el, {
        body: function (b) {
          b.appendChild(C.empty({ icon: 'cash', text: t('m2.cash.closedText') }));
          if (rows.length) b.appendChild(C.list(rows));
        },
        cta: { label: t('m2.cash.open'), onClick: function () { C.go('/caixa/abrir'); } }
      });
      return;
    }

    var m = S.getShiftMetrics();
    var parts = [shortMoney(m.openingCents)];
    if (m.cashSalesCents) parts.push((m.cashSalesCents < 0 ? '− ' : '+ ') + shortMoney(Math.abs(m.cashSalesCents)));
    if (m.withdrawalsCents) parts.push('− ' + shortMoney(m.withdrawalsCents));
    if (m.additionsCents) parts.push('+ ' + shortMoney(m.additionsCents));
    var outside = [t('m2.cash.pix') + ' <b>' + esc(C.money(m.pixSalesCents)) + '</b>', t('m2.cash.card') + ' <b>' + esc(C.money(m.cardSalesCents)) + '</b>'];
    if (m.otherSalesCents) outside.push(t('m2.cash.other') + ' <b>' + esc(C.money(m.otherSalesCents)) + '</b>');
    var movs = cs.movements || [];

    C.page(el, {
      body: function (b) {
        var hero = document.createElement('div');
        hero.className = 'm2-hero';
        hero.innerHTML = '<span class="m2-hero__label">' + esc(t('m2.cash.drawer')) + '</span>' +
          '<span class="m2-hero__value">' + esc(C.money(m.expectedCashCents)) + '</span>' +
          '<span class="m2-hero__formula">' + esc(parts.join(' ')) + '</span>' +
          '<span class="m2-hero__by">' + esc(t('m2.cash.openedBy', { by: cs.openedBy, time: cs.openedAt })) + '</span>';
        b.appendChild(hero);

        var out = document.createElement('div');
        out.className = 'm2-out';
        out.innerHTML = C.icon('pix', 16) + '<span>' + outside.join(' · ') + ' · ' + esc(t('m2.cash.outside')) + '</span>';
        b.appendChild(out);

        /* movements: collapsed (disclosure level 1) */
        var list = C.list(movs.map(function (mv) {
          var w = mv.type === 'withdrawal';
          return C.row({
            icon: w ? 'minus' : 'plus', title: mv.reason,
            sub: mv.timeStr + ' · ' + mv.by + (mv.note ? ' · ' + mv.note : ''),
            value: (w ? '− ' : '+ ') + C.money(mv.amountCents), chevron: false
          });
        }));
        list.hidden = !movOpen;
        var tg = C.el('<button type="button" class="c-row is-link m2-toggle' + (movOpen ? ' is-open' : '') + '"><span class="c-row__icon">' + C.icon('receipt', 22) + '</span>' +
          '<span class="c-row__main"><span class="c-row__title">' + esc(t('m2.cash.movements', { n: movs.length })) + '</span></span>' +
          '<span class="c-row__chev">' + C.icon('chevronRight', 18) + '</span></button>');
        tg.setAttribute('aria-expanded', movOpen ? 'true' : 'false');
        tg.addEventListener('click', function () {
          movOpen = !movOpen;
          list.hidden = !movOpen;
          tg.classList.toggle('is-open', movOpen);
          tg.setAttribute('aria-expanded', movOpen ? 'true' : 'false');
        });
        b.appendChild(tg);
        if (!movs.length) { list.hidden = true; tg.disabled = true; }
        b.appendChild(list);
        if (owner) b.appendChild(C.row({ icon: 'clock', title: t('m2.cash.shifts'), href: '/caixa/turnos' }));
      },
      cta: { label: t('m2.cash.close'), onClick: function () { C.go('/caixa/fechar'); } },
      secondary: [
        { label: t('m2.cash.withdraw'), variant: 'outline', icon: 'minus', href: '/caixa/movimento?tipo=retirada' },
        { label: t('m2.cash.add'), variant: 'outline', icon: 'plus', href: '/caixa/movimento?tipo=colocar' }
      ]
    });
  }, { tab: null, title: t('m2.cash.title'), back: true });

  /* ================= Abrir ================= */
  C.route('/caixa/abrir', function (el) {
    var st = S.getState();
    if (st.cashSession && st.cashSession.isOpen) { setTimeout(function () { C.go('/caixa', true); }, 0); return; }
    var yesterday = st.yesterdayClosingCents || 0;
    var pad;
    var page = C.page(el, {
      body: function (b) {
        var wrap = document.createElement('div');
        wrap.className = 'm2-pad';
        wrap.appendChild(C.el('<div class="m2-pad__label">' + esc(t('m2.open.label')) + '</div>'));
        pad = C.keypad({ value: 0, onChange: update });
        wrap.appendChild(pad);
        if (yesterday > 0) {
          var chips = document.createElement('div');
          chips.className = 'm2-center';
          chips.appendChild(C.chip({ label: t('m2.open.sameAsYesterday', { amount: C.money(yesterday) }), icon: 'undo', onClick: function () { pad.setValue(yesterday); update(yesterday); } }));
          wrap.appendChild(chips);
        }
        b.appendChild(wrap);
      },
      cta: { label: t('m2.open.cta', { amount: C.money(0) }), onClick: function () {
        var v = pad.getValue();
        S.openCashSession(v);
        C.vibrate(10);
        C.toast(t('m2.open.toast', { amount: C.money(v) }));
        C.go('/caixa', true);
      } }
    });
    function update(v) { page.setCta({ label: t('m2.open.cta', { amount: C.money(v) }) }); }
  }, { tab: null, title: t('m2.open.title'), back: true, backTo: '/caixa', rerender: false });

  /* ================= Movimento ================= */
  var REASONS = ['deposito', 'troco', 'despesa', 'pagamento', 'outro'];
  C.route('/caixa/movimento', function (el, params, query) {
    var st = S.getState();
    if (!st.cashSession || !st.cashSession.isOpen) { setTimeout(function () { C.go('/caixa', true); }, 0); return; }
    var type = query && query.tipo === 'colocar' ? 'addition' : 'withdrawal';
    var cents = 0, reason = type === 'withdrawal' ? 'deposito' : 'troco', note = '', noteOpen = false;
    var page, pad, chipsBox, noteBox, warn, seg;

    function limit() { return S.getShiftMetrics().expectedCashCents; }
    function tooMuch() { return type === 'withdrawal' && cents > limit(); }
    function updateCta() {
      var key = type === 'withdrawal' ? 'm2.mov.ctaWithdraw' : 'm2.mov.ctaAdd';
      page.setCta({ label: t(key, { amount: C.money(cents) }), disabled: cents <= 0 || tooMuch() });
      C.setTitle(type === 'withdrawal' ? t('m2.mov.titleWithdraw') : t('m2.mov.titleAdd'));
      warn.textContent = tooMuch() ? t('m2.mov.tooMuch', { amount: C.money(limit()) }) : '';
    }
    function paintChips() {
      chipsBox.innerHTML = '';
      REASONS.forEach(function (k) {
        chipsBox.appendChild(C.chip({ label: t('m2.mov.reasons.' + k), selected: reason === k, onClick: function () { reason = k; paintChips(); } }));
      });
    }
    function paintNote() {
      noteBox.innerHTML = '';
      if (!noteOpen) {
        noteBox.appendChild(C.button({ label: t('m2.mov.addNote'), variant: 'ghost', icon: 'plus', small: true, block: false, onClick: function () { noteOpen = true; paintNote(); } }));
      } else {
        var f = C.field({ value: note, placeholder: t('m2.mov.notePlaceholder'), id: 'm2-mov-note', onInput: function (v) { note = v; } });
        noteBox.appendChild(f);
        setTimeout(function () { f.input.focus(); }, 0);
      }
    }
    page = C.page(el, {
      body: function (b) {
        var wrap = document.createElement('div');
        wrap.className = 'm2-pad';
        seg = C.segmented({ options: [{ value: 'withdrawal', label: t('m2.mov.tipoWithdraw'), icon: 'minus' }, { value: 'addition', label: t('m2.mov.tipoAdd'), icon: 'plus' }], value: type, onChange: function (v) { type = v; updateCta(); } });
        wrap.appendChild(seg);
        pad = C.keypad({ value: 0, onChange: function (v) { cents = v; updateCta(); } });
        wrap.appendChild(pad);
        warn = C.el('<div class="m2-missing" role="alert"></div>');
        wrap.appendChild(warn);
        chipsBox = document.createElement('div');
        chipsBox.className = 'm2-center';
        wrap.appendChild(chipsBox);
        noteBox = document.createElement('div');
        noteBox.className = 'm2-center';
        wrap.appendChild(noteBox);
        b.appendChild(wrap);
        paintChips(); paintNote();
      },
      cta: { label: '', disabled: true, onClick: save }
    });
    updateCta();

    function save() {
      if (cents <= 0 || tooMuch()) return;
      var amt = cents, ty = type;
      var rs = t('m2.mov.reasons.' + reason);
      var mv = S.addCashMovement({ type: ty, amountCents: amt, reason: rs, note: note });
      if (!mv) return;
      C.vibrate(10);
      var msg = ty === 'withdrawal' ? t('m2.mov.toastWithdraw', { amount: C.money(amt) }) : t('m2.mov.toastAdd', { amount: C.money(amt) });
      C.toast(msg, { undo: function () {
        S.undoCashMovement(mv.id);
        C.toast(t('m2.mov.undoneToast'));
      } });
      C.go('/caixa', true);
    }
  }, { tab: null, title: t('m2.mov.titleWithdraw'), back: true, backTo: '/caixa', rerender: false });

  /* ================= Fechar ================= */
  var BILLS = [20000, 10000, 5000, 2000, 1000, 500, 200];
  var COINS = [100, 50, 25, 10, 5];
  var WHY = ['change', 'unlogged', 'miscount', 'other'];

  C.route('/caixa/fechar', function (el) {
    var st = S.getState();
    if (!st.cashSession || !st.cashSession.isOpen) { setTimeout(function () { C.go('/caixa', true); }, 0); return; }
    var expected = S.getShiftMetrics().expectedCashCents;
    var counted = 0, touched = false, tomorrow = 10000, whyKey = '', whyText = '', tried = false;
    var bills = {};
    var pad, resultBox, whyBox, whyChips, splitBox, missBox;

    function diff() { return counted - expected; }
    function needsWhy() { return touched && Math.abs(diff()) > 500; }
    function missingWhy() { return needsWhy() && !(whyKey && (whyKey !== 'other' || whyText.trim()) || (!whyKey && whyText.trim())); }

    function paint() {
      /* result chip */
      resultBox.innerHTML = '';
      if (touched) {
        var d = diff();
        resultBox.appendChild(C.chip({ label: diffLabel(d, 'close'), tone: diffTone(d), icon: d === 0 ? 'check' : 'alert' }));
      }
      /* reason */
      whyBox.hidden = !needsWhy();
      whyBox.classList.toggle('is-missing', tried && missingWhy());
      whyChips.innerHTML = '';
      WHY.forEach(function (k) {
        whyChips.appendChild(C.chip({ label: t('m2.close.reasons.' + k), selected: whyKey === k, onClick: function () { whyKey = whyKey === k ? '' : k; paint(); } }));
      });
      /* split */
      splitBox.hidden = !touched;
      splitBox.innerHTML = '';
      if (touched) {
        var tm = Math.min(tomorrow, counted);
        splitBox.appendChild(C.row({ icon: 'store', title: t('m2.close.tomorrow'), sub: t('m2.close.safe') + ' ' + C.money(counted - tm), value: C.money(tm), onClick: openTomorrow }));
      }
      /* missing */
      var msg = '';
      if (tried) msg = !touched ? t('m2.close.missingCount') : (missingWhy() ? t('m2.close.missingWhy') : '');
      missBox.innerHTML = msg ? C.icon('alert', 16) + '<span>' + esc(msg) + '</span>' : '';
    }

    function openTomorrow() {
      var v = Math.min(tomorrow, counted), kp, btn;
      C.sheet({
        title: t('m2.close.tomorrowTitle'),
        body: function (b) {
          kp = C.keypad({ value: v, max: counted, onChange: function (x) { v = x; relabel(); } });
          b.appendChild(kp);
        },
        footer: function (f, api) {
          btn = C.button({ label: '', onClick: function () { tomorrow = v; api.close(); paint(); } });
          f.appendChild(btn);
          relabel();
        }
      });
      function relabel() { btn.querySelector('span').textContent = t('m2.close.useAmount', { amount: C.money(v) }); }
    }

    function openBills() {
      var totalEl, rowsRef = {}, btn;
      function total() { var s = 0; Object.keys(bills).forEach(function (k) { s += (bills[k] || 0) * Number(k); }); return s; }
      function relabel() { btn.querySelector('span').textContent = t('m2.close.useAmount', { amount: C.money(total()) }); }
      function row(den) {
        var r = document.createElement('div');
        r.className = 'm2-bill';
        r.innerHTML = '<span class="m2-bill__lbl">' + esc(C.money(den)) + '</span><span class="m2-bill__sub"></span>' +
          '<span class="m2-step"><button type="button" class="m2-step__btn" data-d="-1" aria-label="−">' + C.icon('minus', 18) + '</button><span class="m2-step__n"></span><button type="button" class="m2-step__btn" data-d="1" aria-label="+">' + C.icon('plus', 18) + '</button></span>';
        function upd() {
          var n = bills[den] || 0;
          r.querySelector('.m2-step__n').textContent = n;
          r.querySelector('.m2-bill__sub').textContent = n ? C.money(n * den) : '';
          if (btn) relabel();
        }
        r.addEventListener('click', function (e) {
          var b = e.target.closest('[data-d]');
          if (!b) return;
          C.vibrate(5);
          bills[den] = Math.max(0, (bills[den] || 0) + Number(b.getAttribute('data-d')));
          upd();
        });
        rowsRef[den] = upd;
        upd();
        return r;
      }
      C.sheet({
        title: t('m2.close.billsTitle'),
        body: function (b) {
          b.appendChild(C.section(t('m2.close.bills')));
          BILLS.forEach(function (d) { b.appendChild(row(d)); });
          b.appendChild(C.section(t('m2.close.coins')));
          COINS.forEach(function (d) { b.appendChild(row(d)); });
        },
        footer: function (f, api) {
          btn = C.button({ label: '', onClick: function () {
            counted = total(); touched = true;
            pad.setValue(counted);
            api.close(); paint();
          } });
          f.appendChild(btn);
          relabel();
        }
      });
    }

    var page = C.page(el, {
      body: function (b) {
        var wrap = document.createElement('div');
        wrap.className = 'm2-pad';
        wrap.appendChild(C.el('<div class="m2-small">' + esc(t('m2.close.expected', { amount: C.money(expected) })) + '</div>'));
        wrap.appendChild(C.el('<div class="m2-pad__label">' + esc(t('m2.close.counted')) + '</div>'));
        pad = C.keypad({ value: 0, onChange: function (v) { counted = v; touched = true; paint(); } });
        wrap.appendChild(pad);
        var bb = document.createElement('div');
        bb.className = 'm2-center';
        bb.appendChild(C.chip({ label: t('m2.close.countBills'), icon: 'cash', onClick: openBills }));
        wrap.appendChild(bb);
        resultBox = document.createElement('div'); resultBox.className = 'm2-result'; wrap.appendChild(resultBox);
        whyBox = document.createElement('div'); whyBox.className = 'm2-why'; whyBox.hidden = true;
        whyBox.appendChild(C.el('<div class="m2-pad__label">' + esc(t('m2.close.whyTitle')) + '</div>'));
        whyChips = document.createElement('div'); whyChips.className = 'm2-center'; whyBox.appendChild(whyChips);
        whyBox.appendChild(C.field({ id: 'm2-why-text', onInput: function (v) { whyText = v; if (tried) paint(); } }));
        wrap.appendChild(whyBox);
        splitBox = document.createElement('div'); splitBox.hidden = true; wrap.appendChild(splitBox);
        missBox = C.el('<div class="m2-missing" role="alert"></div>'); wrap.appendChild(missBox);
        b.appendChild(wrap);
        paint();
      },
      cta: { label: t('m2.close.cta'), onClick: submit }
    });

    function submit() {
      tried = true;
      if (!touched || missingWhy()) {
        paint();
        var tgt = !touched ? missBox : whyBox;
        if (tgt.scrollIntoView) tgt.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      var why = [];
      if (whyKey) why.push(t('m2.close.reasons.' + whyKey));
      if (whyText.trim()) why.push(whyText.trim());
      var tm = Math.min(tomorrow, counted);
      C.confirm({ title: t('m2.close.confirmTitle'), body: t('m2.close.confirmBody'), confirmLabel: t('m2.close.cta'), danger: false }).then(function (ok) {
        if (!ok) return;
        var res = S.closeCashSession({ countedCents: counted, justification: why.join(' · '), toSafeCents: counted - tm });
        if (!res) { C.toast(t('m2.close.failed'), { tone: 'err' }); return; }
        C.vibrate(10);
        C.go('/caixa/comprovante/' + encodeURIComponent(res.record.id), true);
      });
    }
    void page;
  }, { tab: null, title: t('m2.close.title'), back: true, backTo: '/caixa', rerender: false });

  /* ================= Comprovante ================= */
  C.route('/caixa/comprovante/:id', function (el, params) {
    var sh = S.getShiftById(params.id);
    if (!sh) { emptyPage(el, 'receipt', t('m2.rcpt.notFound'), { label: t('m2.rcpt.back'), href: '/caixa' }); return; }
    var info = S.getStoreInfo();
    var w = S.getState().receiptWidthMm === 58 ? 58 : 80;
    var d = sh.diffCents;
    var diffTxt = d === 0 ? t('m2.rcpt.diffOk') : (d < 0 ? t('m2.rcpt.diffShort', { amount: C.money(-d) }) : t('m2.rcpt.diffOver', { amount: C.money(d) }));
    function r(l, v, b) { return '<div class="m2-paper__r' + (b ? ' m2-paper__b' : '') + '"><span>' + esc(l) + '</span><span>' + esc(v) + '</span></div>'; }
    var out = [];
    if (sh.pixCents) out.push(r(t('m2.cash.pix'), C.money(sh.pixCents)));
    if (sh.cardCents) out.push(r(t('m2.cash.card'), C.money(sh.cardCents)));
    if (sh.otherCents) out.push(r(t('m2.cash.other'), C.money(sh.otherCents)));
    var paper = '<article class="m2-paper m2-paper--' + w + '" aria-label="' + esc(t('m2.rcpt.title')) + '">' +
      '<div class="m2-paper__c">' + esc(info.name) + '</div>' +
      '<div class="m2-paper__c" style="font-weight:400">' + esc(info.phone) + '</div><hr>' +
      '<div class="m2-paper__c">' + esc(t('m2.rcpt.header')) + '</div>' +
      '<div class="m2-paper__c">' + esc(t('m2.rcpt.nonFiscal')) + '</div><hr>' +
      '<div>' + esc(t('m2.rcpt.shift', { open: sh.openedAt, close: sh.closedAt, date: sh.dateStr })) + '</div>' +
      '<div>' + esc(t('m2.rcpt.openedBy', { by: sh.openedBy })) + '</div>' +
      '<div>' + esc(t('m2.rcpt.closedBy', { by: sh.closedBy })) + '</div><hr>' +
      r(t('m2.rcpt.opening'), C.money(sh.openingCents)) +
      r(t('m2.rcpt.cashSales'), C.money(sh.cashSalesCents)) +
      (sh.withdrawalsCents ? r(t('m2.rcpt.withdrawals'), C.money(sh.withdrawalsCents)) : '') +
      (sh.additionsCents ? r(t('m2.rcpt.additions'), C.money(sh.additionsCents)) : '') +
      r(t('m2.rcpt.expected'), C.money(sh.expectedCents), true) +
      r(t('m2.rcpt.counted'), C.money(sh.countedCents), true) +
      '<div class="m2-paper__b">' + esc(diffTxt) + '</div>' +
      (sh.justification ? '<div>' + esc(t('m2.rcpt.why', { text: sh.justification })) + '</div>' : '') + '<hr>' +
      '<div class="m2-paper__b">' + esc(t('m2.rcpt.destination')) + '</div>' +
      r(t('m2.rcpt.safe'), C.money(sh.toSafeCents)) +
      r(t('m2.rcpt.tomorrow'), C.money(sh.leftForTomorrowCents)) + '<hr>' +
      '<div class="m2-paper__b">' + esc(t('m2.rcpt.outside')) + '</div>' + out.join('') +
      '<div>' + esc(t('m2.rcpt.sales', { n: sh.salesCount })) + '</div><hr>' +
      '<div class="m2-paper__c">' + esc(t('m2.rcpt.nonFiscal')) + '</div></article>';

    C.page(el, {
      body: function (b) {
        b.appendChild(C.el('<div class="m2-stage">' + paper + '</div>'));
      },
      cta: { label: t('m2.rcpt.share'), icon: 'share', onClick: function () { C.vibrate(10); C.toast(t('m2.rcpt.shared')); } },
      secondary: [
        { label: t('m2.rcpt.print'), variant: 'outline', icon: 'printer', onClick: function () {
          if (S.getPairedPrinter()) C.toast(t('m2.rcpt.printed'));
          else C.toast(t('m2.rcpt.noPrinter'), { action: { label: t('m2.rcpt.connect'), onClick: function () { C.go('/impressora'); } } });
        } },
        { label: t('m2.rcpt.back'), variant: 'ghost', href: '/caixa' }
      ]
    });
  }, { tab: null, title: t('m2.rcpt.title'), back: true, backTo: '/caixa', hideTabbar: true });

  /* ================= Turnos (owner) ================= */
  C.route('/caixa/turnos', function (el) {
    if (!C.isOwner()) { setTimeout(function () { C.go('/inicio', true); }, 0); return; }
    var all = S.getState().shiftHistory || [];
    var list = shiftFilter === 'diff' ? all.filter(function (s) { return s.diffCents !== 0; }) : all;
    var pad = document.createElement('div');
    pad.className = 'c-pad';
    var f = document.createElement('div');
    f.className = 'c-chips m2-filters';
    [['all', 'm2.shifts.all'], ['diff', 'm2.shifts.diff']].forEach(function (o) {
      f.appendChild(C.chip({ label: t(o[1]), selected: shiftFilter === o[0], onClick: function () { shiftFilter = o[0]; C.refresh(); } }));
    });
    pad.appendChild(f);
    if (!list.length) pad.appendChild(C.empty({ icon: 'clock', text: t('m2.shifts.empty') }));
    else pad.appendChild(C.list(list.map(function (s) {
      var d = s.diffCents;
      return C.row({
        title: s.dateStr.slice(0, 5) + ' · ' + s.closedBy,
        sub: d !== 0 && s.justification ? s.justification : '',
        value: diffLabel(d, 'shifts'), valueTone: diffTone(d),
        href: '/caixa/comprovante/' + encodeURIComponent(s.id)
      });
    })));
    el.appendChild(pad);
  }, { tab: null, title: t('m2.shifts.title'), back: true, backTo: '/caixa' });
})();
