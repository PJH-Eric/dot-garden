/* dots.js — 點點消消（闖關消除型）：狀態、合法移動、結算、提示機器人
 *
 * 盤面每格：{ k:'dot', c:色號 } ｜ { k:'anchor' }（下墜物）｜ { k:'stone' }（固定石塊）
 * 冰塊是獨立一層：該格的圓點被消掉，冰塊就碎。
 * 一筆移動：同色、上下左右相鄰、至少 2 顆；繞回先前的點形成封閉圖形（最小是 2×2 正方形）
 * → 場上同色圓點全部消掉。
 * 補點用狀態內的亂數，所以「同一個種子＋同一串移動」一定得到同一個結果（線上重播驗證靠這點）。
 */
(function (root) {
  'use strict';
  var DG = root.DG || (root.DG = {});

  function step(s) { /* mulberry32 單步，回傳 [值, 新狀態] */
    s = (s + 0x6D2B79F5) >>> 0;
    var t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
  }
  function rand(st) { var r = step(st.r); st.r = r[1]; return r[0]; }
  function hash(s) { s = String(s); var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }

  function adjacent(a, b, w) {
    var d = Math.abs(a - b);
    return d === w || (d === 1 && Math.floor(a / w) === Math.floor(b / w));
  }

  /** 由關卡定義建立初始狀態。def: { w,h,colors,moves,goals,stones,ice,anchors,seed } */
  function create(def) {
    var st = {
      w: def.w, h: def.h, colors: def.colors, movesLeft: def.moves, moves: def.moves, score: 0, squares: 0,
      r: hash('dots|' + def.seed), cells: [], ice: [], anchorsOut: 0, iceLeft: 0,
      goals: def.goals.map(function (g) { return { t: g.t, c: g.c, n: g.n, got: 0 }; }),
      over: false, won: false
    };
    var n = def.w * def.h, stones = {}, ice = {}, anchors = {};
    (def.stones || []).forEach(function (i) { stones[i] = 1; });
    (def.ice || []).forEach(function (i) { ice[i] = 1; });
    (def.anchors || []).forEach(function (i) { anchors[i] = 1; });
    for (var i = 0; i < n; i++) {
      if (stones[i]) st.cells.push({ k: 'stone' });
      else if (anchors[i]) st.cells.push({ k: 'anchor' });
      else st.cells.push({ k: 'dot', c: Math.floor(rand(st) * def.colors) });
      st.ice.push(ice[i] && !stones[i] ? 1 : 0);
    }
    st.iceLeft = st.ice.reduce(function (a, b) { return a + b; }, 0);
    st.goals.forEach(function (g) { if (g.t === 'ice') g.n = st.iceLeft; });
    ensureMove(st);
    return st;
  }

  function clone(st) {
    return JSON.parse(JSON.stringify(st));
  }

  /** 檢查一筆路徑；回傳 { ok, loop, color } */
  function validMove(st, path) {
    if (!Array.isArray(path) || path.length < 2) return { ok: false };
    var n = st.w * st.h, first = st.cells[path[0]];
    if (!first || first.k !== 'dot') return { ok: false };
    var c = first.c, seen = {};
    for (var i = 0; i < path.length; i++) {
      var p = path[i];
      if (!(p >= 0 && p < n) || (p | 0) !== p) return { ok: false };
      var cell = st.cells[p];
      if (cell.k !== 'dot' || cell.c !== c) return { ok: false };
      if (i > 0 && !adjacent(path[i - 1], p, st.w)) return { ok: false };
      if (seen[p] != null) {
        /* 只有最後一點可以回到先前的點，而且要圍成至少四點的封閉圖形 */
        if (i !== path.length - 1 || i - seen[p] < 4) return { ok: false };
        return { ok: true, loop: true, color: c };
      }
      seen[p] = i;
    }
    return { ok: true, loop: false, color: c };
  }

  function goalNeed(st, t, c) {
    for (var i = 0; i < st.goals.length; i++) {
      var g = st.goals[i];
      if (g.t === t && (t !== 'c' || g.c === c) && g.got < g.n) return true;
    }
    return false;
  }

  /** 執行一筆移動（會改動 st）。回傳 { ok, cleared:[格], loop, events } */
  function apply(st, path) {
    if (st.over) return { ok: false, reason: 'over' };
    var v = validMove(st, path);
    if (!v.ok) return { ok: false, reason: 'invalid' };
    var clear = [];
    if (v.loop) {
      st.cells.forEach(function (cell, i) { if (cell.k === 'dot' && cell.c === v.color) clear.push(i); });
      st.squares++;
    } else {
      var uniq = {};
      path.forEach(function (p) { uniq[p] = 1; });
      clear = Object.keys(uniq).map(Number);
    }
    var iceBroken = [];
    clear.forEach(function (i) {
      st.cells[i] = null;
      if (st.ice[i]) { st.ice[i] = 0; st.iceLeft--; iceBroken.push(i); }
    });
    st.goals.forEach(function (g) {
      if (g.t === 'c' && g.c === v.color) g.got = Math.min(g.n, g.got + clear.length);
      if (g.t === 'ice') g.got = g.n - st.iceLeft;
    });
    st.score += clear.length * 10 + (v.loop ? 60 : 0);
    st.movesLeft--;
    var dropped = settle(st);
    st.goals.forEach(function (g) { if (g.t === 'anchor') g.got = Math.min(g.n, st.anchorsOut); });
    var shuffled = ensureMove(st);
    st.won = st.goals.every(function (g) { return g.got >= g.n; });
    if (st.won) st.score += st.movesLeft * 30;
    st.over = st.won || st.movesLeft <= 0;
    return { ok: true, cleared: clear, loop: v.loop, color: v.color, ice: iceBroken, anchors: dropped, shuffled: shuffled };
  }

  /** 重力＋補點＋下墜物落地，直到穩定。回傳落地的下墜物數 */
  function settle(st) {
    var w = st.w, h = st.h, dropped = 0, guard = 0;
    for (;;) {
      for (var x = 0; x < w; x++) {
        var y = h - 1;
        while (y >= 0) {
          /* 找一段石塊之間的區段 [top, bottom] */
          while (y >= 0 && st.cells[y * w + x] && st.cells[y * w + x].k === 'stone') y--;
          if (y < 0) break;
          var bottom = y;
          while (y >= 0 && !(st.cells[y * w + x] && st.cells[y * w + x].k === 'stone')) y--;
          var top = y + 1, items = [];
          for (var yy = bottom; yy >= top; yy--) if (st.cells[yy * w + x]) items.push(st.cells[yy * w + x]);
          for (yy = bottom; yy >= top; yy--) {
            var it = items.shift();
            st.cells[yy * w + x] = it || spawn(st);
          }
        }
      }
      /* 落到區段最底的下墜物離場 */
      var out = 0;
      for (x = 0; x < w; x++) {
        for (y = h - 1; y >= 0; y--) {
          var c = st.cells[y * w + x];
          var below = y === h - 1 ? null : st.cells[(y + 1) * w + x];
          var atBottom = y === h - 1 || (below && below.k === 'stone');
          if (c && c.k === 'anchor' && atBottom) { st.cells[y * w + x] = null; out++; }
        }
      }
      if (!out || ++guard > 20) break;
      st.anchorsOut += out; dropped += out;
    }
    return dropped;
  }

  function spawn(st) {
    var need = 0, on = 0;
    st.goals.forEach(function (g) { if (g.t === 'anchor') need = g.n - st.anchorsOut; });
    if (need > 0) {
      st.cells.forEach(function (c) { if (c && c.k === 'anchor') on++; });
      if (on < Math.min(need, 2) && rand(st) < 0.18) return { k: 'anchor' };
    }
    return { k: 'dot', c: Math.floor(rand(st) * st.colors) };
  }

  function hasMove(st) {
    var w = st.w;
    for (var i = 0; i < st.cells.length; i++) {
      var a = st.cells[i];
      if (!a || a.k !== 'dot') continue;
      if ((i % w) < w - 1) { var b = st.cells[i + 1]; if (b && b.k === 'dot' && b.c === a.c) return true; }
      var d = st.cells[i + w]; if (d && d.k === 'dot' && d.c === a.c) return true;
    }
    return false;
  }

  /** 沒有任何可連的組合就重新上色（只換圓點顏色，不動石塊、下墜物）。回傳是否洗過 */
  function ensureMove(st) {
    var did = false, guard = 0;
    while (!hasMove(st) && guard++ < 50) {
      did = true;
      st.cells.forEach(function (c) { if (c && c.k === 'dot') c.c = Math.floor(rand(st) * st.colors); });
    }
    return did;
  }

  /* -------------------------------------------------- 提示／校準用機器人 */

  /** 找出目前最好的一步：優先能湊正方形的顏色，其次是目標需要的最長路徑 */
  function bestMove(st, noSquare) {
    var w = st.w, h = st.h, best = null, bestVal = -1;
    /* 正方形 */
    if (!noSquare) for (var y = 0; y < h - 1; y++) for (var x = 0; x < w - 1; x++) {
      var i = y * w + x, a = st.cells[i], b = st.cells[i + 1], c = st.cells[i + w], d = st.cells[i + w + 1];
      if (a && b && c && d && a.k === 'dot' && b.k === 'dot' && c.k === 'dot' && d.k === 'dot' &&
          a.c === b.c && a.c === c.c && a.c === d.c) {
        var cnt = st.cells.filter(function (q) { return q && q.k === 'dot' && q.c === a.c; }).length;
        var val = cnt * (goalNeed(st, 'c', a.c) ? 3 : 1) + 8;
        if (val > bestVal) { bestVal = val; best = [i, i + 1, i + w + 1, i + w, i]; }
      }
    }
    /* 一般路徑：每個起點 DFS（有預算） */
    var budget = 1500;
    for (var s = 0; s < st.cells.length && budget > 0; s++) {
      var cs = st.cells[s];
      if (!cs || cs.k !== 'dot') continue;
      var col = cs.c, path = [s], used = {}; used[s] = 1;
      var longest = null;
      (function dfs(cur) {
        if (--budget < 0) return;
        if (!longest || path.length > longest.length) longest = path.slice();
        var nb = [cur - w, cur + w];
        if (cur % w) nb.push(cur - 1);
        if (cur % w < w - 1) nb.push(cur + 1);
        for (var k = 0; k < nb.length; k++) {
          var q = nb[k];
          if (q < 0 || q >= st.cells.length || used[q]) continue;
          var cq = st.cells[q];
          if (!cq || cq.k !== 'dot' || cq.c !== col) continue;
          used[q] = 1; path.push(q); dfs(q); path.pop(); used[q] = 0;
        }
      }(s));
      if (longest && longest.length >= 2) {
        var v = longest.length * (goalNeed(st, 'c', col) ? 3 : 1);
        longest.forEach(function (p) { if (st.ice[p]) v += 2; });
        /* 讓下墜物往下：清掉下墜物正下方的點加分 */
        longest.forEach(function (p) { var up = st.cells[p - w]; if (p - w >= 0 && up && up.k === 'anchor') v += 3; });
        if (v > bestVal) { bestVal = v; best = longest; }
      }
    }
    return best;
  }

  /** 讓機器人玩 n 步，回傳收集結果（關卡校準用） */
  function simulate(def, n) {
    var d = JSON.parse(JSON.stringify(def));
    d.moves = n;
    d.goals = d.goals.map(function (g) { return { t: g.t, c: g.c, n: 9999 }; });
    var st = create(d), byColor = [], i;
    for (i = 0; i < def.colors; i++) byColor.push(0);
    for (var m = 0; m < n; m++) {
      var mv = bestMove(st, true);
      if (!mv) break;
      var r = apply(st, mv);
      if (!r.ok) break;
      r.cleared.forEach(function () { byColor[r.color]++; });
      st.over = false;
    }
    return { byColor: byColor, iceLeft: st.iceLeft, anchors: st.anchorsOut, score: st.score };
  }

  function replay(def, moves) {
    var st = create(def);
    for (var i = 0; i < moves.length; i++) {
      if (st.over) return { ok: false, st: st, reason: 'extra' };
      var r = apply(st, moves[i]);
      if (!r.ok) return { ok: false, st: st, reason: 'invalid', at: i };
    }
    return { ok: true, st: st };
  }

  /** 目標完成度 0~1（線上進度條用） */
  function progress(st) {
    var need = 0, got = 0;
    st.goals.forEach(function (g) { need += g.n; got += Math.min(g.got, g.n); });
    return need ? got / need : 1;
  }

  DG.dots = { create: create, clone: clone, validMove: validMove, apply: apply, bestMove: bestMove, simulate: simulate, replay: replay, progress: progress, adjacent: adjacent, hasMove: hasMove };
  if (typeof module === 'object' && module.exports) module.exports = DG.dots;
}(typeof window !== 'undefined' ? window : globalThis));
