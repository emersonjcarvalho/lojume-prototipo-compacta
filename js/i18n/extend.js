/* window.addStrings(namespace, obj): deep-merge obj into window.STR[namespace] so t('ns.key') works. */
(function () {
  'use strict';
  function merge(target, src) {
    Object.keys(src || {}).forEach(function (k) {
      var v = src[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (!target[k] || typeof target[k] !== 'object') target[k] = {};
        merge(target[k], v);
      } else {
        target[k] = v;
      }
    });
    return target;
  }
  window.addStrings = function (namespace, obj) {
    window.STR = window.STR || {};
    if (!window.STR[namespace] || typeof window.STR[namespace] !== 'object') window.STR[namespace] = {};
    merge(window.STR[namespace], obj);
  };
})();
