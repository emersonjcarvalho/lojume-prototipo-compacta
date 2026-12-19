/* Lojume Compacta - STOCK screens: Estoque, Grade, Novo produto, Entrada, Repor, Etiquetas, Prévia. */
(function () {
  'use strict';

  var C = window.C;
  var Store = window.LojumeStore;
  var t = window.t;
  var esc = C.esc;

  /* ---------- helpers ---------- */
  function pieces(n) { return t(n === 1 ? 'stock.piecesOne' : 'stock.piecesMany', { n: n }); }
  function norm(s) { return Store.normalizeText(s); }
  function hex(color) { return (window.ProductArt && window.ProductArt.colorHex) ? window.ProductArt.colorHex(color) : '#B9BEC4'; }
  function cents2str(c) { return (Math.round(c || 0) / 100).toFixed(2).replace('.', ','); }
  function cap(s) { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  function statusOf(p) {
    var s = Store.getProductSummary(p);
    var tone = 'ok';
    if (s.totalPieces === 0) tone = 'err';
    else if (s.lowCount > 0 || s.zeroCount > 0) tone = 'warn';
    return { tone: tone, total: s.totalPieces, sum: s };
  }
  function tone(p, color, size) {
    var q = Store.getVariantStock(p, color, size);
    if (q <= 0) return 'zero';
    return q < (p.minStock || 2) ? 'low' : 'ok';
  }
  function bestColor(p) {
    for (var i = 0; i < p.colors.length; i++) {
      for (var j = 0; j < p.sizes.length; j++) if (Store.getVariantStock(p, p.colors[i], p.sizes[j]) > 0) return p.colors[i];
    }
    return p.colors[0];
  }
  function dot(tn, label) {
    return '<span class="c-dot c-dot--' + tn + '" role="img" aria-label="' + esc(label) + '"></span>';
  }
  function div(cls) { var d = document.createElement('div'); if (cls) d.className = cls; return d; }
  function iconBtn(icon, label, onClick, cls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'c-icon-btn stock-ib' + (cls ? ' ' + cls : '');
    b.setAttribute('aria-label', label);
    b.innerHTML = C.icon(icon, 22);
    b.addEventListener('click', onClick);
    return b;
  }
  function setStockLocal(p, color, size, qty) { Store.setVariantStock(p.slug, color, size, qty); }
  function seesCost() {
    if (C.isOwner()) return true;
    var pm = Store.getState().permissions;
    return !!(pm && pm.employeeSeesCost);
  }

  /* ---------- Estoque (list) ---------- */
  var listQ = '';
  var listFilter = 'all';
  window.addEventListener('hashchange', function () {
    if (!/^#\/(estoque|entrada|etiquetas)/.test(window.location.hash) && !/^#\/vender/.test(window.location.hash)) { listQ = ''; listFilter = 'all'; }
  });

  var SIZE_TOKEN = /^(pp|p|m|g|gg|g\d|\d{1,2}|unico|único)$/i;
  function searchSmart(q) {
    var raw = String(q || '').trim();
    if (!raw) return { items: Store.searchProducts(''), color: null, size: null, tokens: [] };
    var toks = raw.split(/\s+/);
    var textToks = toks.filter(function (x) { return !(toks.length > 1 && SIZE_TOKEN.test(x)); });
    var sizeTok = toks.length > 1 ? toks.filter(function (x) { return SIZE_TOKEN.test(x); })[0] : null;
    var items = Store.searchProducts('');
    textToks.forEach(function (tk) {
      var ids = {};
      Store.searchProducts(tk).forEach(function (p) { ids[p.slug] = true; });
      items = items.filter(function (p) { return ids[p.slug]; });
    });
    return { items: items, sizeTok: sizeTok, textToks: textToks };
  }

  C.route('/estoque', function (el) {
    var wrap = div('c-pad stock-list');
    var top = div('stock-top');
    var search = C.searchField({
      id: 'stock-q', placeholder: t('stock.search'), value: listQ, autocomplete: 'off',
      onInput: function (v) { listQ = v; paintList(); }
    });
    top.appendChild(search);
    if (C.isOwner()) top.appendChild(iconBtn('plus', t('stock.addProduct'), function () { C.go('/estoque/novo'); }, 'stock-add'));
    wrap.appendChild(top);
    var chipsBox = div('stock-chips');
    wrap.appendChild(chipsBox);
    var listBox = div();
    wrap.appendChild(listBox);
    el.appendChild(wrap);

    function paintChips() {
      chipsBox.innerHTML = '';
      var row = C.chipRow(['all', 'low', 'zero'].map(function (k) {
        return { label: t('stock.filter.' + k), selected: listFilter === k, onClick: function () { listFilter = k; paintChips(); paintList(); } };
      }));
      row.classList.add('c-chips--scroll');
      chipsBox.appendChild(row);
    }

    function paintList() {
      listBox.innerHTML = '';
      var res = searchSmart(listQ);
      var items = res.items.filter(function (p) {
        var st = statusOf(p);
        if (listFilter === 'zero') return st.tone === 'err';
        if (listFilter === 'low') return st.tone === 'warn';
        return true;
      });
      if (!items.length) {
        listBox.appendChild(C.empty({ icon: 'search', text: t('stock.noResults') }));
        return;
      }
      var rows = items.map(function (p) {
        var st = statusOf(p);
        var colorTok = null;
        if (res.textToks) {
          p.colors.forEach(function (c) { res.textToks.forEach(function (tk) { if (norm(c).indexOf(norm(tk)) !== -1 && norm(tk).length > 1) colorTok = c; }); });
        }
        var sizeTok = null;
        if (res.sizeTok) p.sizes.forEach(function (s) { if (norm(s) === norm(res.sizeTok)) sizeTok = s; });
        var thumbColor = colorTok || bestColor(p);
        var qs = colorTok ? '?cor=' + encodeURIComponent(colorTok) + (sizeTok ? '&tam=' + encodeURIComponent(sizeTok) : '') : '';
        if (colorTok && sizeTok) {
          var q = Store.getVariantStock(p, colorTok, sizeTok);
          return C.row({
            thumb: { slug: p.slug, color: thumbColor, size: 40 }, title: esc(p.name), sub: esc(colorTok + ' · ' + sizeTok), html: true,
            value: String(q), valueTone: q === 0 ? 'err' : (q < (p.minStock || 2) ? 'warn' : 'ok'),
            href: '/estoque/' + p.slug + qs
          });
        }
        return C.row({
          thumb: { slug: p.slug, color: thumbColor, size: 40 }, title: esc(p.name), sub: esc(pieces(st.total)),
          value: dot(st.tone, t('stock.status.' + st.tone)), html: true, href: '/estoque/' + p.slug + qs
        });
      });
      listBox.appendChild(C.list(rows));
    }
    paintChips();
    paintList();
  }, { tab: 'estoque', title: t('stock.title') });

  /* ---------- Novo produto ---------- */
  var COLOR_SUGGEST = ['Preto', 'Branco', 'Bege', 'Azul', 'Rosa', 'Verde'];
  var PRESET_LABEL = { pp_gg: 'presetPpGg', plus: 'presetPlus', jeans: 'presetJeans', kids: 'presetKids', unico: 'presetUnico' };

  C.route('/estoque/novo', function (el, params, query) {
    var owner = seesCost();
    var presets = Store.getSizePresets();
    var st = { name: '', price: 0, cost: 0, colors: [], preset: null, sizes: [] };
    var page, previewBox, comboEl, colorsBox, sizesBox, priceField;

    function combos() { return st.colors.length * st.sizes.length; }
    function valid() { return st.name.trim() && st.price > 0 && st.colors.length > 0 && st.sizes.length > 0; }
    function refresh() {
      previewBox.innerHTML = C.thumb(st.name || 'peça', st.colors[0], 72);
      var n = combos();
      comboEl.textContent = n === 1 ? t('stock.new.comboOne') : t('stock.new.combos', { n: n });
      comboEl.classList.toggle('is-muted', n === 0);
      var below = owner && st.cost > 0 && st.price > 0 && st.price < st.cost;
      priceField.setError(below ? t('stock.new.belowCost') : '');
      page.setCta({ disabled: !valid() });
    }
    function paintColors() {
      colorsBox.innerHTML = '';
      var row = C.chipRow([]);
      st.colors.forEach(function (c) {
        var chip = C.chip({ label: c, selected: true, icon: 'x', onClick: function () { st.colors = st.colors.filter(function (x) { return x !== c; }); paintColors(); refresh(); } });
        chip.setAttribute('aria-label', t('stock.new.removeColor', { c: c }));
        chip.insertAdjacentHTML('afterbegin', '<span class="stock-sw" style="background:' + hex(c) + '"></span>');
        row.appendChild(chip);
      });
      COLOR_SUGGEST.filter(function (c) { return st.colors.indexOf(c) === -1; }).forEach(function (c) {
        var chip = C.chip({ label: c, onClick: function () { addColor(c); } });
        chip.insertAdjacentHTML('afterbegin', '<span class="stock-sw" style="background:' + hex(c) + '"></span>');
        row.appendChild(chip);
      });
      colorsBox.appendChild(row);
    }
    function addColor(v) {
      v = cap(v);
      if (!v || st.colors.some(function (c) { return norm(c) === norm(v); })) return;
      st.colors.push(v);
      paintColors(); refresh();
    }
    function paintSizes() {
      sizesBox.innerHTML = '';
      var pr = C.chipRow(presets.map(function (p) {
        return { label: t('stock.new.' + PRESET_LABEL[p.id]), selected: st.preset === p.id, onClick: function () {
          st.preset = p.id; st.sizes = p.sizes.slice(); paintSizes(); refresh();
        } };
      }));
      sizesBox.appendChild(pr);
      if (st.preset) {
        var cur = presets.filter(function (p) { return p.id === st.preset; })[0];
        var sr = C.chipRow(cur.sizes.map(function (s) {
          return { label: s, selected: st.sizes.indexOf(s) !== -1, onClick: function () {
            st.sizes = st.sizes.indexOf(s) !== -1 ? st.sizes.filter(function (x) { return x !== s; }) : cur.sizes.filter(function (x) { return x === s || st.sizes.indexOf(x) !== -1; });
            paintSizes(); refresh();
          } };
        }));
        sr.classList.add('stock-sizes');
        sizesBox.appendChild(sr);
      }
    }
    function save() {
      function doSave() {
        var p = Store.createProduct({ name: st.name.trim(), priceCents: st.price, costCents: owner ? st.cost : 0, colors: st.colors, sizes: st.sizes });
        if (!p) return;
        C.vibrate();
        if (query && query.from === 'entrada') {
          Store.addPurchaseLine(p.slug, { isNewProduct: true, costCents: owner ? st.cost : 0 });
          C.go('/entrada', true);
        } else {
          C.toast(t('stock.new.saved'));
          C.go('/estoque/' + p.slug, true);
        }
      }
      if (owner && st.cost > 0 && st.price < st.cost) {
        C.confirm({ title: t('stock.new.belowCost'), confirmLabel: t('stock.new.saveAnyway'), cancelLabel: t('stock.new.review') }).then(function (ok) { if (ok) doSave(); });
      } else doSave();
    }

    page = C.page(el, {
      body: function (b) {
        b.classList.add('stock-new');
        // Preview
        var pv = div('stock-preview');
        previewBox = div();
        comboEl = div('stock-combos');
        pv.appendChild(previewBox);
        pv.appendChild(comboEl);
        b.insertBefore(pv, b.firstChild);
        // Block 1
        var b1 = div('stock-block');
        b1.appendChild(C.field({
          label: t('stock.new.name'), placeholder: t('stock.new.namePh'), id: 'stock-n-name', autocomplete: 'off',
          onInput: function (v) { st.name = v; refresh(); }
        }));
        var pc = div('stock-two');
        priceField = C.field({
          label: t('stock.new.price'), placeholder: '0,00', inputmode: 'decimal', id: 'stock-n-price', autocomplete: 'off',
          onInput: function (v) { st.price = C.parseMoney(v); refresh(); }
        });
        pc.appendChild(priceField);
        if (owner) {
          pc.appendChild(C.field({
            label: t('stock.new.cost'), placeholder: '0,00', inputmode: 'decimal', id: 'stock-n-cost', autocomplete: 'off',
            onInput: function (v) { st.cost = C.parseMoney(v); refresh(); }
          }));
        }
        b1.appendChild(pc);
        b.appendChild(b1);
        // Block 2
        var b2 = div('stock-block');
        b2.appendChild(C.section(t('stock.new.colors')));
        colorsBox = div();
        b2.appendChild(colorsBox);
        var addRow = div('stock-addcolor');
        var cf = C.field({ placeholder: t('stock.new.colorPh'), id: 'stock-n-color', autocomplete: 'off' });
        cf.input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); addColor(cf.input.value); cf.input.value = ''; }
        });
        addRow.appendChild(cf);
        addRow.appendChild(iconBtn('plus', t('stock.new.addColor'), function () { addColor(cf.input.value); cf.input.value = ''; cf.input.focus(); }, 'stock-ib--fill'));
        b2.appendChild(addRow);
        b.appendChild(b2);
        // Block 3
        var b3 = div('stock-block');
        b3.appendChild(C.section(t('stock.new.sizes')));
        sizesBox = div();
        b3.appendChild(sizesBox);
        b.appendChild(b3);
      },
      cta: { label: t('stock.new.save'), disabled: true, onClick: function () { if (valid()) save(); } }
    });
    paintColors(); paintSizes(); refresh();
  }, { tab: 'estoque', title: t('stock.addProduct'), back: true, backTo: '/estoque', rerender: false });

  /* ---------- Grade ---------- */
  var gradeSel = { slug: null, color: null };
  var costOpen = false;

  C.route('/estoque/:slug', function (el, params, query) {
    var p = Store.getProductBySlug(params.slug);
    if (!p) {
      el.appendChild(C.empty({ icon: 'box', text: t('stock.notFound'), action: { label: t('stock.title'), href: '/estoque' } }));
      return;
    }
    var qkey = (query && query.cor) || '';
    if (gradeSel.slug !== p.slug || gradeSel.q !== qkey || p.colors.indexOf(gradeSel.color) === -1) {
      gradeSel.slug = p.slug;
      gradeSel.q = qkey;
      gradeSel.color = (query && query.cor && p.colors.indexOf(query.cor) !== -1) ? query.cor : bestColor(p);
    }
    var owner = seesCost();
    var wrap = div('c-pad stock-grade');
    var head = div('stock-head');
    var thumbBox = div();
    var info = div('stock-head__info');
    info.innerHTML = '<div class="c-title stock-head__name">' + esc(p.name) + '</div>' +
      '<div class="stock-head__price">' + esc(C.money(p.priceCents)) + '</div>' +
      '<div class="stock-head__sub c-muted"></div>';
    head.appendChild(thumbBox);
    head.appendChild(info);
    wrap.appendChild(head);

    var wide = p.sizes.length > 5;
    function paintThumb() {
      thumbBox.innerHTML = C.thumb(p.slug, gradeSel.color, 72);
      info.querySelector('.stock-head__sub').textContent = gradeSel.color + ' · ' + pieces(statusOf(p).total);
    }
    paintThumb();

    // heat-map
    var heat = div('stock-heat');
    var grid = div('stock-heat__grid');
    grid.style.gridTemplateColumns = (wide ? '36px' : '76px') + ' repeat(' + p.sizes.length + ', minmax(' + (wide ? '40px' : '44px') + ', 1fr))';
    if (wide) grid.classList.add('is-wide');
    grid.appendChild(div('stock-heat__corner'));
    p.sizes.forEach(function (s) {
      var h = div('stock-heat__col'); h.textContent = s; grid.appendChild(h);
    });
    p.colors.forEach(function (c) {
      var lab = document.createElement('button');
      lab.type = 'button';
      lab.className = 'stock-heat__row' + (c === gradeSel.color ? ' is-sel' : '');
      lab.innerHTML = '<span class="stock-sw" style="background:' + hex(c) + '"></span>' + (wide ? '' : '<span class="stock-heat__lbl">' + esc(c) + '</span>');
      lab.setAttribute('aria-label', c);
      lab.addEventListener('click', function () { gradeSel.color = c; paintThumb(); grid.querySelectorAll('.stock-heat__row').forEach(function (r) { r.classList.toggle('is-sel', r === lab); }); });
      grid.appendChild(lab);
      p.sizes.forEach(function (s) {
        var q = Store.getVariantStock(p, c, s);
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'stock-cell stock-cell--' + tone(p, c, s) + (query && query.tam === s && query.cor === c ? ' is-hit' : '');
        cell.textContent = String(q);
        cell.setAttribute('aria-label', c + ' ' + s + ': ' + pieces(q));
        cell.addEventListener('click', function () {
          gradeSel.color = c; paintThumb();
          grid.querySelectorAll('.stock-heat__row').forEach(function (r) { r.classList.toggle('is-sel', r.getAttribute('aria-label') === c); });
          openCell(p, c, s);
        });
        grid.appendChild(cell);
      });
    });
    heat.appendChild(grid);
    wrap.appendChild(heat);

    var legend = div('stock-legend');
    legend.innerHTML = ['ok', 'low', 'zero'].map(function (k) {
      return '<span class="stock-legend__it"><i class="stock-legend__dot stock-legend__dot--' + k + '"></i>' + esc(t('stock.legend.' + k)) + '</span>';
    }).join('');
    wrap.appendChild(legend);

    if (owner) {
      var sum = Store.getProductSummary(p);
      var cm = div('stock-cm');
      var btn = C.row({ icon: 'chart', title: t('stock.costMargin'), onClick: function () {
        costOpen = !costOpen;
        panel.hidden = !costOpen;
        btn.classList.toggle('is-open', costOpen);
        btn.setAttribute('aria-expanded', costOpen ? 'true' : 'false');
      }, chevron: false });
      btn.insertAdjacentHTML('beforeend', '<span class="c-row__chev stock-cm__chev">' + C.icon('chevronDown', 18) + '</span>');
      btn.setAttribute('aria-expanded', costOpen ? 'true' : 'false');
      btn.classList.toggle('is-open', costOpen);
      var panel = div('stock-cm__panel');
      panel.hidden = !costOpen;
      panel.innerHTML =
        '<div class="stock-kv"><span>' + esc(t('stock.avgCost')) + '</span><b>' + esc(C.money(p.costCents)) + '</b></div>' +
        '<div class="stock-kv"><span>' + esc(t('stock.margin')) + '</span><b>' + sum.marginPercent + '%</b></div>' +
        '<div class="stock-kv"><span>' + esc(t('stock.stockValue')) + '</span><b>' + esc(C.money(sum.stockCostCents)) + '</b></div>';
      cm.appendChild(btn);
      cm.appendChild(panel);
      wrap.appendChild(cm);
    }

    var lab = C.row({ icon: 'tag', title: t('stock.labelsFor'), onClick: function () {
      Store.fillManualLabelsFromStock(p.slug); C.go('/etiquetas');
    } });
    wrap.appendChild(C.list([lab]));
    el.appendChild(wrap);
    if (query && query.tam && query.cor && p.colors.indexOf(query.cor) !== -1 && !C.hasSheet()) {
      // no auto-open: the highlighted cell already answers the question
    }
  }, { tab: 'estoque', title: t('stock.grade'), back: true, backTo: '/estoque' });

  function openCell(p, color, size) {
    var owner = C.isOwner();
    var countEl, sellBtn, stepper;
    function qty() { return Store.getVariantStock(p, color, size); }
    function paintCount() {
      var q = qty();
      var tn = tone(p, color, size);
      countEl.textContent = pieces(q);
      countEl.className = 'stock-sheet__count is-' + (tn === 'zero' ? 'err' : tn === 'low' ? 'warn' : 'ok');
      if (stepper) stepper.querySelector('.stock-step__n').textContent = String(q);
      if (sellBtn) {
        sellBtn.disabled = q <= 0;
        sellBtn.setAttribute('aria-disabled', q <= 0 ? 'true' : 'false');
        sellBtn.querySelector('span').textContent = q <= 0 ? t('stock.noStock') : t('stock.sell');
      }
    }
    function adjust(delta) {
      var prev = qty();
      var nv = Math.max(0, prev + delta);
      if (nv === prev) return;
      setStockLocal(p, color, size, nv);
      paintCount();
      C.toast(t('stock.adjusted'), { undo: function () { setStockLocal(p, color, size, prev); paintCount(); } });
    }
    C.sheet({
      title: color + ' · ' + size,
      body: function (b) {
        var box = div('stock-sheet');
        var art = div('stock-sheet__art');
        art.innerHTML = C.thumb(p.slug, color, 96);
        box.appendChild(art);
        countEl = div('stock-sheet__count');
        box.appendChild(countEl);
        if (owner) {
          var code = div('stock-kv');
          code.innerHTML = '<span>' + esc(t('stock.code')) + '</span><b class="stock-mono">' + esc(Store.getVariantCode(p, color, size)) + '</b>';
          box.appendChild(code);
          var adj = C.button({ label: t('stock.adjust'), variant: 'ghost', icon: 'edit', onClick: function () { stepper.hidden = !stepper.hidden; adj.setAttribute('aria-expanded', stepper.hidden ? 'false' : 'true'); } });
          adj.setAttribute('aria-expanded', 'false');
          box.appendChild(adj);
          stepper = div('stock-step');
          stepper.hidden = true;
          var minus = iconBtn('minus', t('stock.less'), function () { adjust(-1); }, 'stock-ib--fill');
          var plus = iconBtn('plus', t('stock.more'), function () { adjust(1); }, 'stock-ib--fill');
          var n = document.createElement('span'); n.className = 'stock-step__n';
          stepper.appendChild(minus); stepper.appendChild(n); stepper.appendChild(plus);
          box.appendChild(stepper);
        }
        b.appendChild(box);
      },
      footer: function (f, api) {
        sellBtn = C.button({ label: t('stock.sell'), icon: 'receipt', onClick: function () {
          if (qty() <= 0) return;
          Store.addCartItem(p.slug, color, size, 1);
          C.vibrate();
          api.close();
          C.go('/vender');
        } });
        f.appendChild(sellBtn);
        paintCount();
      }
    });
  }

  /* ---------- Entrada de mercadoria ---------- */
  C.route('/entrada', function (el) {
    var owner = seesCost();
    var done = null;
    var page;

    function lineSummary(slug) {
      var calc = Store.calculatePurchaseDraft();
      for (var i = 0; i < calc.lines.length; i++) if (calc.lines[i].product.slug === slug) return calc.lines[i];
      return null;
    }
    function ctaPatch() {
      var calc = Store.calculatePurchaseDraft();
      var pcs = pieces(calc.totalPieces);
      return {
        label: owner ? t('stock.buy.finishPieces', { pieces: pcs, total: C.money(calc.totalCostCents) }) : t('stock.buy.finishPiecesOnly', { pieces: pcs }),
        disabled: calc.totalPieces <= 0
      };
    }
    function finish() {
      var rec = Store.completeTripPurchase();
      if (!rec) return;
      C.vibrate(15);
      done = rec;
      draw();
    }

    function openAdd() {
      var d = Store.getPurchaseDraft();
      var sh;
      var q = '';
      var listBox = div();
      function paint() {
        listBox.innerHTML = '';
        var inList = {};
        Store.getPurchaseDraft().lines.forEach(function (l) { inList[l.productSlug] = true; });
        var rows = [];
        if (!q) {
          rows.push(C.row({ icon: 'plus', iconTone: 'ok', title: t('stock.buy.newPiece'), onClick: function () { C.go('/estoque/novo?from=entrada'); } }));
        }
        Store.searchProducts(q).forEach(function (p) {
          rows.push(C.row({
            thumb: { slug: p.slug, color: bestColor(p), size: 40 }, title: p.name,
            value: inList[p.slug] ? t('stock.buy.inList') : '', valueTone: 'muted', chevron: false,
            onClick: function () {
              if (!inList[p.slug]) Store.addPurchaseLine(p.slug, { costCents: p.costCents });
              sh.close();
              draw();
            }
          }));
        });
        if (q && rows.length === 0) listBox.appendChild(C.empty({ icon: 'search', text: t('stock.noResults') }));
        else listBox.appendChild(C.list(rows));
      }
      void d;
      sh = C.sheet({
        title: t('stock.buy.add'),
        body: function (b) {
          var f = C.searchField({ placeholder: t('stock.buy.searchPh'), autocomplete: 'off', onInput: function (v) { q = v; paint(); } });
          f.input.setAttribute('data-c-autofocus', '');
          f.classList.add('stock-sheet-search');
          b.appendChild(f);
          b.appendChild(listBox);
          paint();
        }
      });
    }

    function draw() {
      el.innerHTML = '';
      page = null;
      if (done) return drawDone();
      var d = Store.getPurchaseDraft();
      var calc = Store.calculatePurchaseDraft();
      page = C.page(el, {
        body: function (b) {
          var hdr = div('stock-hdr');
          hdr.appendChild(C.field({
            icon: 'store', value: d.location, placeholder: t('stock.buy.where'), id: 'stock-b-loc', autocomplete: 'off',
            onInput: function (v) { Store.setPurchaseHeader(v, null, true); }
          }));
          var df = C.field({
            icon: 'calendar', value: d.dateStr, placeholder: t('stock.buy.date'), id: 'stock-b-date', inputmode: 'numeric', autocomplete: 'off',
            onInput: function (v) { Store.setPurchaseHeader(null, v, true); }
          });
          df.classList.add('stock-hdr__date');
          hdr.appendChild(df);
          b.appendChild(hdr);

          var addB = C.button({ label: t('stock.buy.add'), variant: 'outline', icon: 'plus', onClick: openAdd });
          addB.classList.add('stock-addbtn');
          b.appendChild(addB);

          if (!calc.lines.length) {
            b.appendChild(C.empty({ icon: 'truck', text: t('stock.buy.empty') }));
            return;
          }
          calc.lines.forEach(function (ls) { b.appendChild(buildLine(ls)); });
        },
        cta: Object.assign({ icon: 'check', onClick: finish }, ctaPatch())
      });
      page.el.classList.add('stock-buy-page');
    }

    function buildLine(ls) {
      var p = ls.product;
      var l = ls.line;
      var card = div('c-card stock-line');
      var head = div('stock-line__head');
      head.innerHTML = C.thumb(p.slug, bestColor(p), 40) +
        '<div class="stock-line__title"><div class="stock-line__name">' + esc(p.name) + '</div><div class="stock-line__sub c-muted"></div></div>';
      var sub = head.querySelector('.stock-line__sub');
      head.appendChild(iconBtn('x', t('stock.buy.remove'), function () {
        var copy = JSON.parse(JSON.stringify(l));
        Store.removePurchaseLine(p.slug);
        draw();
        C.toast(t('stock.buy.removed'), { undo: function () {
          Store.getPurchaseDraft().lines.push(copy);
          Store.setPurchaseHeader(null, null, true);
          draw();
        } });
      }));
      card.appendChild(head);
      var warn = div('stock-line__warn is-err');
      warn.textContent = t('stock.buy.belowCost');
      warn.hidden = true;

      function refreshLine() {
        var s = lineSummary(p.slug);
        if (!s) return;
        sub.textContent = pieces(s.linePieces) + (owner ? ' · ' + C.money(s.lineCostCents) : '');
        warn.hidden = !(owner && s.priceBelowCost);
        if (page) page.setCta(ctaPatch());
      }

      // qty grid
      var scroller = div('stock-qty');
      var grid = div('stock-qty__grid');
      grid.style.gridTemplateColumns = '72px repeat(' + p.sizes.length + ', minmax(46px, 1fr))';
      grid.appendChild(div());
      p.sizes.forEach(function (s) { var h = div('stock-qty__col'); h.textContent = s; grid.appendChild(h); });
      p.colors.forEach(function (c) {
        var lab = div('stock-qty__row');
        lab.innerHTML = '<span class="stock-sw" style="background:' + hex(c) + '"></span><span class="stock-heat__lbl">' + esc(c) + '</span>';
        grid.appendChild(lab);
        p.sizes.forEach(function (s) {
          var inp = document.createElement('input');
          inp.type = 'text';
          inp.inputMode = 'numeric';
          inp.className = 'c-input stock-qty__in';
          inp.placeholder = '0';
          inp.autocomplete = 'off';
          inp.setAttribute('aria-label', t('stock.buy.qty', { c: c, s: s }));
          var cur = (l.qtys[c] && l.qtys[c][s]) || 0;
          inp.value = cur > 0 ? String(cur) : '';
          inp.addEventListener('focus', function () { inp.select(); });
          inp.addEventListener('input', function () {
            var n = parseInt(inp.value.replace(/\D/g, ''), 10) || 0;
            Store.setPurchaseVariantQty(p.slug, c, s, n, true);
            inp.classList.toggle('has-val', n > 0);
            refreshLine();
          });
          if (cur > 0) inp.classList.add('has-val');
          grid.appendChild(inp);
        });
      });
      scroller.appendChild(grid);
      card.appendChild(scroller);

      if (owner) {
        var cost = C.field({
          label: t('stock.buy.cost'), value: cents2str(l.bulkCostCents), inputmode: 'decimal', autocomplete: 'off',
          onChange: function (v) {
            var cents = C.parseMoney(v);
            Store.applyPurchaseBulkCost(p.slug, cents);
            cost.input.value = cents2str(cents);
            C.toast(t('stock.buy.costAll'));
            refreshLine();
          }
        });
        cost.classList.add('stock-line__cost');
        card.appendChild(cost);
      }
      card.appendChild(warn);
      refreshLine();
      return card;
    }

    function drawDone() {
      var rec = done;
      page = C.page(el, {
        body: function (b) {
          var box = div('stock-done');
          box.innerHTML = '<div class="stock-done__ico">' + C.icon('check', 44) + '</div>' +
            '<div class="c-title">' + esc(t('stock.buy.done')) + '</div>' +
            '<div class="c-hero">' + esc(pieces(rec.totalPieces)) + '</div>' +
            '<div class="c-muted">' + esc(rec.location) + (owner ? ' · ' + esc(C.money(rec.totalCostCents)) : '') + '</div>';
          b.appendChild(box);
        },
        cta: { label: t('stock.buy.printLabels', { n: rec.totalPieces }), icon: 'printer', onClick: function () { C.go('/etiquetas?origem=compra'); } },
        secondary: [{ label: t('stock.buy.viewStock'), variant: 'outline', href: '/estoque' }]
      });
    }

    draw();
  }, { tab: null, title: t('stock.buy.title'), back: true, backTo: '/inicio', rerender: false });

  /* ---------- Repor ---------- */
  C.route('/repor', function (el) {
    if (!C.isOwner()) {
      setTimeout(function () { C.go('/inicio', true); }, 0);
      return;
    }
    var rep = Store.getReplenishmentList('7d');
    if (!rep.groups.length) {
      el.appendChild(C.empty({ icon: 'check', text: t('stock.rep.empty'), action: { label: t('stock.buy.viewStock'), href: '/estoque' } }));
      return;
    }
    var totalSug = 0;
    rep.groups.forEach(function (g) { g.variants.forEach(function (v) { totalSug += v.suggestedQty; }); });
    C.page(el, {
      body: function (b) {
        b.appendChild(C.stat({ label: t('stock.rep.forRepo'), value: pieces(totalSug), sub: t('stock.rep.models', { n: rep.groups.length }) }));
        rep.groups.forEach(function (g) {
          b.appendChild(C.section(g.product.name));
          b.appendChild(C.list(g.variants.map(function (v) {
            return C.row({
              thumb: { slug: g.product.slug, color: v.color, size: 40 }, title: v.color + ' · ' + v.size,
              sub: t(v.soldQty === 1 ? 'stock.rep.balanceOne' : 'stock.rep.balance', { n: v.currentStock, sold: v.soldQty }),
              value: '+' + v.suggestedQty, valueTone: v.currentStock === 0 ? 'err' : 'warn'
            });
          })));
        });
      },
      cta: { label: t('stock.rep.start'), icon: 'truck', onClick: function () { Store.prefillTripFromReplenishment('7d'); C.go('/entrada'); } },
      secondary: [{ label: t('stock.rep.share'), variant: 'outline', icon: 'share', onClick: function () {
        C.toast(t('stock.rep.shared'));
      } }]
    });
  }, { tab: null, title: t('stock.rep.title'), back: true, backTo: '/inicio' });

  /* ---------- Etiquetas ---------- */
  var fieldsOpen = false;
  var PAPERS = [['40x25', '40×25'], ['50x30', '50×30'], ['60x40', '60×40'], ['a4', 'A4']];

  C.route('/etiquetas', function (el, params, query) {
    var cfg = Store.getState().labelConfig;
    if (query && query.origem === 'compra' && cfg.source !== 'purchase' && Store.getState().lastPurchase) {
      Promise.resolve().then(function () { Store.setLabelSource('purchase'); });
    }
    var items = Store.getLabelItems();
    var n = items.length;
    var src = cfg.source;
    var hasPurchase = !!(Store.getState().lastPurchase);

    C.page(el, {
      body: function (b) {
        b.classList.add('stock-lbls');
        b.appendChild(C.segmented({
          value: src,
          options: [{ value: 'purchase', label: t('stock.lbl.source.purchase') }, { value: 'manual', label: t('stock.lbl.source.manual') }],
          onChange: function (v) { Store.setLabelSource(v); }
        }));
        var pr = C.chipRow(PAPERS.map(function (pp) {
          return { label: pp[1], selected: cfg.paperSize === pp[0], onClick: function () { Store.setLabelPaperSize(pp[0]); } };
        }));
        pr.classList.add('stock-lbls__paper');
        b.appendChild(pr);

        // fields (disclosure)
        var fwrap = div('stock-cm');
        var fbtn = C.row({ icon: 'settings', title: t('stock.lbl.fields'), chevron: false, onClick: function () {
          fieldsOpen = !fieldsOpen; fpanel.hidden = !fieldsOpen; fbtn.classList.toggle('is-open', fieldsOpen); fbtn.setAttribute('aria-expanded', String(fieldsOpen));
        } });
        fbtn.insertAdjacentHTML('beforeend', '<span class="c-row__chev stock-cm__chev">' + C.icon('chevronDown', 18) + '</span>');
        fbtn.setAttribute('aria-expanded', String(fieldsOpen));
        fbtn.classList.toggle('is-open', fieldsOpen);
        var fpanel = div('stock-cm__panel');
        fpanel.hidden = !fieldsOpen;
        fpanel.appendChild(C.chipRow(Object.keys(cfg.fields).map(function (k) {
          return { label: t('stock.lbl.field.' + k), selected: !!cfg.fields[k], onClick: function () { Store.toggleLabelField(k); } };
        })));
        fwrap.appendChild(fbtn);
        fwrap.appendChild(fpanel);
        b.appendChild(fwrap);

        if (src === 'purchase') {
          if (!hasPurchase) {
            b.appendChild(C.empty({ icon: 'tag', text: t('stock.lbl.noPurchase'), action: { label: t('stock.lbl.source.manual'), onClick: function () { Store.setLabelSource('manual'); } } }));
            return;
          }
          // grouped summary of the purchase
          var rec = Store.getState().lastPurchase;
          var byProd = {};
          var order = [];
          rec.items.forEach(function (it) {
            if (!byProd[it.productSlug]) { byProd[it.productSlug] = { slug: it.productSlug, name: it.productName, color: it.color, qty: 0 }; order.push(it.productSlug); }
            byProd[it.productSlug].qty += it.qty;
          });
          b.appendChild(C.list(order.map(function (s) {
            var g = byProd[s];
            return C.row({ thumb: { slug: g.slug, color: g.color, size: 40 }, title: g.name, value: String(g.qty), valueTone: 'muted', chevron: false });
          })));
        } else {
          var head = C.section(t(n === 1 ? 'stock.lbl.countOne' : 'stock.lbl.count', { n: n }), n > 0 ? { label: t('stock.lbl.clear'), onClick: function () { Store.clearManualLabels(); } } : null);
          b.appendChild(head);
          b.appendChild(C.list(Store.getState().products.map(function (p) {
            var cnt = 0;
            p.colors.forEach(function (c) { p.sizes.forEach(function (s) { cnt += cfg.manualQtys[p.slug + '__' + c + '__' + s] || 0; }); });
            return C.row({
              thumb: { slug: p.slug, color: bestColor(p), size: 40 }, title: p.name,
              value: cnt > 0 ? String(cnt) : '', valueTone: 'ok', onClick: function () { openPicker(p); }
            });
          })));
        }
      },
      cta: { label: t('stock.lbl.preview', { n: n }), icon: 'barcode', disabled: n === 0, onClick: function () { C.go('/etiquetas/previa'); } }
    });
  }, { tab: null, title: t('stock.labelsFor'), back: true, backTo: '/inicio' });

  function openPicker(p) {
    var listBox = div();
    var sh;
    function key(c, s) { return p.slug + '__' + c + '__' + s; }
    function paint() {
      var cfg = Store.getState().labelConfig;
      listBox.innerHTML = '';
      var rows = [];
      p.colors.forEach(function (c) {
        p.sizes.forEach(function (s) {
          var row = div('stock-pick');
          var stock = Store.getVariantStock(p, c, s);
          var q = cfg.manualQtys[key(c, s)] || 0;
          row.innerHTML = '<span class="stock-sw" style="background:' + hex(c) + '"></span><span class="stock-pick__lbl">' + esc(c + ' · ' + s) + '</span><span class="stock-pick__st c-muted">' + stock + '</span>';
          var step = div('stock-step stock-step--sm');
          var nEl = document.createElement('span'); nEl.className = 'stock-step__n'; nEl.textContent = String(q);
          function setQ(v) {
            v = Math.max(0, v);
            Store.setManualLabelQty(p.slug, c, s, v);
            nEl.textContent = String(v);
            q = v;
          }
          step.appendChild(iconBtn('minus', t('stock.less'), function () { setQ(q - 1); }, 'stock-ib--fill'));
          step.appendChild(nEl);
          step.appendChild(iconBtn('plus', t('stock.more'), function () { setQ(q + 1); }, 'stock-ib--fill'));
          row.appendChild(step);
          rows.push(row);
        });
      });
      rows.forEach(function (r) { listBox.appendChild(r); });
    }
    sh = C.sheet({
      title: p.name,
      body: function (b) {
        var useStock = C.chip({ label: t('stock.lbl.useStock'), icon: 'box', onClick: function () { Store.fillManualLabelsFromStock(p.slug); paint(); } });
        var row = div('stock-pickhead');
        row.appendChild(useStock);
        b.appendChild(row);
        b.appendChild(listBox);
        paint();
      },
      footer: function (f) { f.appendChild(C.button({ label: t('stock.lbl.done'), onClick: function () { sh.close(); } })); }
    });
  }

  /* ---------- Prévia ---------- */
  var DIMS = { '40x25': [40, 25], '50x30': [50, 30], '60x40': [60, 40], 'a4': [63.5, 33.9] };
  var A4_PER_SHEET = 24;

  function barcodeSvg(code) {
    var s = String(code);
    var x = 8, bars = '';
    var seed = 7;
    for (var i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) % 9973;
    var widths = [];
    for (var k = 0; k < 34; k++) {
      seed = (seed * 1103515245 + 12345 + (s.charCodeAt(k % s.length) || 1)) % 2147483647;
      widths.push(1 + (seed >> 8) % 3);
    }
    widths.forEach(function (w, idx) {
      if (idx % 2 === 0) bars += '<rect x="' + x + '" y="0" width="' + w + '" height="40"/>';
      x += w;
    });
    return '<svg class="stock-lbl__bars" viewBox="0 0 ' + (x + 8) + ' 40" preserveAspectRatio="none" fill="#000" aria-hidden="true">' + bars + '</svg>';
  }
  function labelHtml(it, f, storeName, a4) {
    var h = '';
    if (f.store) h += '<div class="stock-lbl__store">' + esc(storeName) + '</div>';
    if (f.product) h += '<div class="stock-lbl__name">' + esc(it.productName) + '</div>';
    var meta = [];
    if (f.color) meta.push(it.color);
    if (f.size) meta.push(it.size);
    if (meta.length || f.price) {
      h += '<div class="stock-lbl__row"><span class="stock-lbl__meta">' + esc(meta.join(' · ')) + '</span>' +
        (f.price ? '<span class="stock-lbl__price">' + esc(C.money(it.priceCents)) + '</span>' : '') + '</div>';
    }
    if (f.barcode) h += barcodeSvg(it.code) + '<div class="stock-lbl__code">' + esc(it.code) + '</div>';
    return '<div class="stock-lbl' + (a4 ? ' is-a4' : '') + '">' + h + '</div>';
  }

  C.route('/etiquetas/previa', function (el) {
    var cfg = Store.getState().labelConfig;
    var items = Store.getLabelItems();
    var n = items.length;
    if (!n) {
      el.appendChild(C.empty({ icon: 'tag', text: t('stock.lbl.nothing'), action: { label: t('stock.labelsFor'), href: '/etiquetas' } }));
      return;
    }
    var dims = DIMS[cfg.paperSize] || DIMS['a4'];
    var a4 = cfg.paperSize === 'a4';
    var store = Store.getStoreInfo().name;
    var MAX = 24;
    C.page(el, {
      body: function (b) {
        var count = n === 1 ? t('stock.lbl.countOne') : t('stock.lbl.count', { n: n });
        var sub;
        if (a4) { var sheets = Math.ceil(n / A4_PER_SHEET); sub = sheets === 1 ? t('stock.lbl.sheetOne') : t('stock.lbl.sheets', { n: sheets }); }
        else sub = t('stock.lbl.paperMm', { w: dims[0], h: dims[1] });
        b.appendChild(C.stat({ value: count, sub: sub }));
        var grid = div('stock-lblgrid' + (a4 ? ' is-a4' : ''));
        grid.style.setProperty('--lbl-ar', dims[0] + ' / ' + dims[1]);
        grid.innerHTML = items.slice(0, MAX).map(function (it) { return labelHtml(it, cfg.fields, store, a4); }).join('');
        b.appendChild(grid);
        if (n > MAX) { var more = div('stock-more c-muted'); more.textContent = t('stock.lbl.more', { n: n - MAX }); b.appendChild(more); }
      },
      cta: { label: t('stock.lbl.print'), icon: 'printer', onClick: function () {
        var pr = Store.getPairedPrinter();
        C.vibrate(15);
        if (pr) C.toast(t('stock.lbl.printed', { printer: pr.name || pr.label || 'impressora' }));
        else C.toast(t('stock.lbl.noPrinter'), { action: { label: t('stock.lbl.printerAction'), onClick: function () { C.go('/impressora'); } } });
      } },
      secondary: [{ label: t('stock.lbl.pdf'), variant: 'outline', icon: 'download', onClick: function () { C.toast(t('stock.lbl.pdfDone')); } }]
    });
  }, { tab: null, title: t('stock.lbl.previewTitle'), back: true, backTo: '/etiquetas' });
})();
