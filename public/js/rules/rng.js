/* rng.js — 可注入種子的亂數（瀏覽器與伺服器共用） */
(function (root) {
  'use strict';
  var DG = root.DG || (root.DG = {});

  /** 字串或數字 → 32 位元種子 */
  function hash(input) {
    var s = String(input), h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  /** mulberry32：輸出 [0,1) */
  function make(seed) {
    var a = (typeof seed === 'number' ? seed : hash(seed)) >>> 0;
    var r = {
      next: function () {
        a = (a + 0x6D2B79F5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      int: function (n) { return Math.floor(r.next() * n); },
      range: function (lo, hi) { return lo + Math.floor(r.next() * (hi - lo + 1)); },
      pick: function (arr) { return arr[Math.floor(r.next() * arr.length)]; },
      shuffle: function (arr) {
        for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r.next() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
        return arr;
      },
      state: function () { return a; }
    };
    return r;
  }

  /** 台北時間的日期字串 YYYY-MM-DD（每日挑戰用） */
  function taipeiDate(ms) {
    var d = new Date((ms == null ? Date.now() : ms) + 8 * 3600000);
    return d.toISOString().slice(0, 10);
  }

  DG.rng = { make: make, hash: hash, taipeiDate: taipeiDate };
  if (typeof module === 'object' && module.exports) module.exports = DG.rng;
}(typeof window !== 'undefined' ? window : globalThis));
