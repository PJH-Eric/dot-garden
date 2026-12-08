/* pix.js — 點點成畫（數字連點型）：把插畫的輪廓路徑取樣成編號點
 *
 * 插畫資料在 pix-art.js（DG.pixArt）：每張有一到數筆輪廓（SVG path，只用 M L H V C Q Z），
 * 這裡依難度決定總點數、按長度分給每一筆，玩家照 1 → N 的順序點完，插畫就會浮現。
 */
(function (root) {
  'use strict';
  var DG = root.DG || (root.DG = {});

  function tokenize(d) {
    var out = [], re = /([MLHVCQZmlhvcqz])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/g, m;
    while ((m = re.exec(d))) out.push(m[1] || parseFloat(m[2]));
    return out;
  }

  /** path → 子路徑陣列；每個子路徑是 segments 的陣列 */
  function parse(d) {
    var t = tokenize(d), i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, subs = [], cur = null;
    function num() { return t[i++]; }
    while (i < t.length) {
      if (typeof t[i] === 'string') cmd = t[i++];
      var rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
      if (C === 'Z') { if (cur) { if (x !== sx || y !== sy) cur.segs.push({ k: 'L', p: [[x, y], [sx, sy]] }); cur.closed = true; } x = sx; y = sy; cmd = null; continue; }
      var ox = rel ? x : 0, oy = rel ? y : 0;
      if (C === 'M') {
        x = ox + num(); y = oy + num(); sx = x; sy = y;
        cur = { segs: [], closed: false, start: [x, y] }; subs.push(cur);
        cmd = rel ? 'l' : 'L';
      } else if (C === 'L') { var nx = ox + num(), ny = oy + num(); cur.segs.push({ k: 'L', p: [[x, y], [nx, ny]] }); x = nx; y = ny; }
      else if (C === 'H') { nx = (rel ? x : 0) + num(); cur.segs.push({ k: 'L', p: [[x, y], [nx, y]] }); x = nx; }
      else if (C === 'V') { ny = (rel ? y : 0) + num(); cur.segs.push({ k: 'L', p: [[x, y], [x, ny]] }); y = ny; }
      else if (C === 'C') {
        var a = [ox + num(), oy + num()], b = [ox + num(), oy + num()], e = [ox + num(), oy + num()];
        cur.segs.push({ k: 'C', p: [[x, y], a, b, e] }); x = e[0]; y = e[1];
      } else if (C === 'Q') {
        a = [ox + num(), oy + num()]; e = [ox + num(), oy + num()];
        cur.segs.push({ k: 'Q', p: [[x, y], a, e] }); x = e[0]; y = e[1];
      } else { i++; }
    }
    return subs.filter(function (s) { return s.segs.length; });
  }

  function at(seg, t) {
    var p = seg.p, u = 1 - t;
    if (seg.k === 'L') return [p[0][0] * u + p[1][0] * t, p[0][1] * u + p[1][1] * t];
    if (seg.k === 'Q') return [u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1]];
    return [u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0],
      u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]];
  }
  function segLen(seg) {
    if (seg.k === 'L') return Math.hypot(seg.p[1][0] - seg.p[0][0], seg.p[1][1] - seg.p[0][1]);
    var L = 0, prev = at(seg, 0);
    for (var k = 1; k <= 24; k++) { var q = at(seg, k / 24); L += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; }
    return L;
  }

  /** 把一筆子路徑取樣成約 n 個點（直線轉角一定保留） */
  function sampleSub(sub, n) {
    var lens = sub.segs.map(segLen), total = lens.reduce(function (a, b) { return a + b; }, 0) || 1;
    var pts = [];
    sub.segs.forEach(function (seg, si) {
      var k = Math.max(1, Math.round(n * lens[si] / total));
      if (seg.k === 'L' && lens[si] < total / n * 1.6) k = 1;
      for (var j = 0; j < k; j++) pts.push(at(seg, j / k));
    });
    if (!sub.closed) pts.push(at(sub.segs[sub.segs.length - 1], 1));
    /* 去掉太近的點 */
    var out = [];
    var minGap = Math.min(4.2, total / n * 0.45);
    pts.forEach(function (p) {
      var last = out[out.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= minGap) out.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
    });
    if (sub.closed && out.length > 2) {
      var f = out[0], l = out[out.length - 1];
      if (Math.hypot(f[0] - l[0], f[1] - l[1]) < minGap) out.pop();
    }
    return out;
  }

  /** 由插畫建立題目。target：總點數 */
  function build(art, target) {
    var subs = [];
    art.strokes.forEach(function (d) { parse(d).forEach(function (s) { subs.push(s); }); });
    var lens = subs.map(function (s) { return s.segs.map(segLen).reduce(function (a, b) { return a + b; }, 0); });
    var total = lens.reduce(function (a, b) { return a + b; }, 0) || 1;
    var dots = [], strokes = [];
    subs.forEach(function (s, i) {
      var n = Math.max(s.closed ? 4 : 3, Math.round(target * lens[i] / total));
      var pts = sampleSub(s, n);
      strokes.push({ from: dots.length, to: dots.length + pts.length - 1, closed: s.closed });
      pts.forEach(function (p) { dots.push(p); });
    });
    return { type: 'pix', art: art.id, dots: dots, strokes: strokes };
  }

  /** 驗證點擊序列：必須剛好是 0..N-1 */
  function check(p, seq) {
    if (!Array.isArray(seq)) return { ok: false, done: 0 };
    for (var i = 0; i < seq.length; i++) if (seq[i] !== i) return { ok: false, done: i, valid: false };
    return { ok: seq.length === p.dots.length, valid: true, done: seq.length, total: p.dots.length };
  }

  /** 第 i 個點跟前一點是否要畫線（換筆時不連） */
  function connects(p, i) {
    for (var k = 0; k < p.strokes.length; k++) if (p.strokes[k].from === i) return false;
    return i > 0;
  }

  DG.pix = { parse: parse, build: build, check: check, connects: connects, sampleSub: sampleSub };
  if (typeof module === 'object' && module.exports) module.exports = DG.pix;
}(typeof window !== 'undefined' ? window : globalThis));
