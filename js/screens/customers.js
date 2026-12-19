/* MANAGE-2 (customers): list, search, new customer sheet, profile with WhatsApp. */
(function () {
  'use strict';
  var C = window.C;
  var S = window.LojumeStore;
  var t = window.t;
  var esc = C.esc;

  var query = '';        /* search text survives re-renders */
  var detOpen = false;   /* profile "Detalhes" disclosure */
  var histAll = false;

  function sizesShort(c) { return c.sizes && c.sizes !== '—' ? String(c.sizes).replace(/\s*\/\s*/g, '/') : ''; }
  function custSub(c) {
    var last = c.lastPurchase && c.lastPurchase !== '—' ? c.lastPurchase : t('m2.cust.noPurchase');
    var sz = sizesShort(c);
    return last + (sz ? ' · ' + sz : '');
  }

  /* ---------- new customer (one sheet) ---------- */
  function openNew() {
    var phone = '', name = '';
    var fPhone, fName, btn;
    C.sheet({
      title: t('m2.cust.newTitle'),
      body: function (b) {
        var form = document.createElement('div');
        form.className = 'm2-form';
        fPhone = C.field({ label: t('m2.cust.phone'), id: 'm2-new-phone', type: 'tel', inputmode: 'tel', autocomplete: 'off', placeholder: '(11) 95555-0101', icon: 'whatsapp',
          onInput: function (v) { var m = S.formatPhoneMask(v); phone = m; fPhone.input.value = m; fPhone.setError(''); } });
        fName = C.field({ label: t('m2.cust.name'), id: 'm2-new-name', placeholder: t('m2.cust.namePlaceholder'), autocomplete: 'off', onInput: function (v) { name = v; fName.setError(''); } });
        fPhone.input.setAttribute('data-c-autofocus', '');
        form.appendChild(fPhone); form.appendChild(fName);
        b.appendChild(form);
      },
      footer: function (f, api) {
        btn = C.button({ label: t('m2.cust.save'), onClick: function () {
          var digits = S.extractDigits(phone);
          if (digits.length < 10) { fPhone.setError(t('m2.cust.invalidPhone')); fPhone.input.focus(); return; }
          var ex = S.findCustomerByPhone(digits);
          if (ex) { api.close(); C.toast(t('m2.cust.exists', { name: ex.name })); C.go('/clientes/' + ex.id); return; }
          if (!name.trim()) { fName.setError(t('m2.cust.nameRequired')); fName.input.focus(); return; }
          var c = S.createCustomer(name.trim(), digits);
          C.vibrate(10);
          api.close();
          C.toast(t('m2.cust.saved'));
          C.go('/clientes/' + c.id);
        } });
        f.appendChild(btn);
      }
    });
  }

  /* ---------- list ---------- */
  C.route('/clientes', function (el) {
    var pad = document.createElement('div');
    pad.className = 'c-pad';
    var bar = document.createElement('div');
    bar.className = 'm2-bar';
    var listBox = document.createElement('div');
    function paintList() {
      listBox.innerHTML = '';
      var res = S.searchCustomers(query);
      if (!res.length) {
        listBox.appendChild(C.empty({ icon: 'users', text: t('m2.cust.empty'), action: { label: t('m2.cust.emptyAdd'), onClick: openNew } }));
        return;
      }
      listBox.appendChild(C.list(res.map(function (c) {
        return C.row({ avatar: c.name, title: c.name, sub: custSub(c), href: '/clientes/' + c.id });
      })));
    }
    var sf = C.searchField({ id: 'm2-cust-search', value: query, placeholder: t('m2.cust.search'), onInput: function (v) { query = v; paintList(); } });
    var add = C.el('<button type="button" class="m2-add" aria-label="' + esc(t('m2.cust.add')) + '">' + C.icon('plus', 24) + '</button>');
    add.addEventListener('click', openNew);
    bar.appendChild(sf); bar.appendChild(add);
    pad.appendChild(bar);
    var gap = document.createElement('div'); gap.style.height = '8px'; pad.appendChild(gap);
    pad.appendChild(listBox);
    el.appendChild(pad);
    paintList();
  }, { tab: 'clientes', title: t('m2.cust.title') });

  /* ---------- WhatsApp sheet ---------- */
  function openWhatsApp(prof) {
    var c = prof.customer, first = prof.firstName;
    var tpl = {
      news: prof.preferredSize ? t('m2.wa.newsSize', { name: first, size: prof.preferredSize }) : t('m2.wa.newsNoSize', { name: first }),
      thanks: t('m2.wa.thanks', { name: first })
    };
    var cur = 'news', field, chips, sendBtn, busy = false;
    function paintChips() {
      chips.innerHTML = '';
      [['news', 'm2.wa.tplNews'], ['thanks', 'm2.wa.tplThanks']].forEach(function (o) {
        chips.appendChild(C.chip({ label: t(o[1]), selected: cur === o[0], onClick: function () { cur = o[0]; field.input.value = tpl[cur]; paintChips(); } }));
      });
    }
    C.sheet({
      title: t('m2.wa.title'),
      body: function (b) {
        b.appendChild(C.el('<div class="m2-wa-who">' + C.avatar(c.name, 44) + '<div><b>' + esc(c.name) + '</b><small>' + esc(c.phone) + '</small></div></div>'));
        chips = document.createElement('div'); chips.className = 'c-chips';
        b.appendChild(chips);
        var gap = document.createElement('div'); gap.style.height = '12px'; b.appendChild(gap);
        field = C.field({ id: 'm2-wa-text', multiline: true, value: tpl.news });
        field.input.rows = 4;
        field.input.setAttribute('aria-label', t('m2.wa.message'));
        b.appendChild(field);
        paintChips();
      },
      footer: function (f, api) {
        sendBtn = C.button({ label: t('m2.wa.send'), icon: 'whatsapp', onClick: function () {
          if (busy || !field.input.value.trim()) return;
          busy = true; sendBtn.disabled = true;
          sendBtn.querySelector('span').textContent = t('m2.wa.sending');
          setTimeout(function () {
            C.vibrate(10);
            api.close();
            C.toast(t('m2.wa.sent', { name: first }));
          }, 900);
        } });
        f.appendChild(sendBtn);
      }
    });
  }

  /* ---------- edit sheet ---------- */
  function openEdit(c) {
    var v = { name: c.name, phone: c.phone, sizes: c.sizes === '—' ? '' : c.sizes, instagram: c.instagram === '—' ? '' : c.instagram, birthday: c.birthday === '—' ? '' : c.birthday };
    var fPhone;
    C.sheet({
      title: t('m2.prof.editTitle'),
      body: function (b) {
        var form = document.createElement('div');
        form.className = 'm2-form';
        form.appendChild(C.field({ label: t('m2.cust.name'), id: 'm2-e-name', value: v.name, onInput: function (x) { v.name = x; } }));
        fPhone = C.field({ label: t('m2.cust.phone'), id: 'm2-e-phone', type: 'tel', inputmode: 'tel', value: v.phone, onInput: function (x) { v.phone = S.formatPhoneMask(x); fPhone.input.value = v.phone; } });
        form.appendChild(fPhone);
        form.appendChild(C.field({ label: t('m2.prof.sizes'), id: 'm2-e-sizes', value: v.sizes, onInput: function (x) { v.sizes = x; } }));
        form.appendChild(C.field({ label: t('m2.prof.birthday'), id: 'm2-e-bday', value: v.birthday, onInput: function (x) { v.birthday = x; } }));
        form.appendChild(C.field({ label: t('m2.prof.instagram'), id: 'm2-e-ig', value: v.instagram, onInput: function (x) { v.instagram = x; } }));
        b.appendChild(form);
      },
      footer: function (f, api) {
        f.appendChild(C.button({ label: t('m2.cust.save'), onClick: function () {
          if (!v.name.trim()) { return; }
          if (S.extractDigits(v.phone).length < 10) { fPhone.setError(t('m2.cust.invalidPhone')); return; }
          S.saveCustomerDetails({ id: c.id, name: v.name, phone: v.phone, sizes: v.sizes, instagram: v.instagram, birthday: v.birthday });
          api.close();
          C.toast(t('m2.prof.saved'));
        } }));
      }
    });
  }

  /* ---------- profile ---------- */
  function histRow(h) {
    var items = String(h.itemsSummary || '').split(' + ');
    var first = items[0].split(' · ');
    var hasArt = first.length >= 2;
    var title = first[0] + (items.length > 1 ? ' +' + (items.length - 1) : '');
    return C.row({
      thumb: hasArt ? C.thumb(first[0], first[1], 40) : null,
      icon: hasArt ? null : 'receipt',
      title: title,
      sub: String(h.dateStr || '').slice(0, 5) + ' · ' + h.number,
      value: C.money(h.totalCents),
      href: h.isLiveSale && h.saleId ? '/vendas/' + h.saleId : null,
      chevron: !!(h.isLiveSale && h.saleId)
    });
  }

  C.route('/clientes/:id', function (el, params) {
    var prof = S.getCustomerProfile(params.id);
    if (!prof) { el.appendChild(C.empty({ icon: 'users', text: t('m2.cust.notFound'), action: { label: t('m2.cust.title'), href: '/clientes' } })); return; }
    var c = prof.customer;
    C.setTitle(prof.firstName);
    C.page(el, {
      body: function (b) {
        b.appendChild(C.el('<div class="m2-who">' + C.avatar(c.name, 64) + '<div class="m2-who__name">' + esc(c.name) + '</div><div class="m2-who__phone">' + esc(c.phone) + '</div></div>'));

        b.appendChild(C.el('<div class="m2-stats">' +
          '<div class="m2-stat"><span class="m2-stat__v">' + esc(C.money(prof.totalSpentCents)) + '</span><span class="m2-stat__l">' + esc(t('m2.prof.spent')) + '</span></div>' +
          '<div class="m2-stat"><span class="m2-stat__v">' + prof.purchaseCount + '</span><span class="m2-stat__l">' + esc(t('m2.prof.purchases')) + '</span></div>' +
          '<div class="m2-stat"><span class="m2-stat__v">' + esc(prof.lastPurchaseLabel) + '</span><span class="m2-stat__l">' + esc(t('m2.prof.last')) + '</span></div></div>'));

        /* details: collapsed */
        var det = document.createElement('div');
        det.className = 'm2-details';
        det.hidden = !detOpen;
        [['m2.prof.sizes', c.sizes], ['m2.prof.birthday', c.birthday], ['m2.prof.instagram', c.instagram]].forEach(function (kv) {
          det.appendChild(C.el('<div class="m2-kv"><span>' + esc(t(kv[0])) + '</span><span>' + esc(kv[1] || '—') + '</span></div>'));
        });
        var ed = C.button({ label: t('m2.prof.edit'), variant: 'ghost', icon: 'edit', small: true, block: false, onClick: function () { openEdit(c); } });
        var edw = document.createElement('div'); edw.style.cssText = 'display:flex;justify-content:flex-end;padding-top:4px'; edw.appendChild(ed);
        det.appendChild(edw);
        var tg = C.el('<button type="button" class="c-row is-link m2-toggle' + (detOpen ? ' is-open' : '') + '"><span class="c-row__icon">' + C.icon('user', 22) + '</span>' +
          '<span class="c-row__main"><span class="c-row__title">' + esc(t('m2.prof.details')) + '</span><span class="c-row__sub">' + esc([sizesShort(c), c.birthday && c.birthday !== '—' ? c.birthday : ''].filter(Boolean).join(' · ')) + '</span></span>' +
          '<span class="c-row__chev">' + C.icon('chevronRight', 18) + '</span></button>');
        tg.setAttribute('aria-expanded', detOpen ? 'true' : 'false');
        tg.addEventListener('click', function () {
          detOpen = !detOpen; det.hidden = !detOpen;
          tg.classList.toggle('is-open', detOpen);
          tg.setAttribute('aria-expanded', detOpen ? 'true' : 'false');
        });
        b.appendChild(tg); b.appendChild(det);

        /* history */
        b.appendChild(C.section(t('m2.prof.history')));
        if (!prof.history.length) b.appendChild(C.el('<p class="c-muted">' + esc(t('m2.prof.historyEmpty')) + '</p>'));
        else {
          var shown = histAll ? prof.history : prof.history.slice(0, 4);
          b.appendChild(C.list(shown.map(histRow)));
          if (prof.history.length > 4) {
            b.appendChild(C.button({ label: histAll ? t('m2.prof.fewer') : t('m2.prof.all', { n: prof.history.length }), variant: 'ghost', small: true, onClick: function () { histAll = !histAll; C.refresh(); } }));
          }
        }
      },
      cta: { label: t('m2.prof.whatsapp'), icon: 'whatsapp', onClick: function () { openWhatsApp(prof); } },
      secondary: [{ label: t('m2.prof.newSale', { name: prof.firstName }), variant: 'outline', icon: 'scan', onClick: function () {
        S.setCartCustomer(c);
        C.go('/vender');
      } }]
    });
  }, { tab: 'clientes', title: t('m2.cust.title'), back: true, backTo: '/clientes' });
})();
