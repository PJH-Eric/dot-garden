/* line.js — 一筆繞園（一筆畫型）：產生題目、驗證、提示
 *
 * 題目：格點上的一張圖（點與線段），每條線都要剛好走過一次。
 * 產生法：從隨機點出發隨機走、不重複走線，走過的線就是題目 → 一定有一筆畫解。
 * 線段只連相鄰（含斜向）格點；同一個小方格的兩條對角線不同時出現，避免交叉。
 */
(function (root) {
  'use strict';
  var DG = root.DG || (root.DG = {});
  var RNG = DG.rng || (typeof require === 'function' ? require('./rng.js') : null);
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

  function key(a, b) { return a < b ? a + '-' + b : b + '-' + a; }

  /** opts: { cols, rows, edges, seed, diag } */
  function generate(opts) {
    var cols = opts.cols, rows = opts.rows, target = opts.edges;
    var rng = RNG.make('line|' + opts.seed);
    var best = null;
    for (var attempt = 0; attempt < 400; attempt++) {
      var used = {}, list = [], walk = [];
      var cur = rng.int(cols * rows);
      walk.push(cur);
      for (var step = 0; step < target; step++) {
        var x = cur % cols, y = (cur / cols) | 0, opts2 = [];
        for (var d = 0; d < DIRS.length; d++) {
          if (d >= 4 && opts.diag === false) continue;
          var nx = x + DIRS[d][0], ny = y + DIRS[d][1];
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          var nb = ny * cols + nx, k = key(cur, nb);
          if (used[k]) continue;
          if (d >= 4) { /* 對角線：檢查同一格的另一條對角線 */
            var a = y * cols + nx, b = ny * cols + x;
            if (used[key(a, b)]) continue;
          }
          /* 斜線比例別太高：直線權重 3、斜線 1 */
          var wgt = d < 4 ? 3 : 1;
          for (var q = 0; q < wgt; q++) opts2.push(nb);
        }
        if (!opts2.length) break;
        var nxt = opts2[rng.int(opts2.length)];
        used[key(cur, nxt)] = 1; list.push([cur, nxt]);
        cur = nxt; walk.push(cur);
      }
      if (!best || list.length > best.edges.length) best = { edges: list, walk: walk };
      if (list.length >= target) break;
    }
    /* 只保留有用到的點，並重新編號 */
    var map = {}, pts = [];
    best.edges.forEach(function (e) {
      e.forEach(function (v) { if (map[v] == null) { map[v] = pts.length; pts.push([v % cols, (v / cols) | 0]); } });
    });
    return {
      type: 'line', cols: cols, rows: rows,
      points: pts,
      edges: best.edges.map(function (e) { return [map[e[0]], map[e[1]]]; }),
      solution: best.walk.map(function (v) { return map[v]; })
    };
  }

  function edgeIndex(p) {
    if (p._idx) return p._idx;
    var m = {};
    p.edges.forEach(function (e, i) { m[key(e[0], e[1])] = i; });
    Object.defineProperty(p, '_idx', { value: m, enumerable: false });
    return m;
  }

  /** 驗證點序列。回傳 { ok, used, total, valid, at } */
  function check(p, seq) {
    var idx = edgeIndex(p), seen = {}, used = 0;
    if (!Array.isArray(seq)) return { ok: false, valid: false };
    for (var i = 1; i < seq.length; i++) {
      var k = key(seq[i - 1], seq[i]);
      if (idx[k] == null || seen[k]) return { ok: false, valid: false, at: i, used: used, total: p.edges.length };
      seen[k] = 1; used++;
    }
    return { ok: used === p.edges.length, valid: true, used: used, total: p.edges.length };
  }

  /** 從目前序列找下一步（Fleury）；無法完成回 { stuck:true } */
  function hint(p, seq) {
    var idx = edgeIndex(p), left = {};
    p.edges.forEach(function (e) { left[key(e[0], e[1])] = e; });
    for (var i = 1; i < seq.length; i++) delete left[key(seq[i - 1], seq[i])];
    var rem = Object.keys(left).map(function (k) { return left[k]; });
    if (!rem.length) return { done: true };
    var deg = {};
    rem.forEach(function (e) { deg[e[0]] = (deg[e[0]] || 0) + 1; deg[e[1]] = (deg[e[1]] || 0) + 1; });
    var odd = Object.keys(deg).filter(function (v) { return deg[v] % 2; }).map(Number);
    if (!seq.length) {
      var start = odd.length ? odd[0] : rem[0][0];
      return { start: start };
    }
    var cur = seq[seq.length - 1];
    var path = euler(cur, rem);
    if (!path) return { stuck: true };
    return { next: path[1], from: cur };
    void idx;
  }

  /** 以 cur 為起點走完 edges 的一筆畫；不行回 null */
  function euler(cur, edges) {
    var adj = {}, alive = {};
    edges.forEach(function (e, i) {
      (adj[e[0]] = adj[e[0]] || []).push([e[1], i]);
      (adj[e[1]] = adj[e[1]] || []).push([e[0], i]);
      alive[i] = 1;
    });
    if (!adj[cur]) return null;
    var deg = {};
    Object.keys(adj).forEach(function (v) { deg[v] = adj[v].length; });
    var odd = Object.keys(deg).filter(function (v) { return deg[v] % 2; });
    if (odd.length > 2 || (odd.length === 2 && odd.indexOf(String(cur)) < 0)) return null;
    function reach(from) {
      var st = [from], vis = {}, c = 0; vis[from] = 1;
      while (st.length) {
        var v = st.pop();
        (adj[v] || []).forEach(function (pr) { if (alive[pr[1]] && !vis[pr[0]]) { vis[pr[0]] = 1; c++; st.push(pr[0]); } });
      }
      return c;
    }
    var out = [cur], left = edges.length;
    while (left) {
      var opts = (adj[cur] || []).filter(function (pr) { return alive[pr[1]]; });
      if (!opts.length) return null;
      var pick = null;
      if (opts.length === 1) pick = opts[0];
      else {
        for (var i = 0; i < opts.length && !pick; i++) {
          var before = reach(cur);
          alive[opts[i][1]] = 0;
          var after = reach(opts[i][0]);
          alive[opts[i][1]] = 1;
          if (after + 1 >= before) pick = opts[i];
        }
        if (!pick) pick = opts[0];
      }
      alive[pick[1]] = 0; left--; cur = pick[0]; out.push(cur);
    }
    return out;
  }

  /** 一個點剩下幾條線沒走（畫面標示用） */
  function remainingDegree(p, seq) {
    var seen = {}, deg = new Array(p.points.length).fill(0);
    for (var i = 1; i < seq.length; i++) seen[key(seq[i - 1], seq[i])] = 1;
    p.edges.forEach(function (e) { if (!seen[key(e[0], e[1])]) { deg[e[0]]++; deg[e[1]]++; } });
    return deg;
  }

  DG.line = { generate: generate, check: check, hint: hint, key: key, remainingDegree: remainingDegree, euler: euler };
  if (typeof module === 'object' && module.exports) module.exports = DG.line;
}(typeof window !== 'undefined' ? window : globalThis));
