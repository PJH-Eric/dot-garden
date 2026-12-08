/* flow.js — 花徑相連（網格填滿型）：產生題目與驗證解答
 *
 * 題目：w×h 網格，k 種顏色各有兩個端點。
 * 解答：每種顏色一條從一端到另一端的路徑，路徑不交叉，且填滿每一格。
 *
 * 產生法：先用 backbite 隨機化一條漢彌頓路徑（走過每一格一次），
 * 再切成 k 段（每段至少 3 格）。題目一定有解（就是這條路徑）。
 */
(function (root) {
  'use strict';
  var DG = root.DG || (root.DG = {});
  var RNG = DG.rng || (typeof require === 'function' ? require('./rng.js') : null);

  function neighbors(i, w, h) {
    var x = i % w, y = (i / w) | 0, out = [];
    if (x > 0) out.push(i - 1);
    if (x < w - 1) out.push(i + 1);
    if (y > 0) out.push(i - w);
    if (y < h - 1) out.push(i + w);
    return out;
  }
  function adjacent(a, b, w) {
    var d = Math.abs(a - b);
    return d === w || (d === 1 && Math.floor(a / w) === Math.floor(b / w));
  }

  function hamiltonian(w, h, rng) {
    var path = [];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) path.push(y * w + (y % 2 ? w - 1 - x : x));
    var n = w * h, pos = new Array(n);
    var iters = n * 60;
    for (var t = 0; t < iters; t++) {
      if (rng.next() < 0.5) path.reverse();
      var head = path[0], nb = neighbors(head, w, h);
      var cand = nb[rng.int(nb.length)];
      if (cand === path[1]) continue;
      for (var k = 0; k < n; k++) pos[path[k]] = k;
      var idx = pos[cand];
      var seg = path.slice(0, idx).reverse();
      path = seg.concat(path.slice(idx));
    }
    return path;
  }

  /** 產生一題。opts: { w, h, colors, seed } */
  function generate(opts) {
    var w = opts.w, h = opts.h, k = opts.colors;
    var rng = RNG.make('flow|' + opts.seed);
    var n = w * h;
    if (k * 3 > n) k = Math.floor(n / 3);
    for (var attempt = 0; attempt < 40; attempt++) {
      var path = hamiltonian(w, h, rng);
      var lens = [];
      for (var i = 0; i < k; i++) lens.push(3);
      var rest = n - 3 * k;
      /* 長度要有變化：用權重分配，避免全部差不多長 */
      var wts = lens.map(function () { return 0.3 + rng.next() * rng.next() * 2; });
      var tw = wts.reduce(function (a, b) { return a + b; }, 0);
      var given = 0;
      for (i = 0; i < k; i++) { var add = Math.floor(rest * wts[i] / tw); lens[i] += add; given += add; }
      for (i = 0; given < rest; i = (i + 1) % k) { lens[i]++; given++; }
      var segs = [], at = 0;
      for (i = 0; i < k; i++) { segs.push(path.slice(at, at + lens[i])); at += lens[i]; }
      /* 兩端直接相鄰的長路徑太好猜，盡量避開 */
      var bad = segs.some(function (s) { return s.length > 3 && adjacent(s[0], s[s.length - 1], w); });
      if (bad && attempt < 30) continue;
      rng.shuffle(segs);
      var ends = segs.map(function (s) { return [s[0], s[s.length - 1]]; });
      return { type: 'flow', w: w, h: h, ends: ends, solution: segs };
    }
    return null;
  }

  /** 端點格 → 顏色編號；不是端點回 -1 */
  function endColor(p, cell) {
    for (var c = 0; c < p.ends.length; c++) if (p.ends[c][0] === cell || p.ends[c][1] === cell) return c;
    return -1;
  }

  /**
   * 驗證解答。paths: 長度 = 顏色數的陣列，每個是格子序列。
   * 回傳 { ok, connected, filled, total, reason }
   */
  function check(p, paths) {
    var n = p.w * p.h, used = new Int8Array(n), filled = 0, connected = 0;
    if (!Array.isArray(paths) || paths.length !== p.ends.length) return { ok: false, reason: 'shape' };
    for (var c = 0; c < paths.length; c++) {
      var s = paths[c] || [];
      if (!Array.isArray(s)) return { ok: false, reason: 'shape' };
      for (var i = 0; i < s.length; i++) {
        var cell = s[i];
        if (!(cell >= 0 && cell < n) || (cell | 0) !== cell) return { ok: false, reason: 'cell' };
        if (used[cell]) return { ok: false, reason: 'overlap' };
        var ec = endColor(p, cell);
        if (ec !== -1 && ec !== c) return { ok: false, reason: 'foreign' };
        if (i > 0 && !adjacent(s[i - 1], cell, p.w)) return { ok: false, reason: 'gap' };
        used[cell] = 1; filled++;
      }
      if (s.length >= 2) {
        var e = p.ends[c];
        if ((s[0] === e[0] && s[s.length - 1] === e[1]) || (s[0] === e[1] && s[s.length - 1] === e[0])) connected++;
        else if (s[0] !== e[0] && s[0] !== e[1]) return { ok: false, reason: 'start' };
      }
    }
    /* 端點本身就算佔格 */
    for (c = 0; c < p.ends.length; c++) for (var j = 0; j < 2; j++) if (!used[p.ends[c][j]]) { used[p.ends[c][j]] = 1; filled++; }
    return { ok: connected === p.ends.length && filled === n, connected: connected, pairs: p.ends.length, filled: filled, total: n };
  }

  DG.flow = { generate: generate, check: check, adjacent: adjacent, endColor: endColor, neighbors: neighbors };
  if (typeof module === 'object' && module.exports) module.exports = DG.flow;
}(typeof window !== 'undefined' ? window : globalThis));
