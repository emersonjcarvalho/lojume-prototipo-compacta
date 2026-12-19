/* MANAGE-2 (profile menu pages): Impressora, Equipe, Loja. */
(function () {
  'use strict';
  var C = window.C;
  var S = window.LojumeStore;
  var t = window.t;
  var esc = C.esc;

  /* ================= Impressora ================= */
  var connecting = null;
  C.route('/impressora', function (el) {
    var st = S.getState();
    var devices = st.printer.devices || [];
    var paired = S.getPairedPrinter();
    var width = st.receiptWidthMm === 58 ? 58 : 80;

    function connect(dev) {
      if (connecting) return;
      connecting = dev.id;
      C.vibrate(10);
      C.refresh();
      setTimeout(function () {
        connecting = null;
        S.pairPrinter(dev.id);
        C.toast(t('m2.printer.pairedToast', { name: dev.name }));
      }, 1000);
    }

    C.page(el, {
      body: function (b) {
        b.appendChild(C.list(devices.map(function (d) {
          var isPaired = paired && paired.id === d.id;
          var isBusy = connecting === d.id;
          var row = C.row({
            icon: 'printer', iconTone: isPaired ? 'ok' : null, title: d.name, sub: d.subtitle,
            value: isPaired ? t('m2.printer.connected') : (isBusy ? t('m2.printer.connecting') : t('m2.printer.connect')),
            valueTone: isPaired ? 'ok' : 'muted',
            chevron: false,
            onClick: isPaired ? null : function () { connect(d); }
          });
          if (isPaired || connecting) row.setAttribute('aria-disabled', 'true');
          return row;
        })));
        b.appendChild(C.section(t('m2.printer.width')));
        b.appendChild(C.segmented({
          options: [{ value: 58, label: t('m2.printer.w58') }, { value: 80, label: t('m2.printer.w80') }],
          value: width,
          onChange: function (v) { S.setReceiptWidth(Number(v)); }
        }));
      },
      cta: { label: t('m2.printer.test'), icon: 'printer', onClick: function () {
        if (!S.getPairedPrinter()) { C.toast(t('m2.printer.noPrinter')); return; }
        C.vibrate(10);
        C.toast(t('m2.printer.testToast', { width: S.getState().receiptWidthMm }));
      } },
      secondary: paired ? [{ label: t('m2.printer.disconnect'), variant: 'ghost', onClick: function () {
        S.pairPrinter(null);
        C.toast(t('m2.printer.disconnectedToast'));
      } }] : []
    });
  }, { tab: null, title: t('m2.printer.title'), back: true });

  /* ================= Equipe (owner) ================= */
  function permSwitch(label, on, locked, onToggle) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'm2-perm' + (locked ? ' is-locked' : '');
    b.setAttribute('role', 'switch');
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    if (locked) b.setAttribute('aria-disabled', 'true');
    b.innerHTML = '<span>' + esc(label) + '</span><span class="m2-switch"></span>';
    if (!locked) b.addEventListener('click', function () { C.vibrate(5); onToggle(!on); });
    return b;
  }

  C.route('/equipe', function (el) {
    if (!C.isOwner()) { setTimeout(function () { C.go('/inicio', true); }, 0); return; }
    var p = S.getState().permissions || {};
    var pad = document.createElement('div');
    pad.className = 'c-pad';

    function person(name, role, rows) {
      var sec = document.createElement('section');
      sec.appendChild(C.el('<div class="m2-person">' + C.avatar(name + ' ' + role, 44) + '<div><b>' + esc(name) + '</b><small>' + esc(role) + '</small></div></div>'));
      rows.forEach(function (r) { sec.appendChild(r); });
      pad.appendChild(sec);
    }
    function saved() { C.toast(t('m2.team.saved')); }

    /* Débora (owner): everything allowed, locked */
    person('Débora', t('m2.team.owner'), [
      permSwitch(t('m2.team.seeCost'), true, true), permSwitch(t('m2.team.discount'), true, true), permSwitch(t('m2.team.cancel'), true, true)
    ]);
    var gap = document.createElement('div'); gap.style.height = '24px'; pad.appendChild(gap);
    /* Jéssica (employee): live permissions */
    person('Jéssica', t('m2.team.employee'), [
      permSwitch(t('m2.team.seeCost'), !!p.employeeSeesCost, false, function (v) {
        S.getState().permissions.employeeSeesCost = v; /* store has no cost flag: set directly, then notify/persist */
        S.updatePermissions({}); saved();
      }),
      permSwitch(t('m2.team.discount'), (p.maxDiscountWithoutApprovalPct || 10) > 10, false, function (v) {
        S.updatePermissions({ maxDiscountWithoutApprovalPct: v ? 100 : 10 }); saved();
      }),
      permSwitch(t('m2.team.cancel'), (p.cancelOwnWindowMinutes == null ? 15 : p.cancelOwnWindowMinutes) > 0, false, function (v) {
        S.updatePermissions({ cancelOwnWindowMinutes: v ? 15 : 0 }); saved();
      })
    ]);
    el.appendChild(pad);
  }, { tab: null, title: t('m2.team.title'), back: true });

  /* ================= Loja (owner) ================= */
  C.route('/loja', function (el) {
    if (!C.isOwner()) { setTimeout(function () { C.go('/inicio', true); }, 0); return; }
    var info = S.getStoreInfo();
    var v = { name: info.name, address: info.address, phone: info.phone, instagram: info.instagram, exchangePolicy: info.exchangePolicy };
    C.page(el, {
      body: function (b) {
        var form = document.createElement('div');
        form.className = 'm2-form';
        [['name', 'm2.store.name', 'store'], ['address', 'm2.store.address', null], ['phone', 'm2.store.phone', null], ['instagram', 'm2.store.instagram', null]].forEach(function (o) {
          form.appendChild(C.field({ label: t(o[1]), id: 'm2-s-' + o[0], value: v[o[0]], onInput: function (x) { v[o[0]] = x; } }));
        });
        var pol = C.field({ label: t('m2.store.policy'), id: 'm2-s-policy', multiline: true, value: v.exchangePolicy, onInput: function (x) { v.exchangePolicy = x; } });
        pol.input.rows = 3;
        form.appendChild(pol);
        b.appendChild(form);
      },
      cta: { label: t('m2.store.save'), onClick: function () {
        S.updateStoreSettings(v);
        C.vibrate(10);
        C.toast(t('m2.store.saved'));
      } }
    });
  }, { tab: null, title: t('m2.store.title'), back: true, rerender: false });
})();
