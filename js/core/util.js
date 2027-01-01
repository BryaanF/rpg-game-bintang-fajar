/* =========================================================
   BINTANG FAJAR — utilitas murni tanpa DOM
   ========================================================= */
(function () {
  'use strict';

  var BF = (window.BF = window.BF || {});
  var BAD_KEYS = ['__proto__', 'constructor', 'prototype'];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function isFiniteNum(v) { return typeof v === 'number' && isFinite(v); }
  function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isSafeKey(k) { return BAD_KEYS.indexOf(k) === -1; }
  function inRect(px, py, r) { return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h; }
  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }
  function clone(value) {
    if (Array.isArray(value)) return value.map(clone);
    if (isObject(value)) {
      var out = {};
      Object.keys(value).forEach(function (k) {
        if (isSafeKey(k)) out[k] = clone(value[k]);
      });
      return out;
    }
    return value;
  }

  BF.Util = {
    clamp: clamp,
    isFiniteNum: isFiniteNum,
    isObject: isObject,
    isSafeKey: isSafeKey,
    inRect: inRect,
    rectsOverlap: rectsOverlap,
    clone: clone
  };
})();
