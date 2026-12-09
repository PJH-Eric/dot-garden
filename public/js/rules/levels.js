/* levels.js — 四種玩法的關卡參數、每日挑戰、線上隨機題
 *
 * 關卡都由「玩法＋關卡編號」決定性產生，瀏覽器與伺服器算出來一模一樣。
 * 難度：0 幼幼、1 簡單、2 普通、3 困難。
 * 數量：每種玩法 500 關（5 個難度 × 每難度 100 關）。pix 只有 100 張插畫（每難度 25 張），
 *       同一張畫會以 4 種不同點數出現，其中 2 次左右鏡像，後半 50 關編號倒著走。
 */
(function (root) {
  'use strict';
  var isNode = typeof module === 'object' && module.exports;
  var DG = root.DG || (root.DG = {});
  if (isNode) {
    DG.rng = require('./rng.js'); DG.flow = require('./flow.js'); DG.line = require('./line.js');
    DG.dots = require('./dots.js'); DG.pix = require('./pix.js'); DG.pixArt = require('./pix-art.js');
  }
  var R = DG.rng;

  var TYPES = ['flow', 'dots', 'line', 'pix'];
  var COUNT = { flow: 500, dots: 500, line: 500, pix: 500 };
  var TIERS = 5;
  function perTier(type) { return COUNT[type] / TIERS; }
  function tierOf(type, idx) { return Math.min(TIERS - 1, Math.floor(idx / perTier(type))); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---------------------------------------------------------------- flow */
  var FLOW_SIZES = [[[4, 4], [5, 5], [5, 5]], [[5, 5], [6, 6], [6, 6]], [[6, 6], [7, 7], [7, 8]], [[8, 8], [8, 9], [9, 9], [9, 10]], [[10, 10], [10, 11], [11, 11], [11, 12], [12, 12]]];
  var FLOW_DENS = [4.6, 5.6, 6.6, 7.6, 9.2]; // 每種顏色平均幾格：越大路徑越長越難
  function flowParams(tier, t, rng) {
    var sz = FLOW_SIZES[tier][Math.min(FLOW_SIZES[tier].length - 1, Math.floor(t * FLOW_SIZES[tier].length))];
    var n = sz[0] * sz[1];
    var colors = Math.max(3, Math.round(n / (FLOW_DENS[tier] + rng.next() * 1.2)));
    return { w: sz[0], h: sz[1], colors: Math.min(colors, 12) };
  }

  /* ---------------------------------------------------------------- line */
  var LINE = [
    { lat: [[3, 3]], e: [5, 9] },
    { lat: [[3, 4], [4, 4]], e: [9, 15] },
    { lat: [[4, 4], [4, 5]], e: [15, 21] },
    { lat: [[5, 5], [5, 6]], e: [21, 30] },
    { lat: [[6, 6], [6, 7]], e: [32, 44] }
  ];
  function lineParams(tier, t) {
    var L = LINE[tier], lat = L.lat[Math.min(L.lat.length - 1, Math.floor(t * L.lat.length))];
    return { cols: lat[0], rows: lat[1], edges: Math.round(lerp(L.e[0], L.e[1], t)), diag: tier > 0 || t > 0.4 };
  }

  /* ---------------------------------------------------------------- dots */
  var DOTS = [
    { sz: [[5, 5], [6, 6]], colors: [3, 3], moves: 16, f: 0.55 },
    { sz: [[6, 6], [6, 7]], colors: [4, 4], moves: 18, f: 0.7 },
    { sz: [[7, 7], [7, 7]], colors: [4, 5], moves: 20, f: 0.8 },
    { sz: [[7, 8], [8, 8]], colors: [5, 5], moves: 22, f: 0.9 },
    { sz: [[8, 9], [9, 9]], colors: [5, 6], moves: 24, f: 0.95 }
  ];
  var dotsCache = {};
  function dotsDef(tier, t, seed, idx) {
    var cacheKey = tier + '|' + seed;
    if (dotsCache[cacheKey]) return JSON.parse(dotsCache[cacheKey]);
    var rng = R.make('dotsdef|' + seed), P = DOTS[tier];
    var sz = P.sz[t < 0.5 ? 0 : 1], w = sz[0], h = sz[1], n = w * h;
    var colors = t < 0.5 ? P.colors[0] : P.colors[1];
    var def = { w: w, h: h, colors: colors, moves: P.moves, seed: seed, stones: [], ice: [], anchors: [], goals: [] };
    /* 機關依關卡進度逐一登場；idx 為 null（每日／線上）時依難度隨機 */
    /* 機關登場節奏以「每難度 50 關」為基準；關卡數加倍後把編號換算回同一個尺度 */
    var g = idx == null ? tier * 50 + rng.int(50) : Math.floor(idx / 2);
    var useStone = g >= 55 && rng.next() < (tier >= 4 ? 0.8 : 0.55);
    var useIce = g >= 70 && rng.next() < (tier >= 4 ? 0.75 : 0.6);
    var useAnchor = g >= 105 && rng.next() < (tier >= 4 ? 0.7 : 0.55);
    if (g === 55) useStone = true;
    if (g === 70) useIce = true;
    if (g === 105) useAnchor = true;
    var stoneCols = {};
    if (useStone) {
      /* 左右對稱的石塊，排在中段以下，看起來比較整齊 */
      var pairs = 1 + rng.int(tier >= 3 ? 3 : 2) + (tier >= 4 ? 1 : 0);
      for (var k = 0; k < pairs; k++) {
        var x = rng.int(Math.floor(w / 2)), y = 2 + rng.int(h - 3);
        [y * w + x, y * w + (w - 1 - x)].forEach(function (c) { if (def.stones.indexOf(c) < 0) def.stones.push(c); });
        stoneCols[x] = 1; stoneCols[w - 1 - x] = 1;
      }
    }
    if (useIce) {
      var shape = rng.int(3), cy = h - 1;
      for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
        var c = yy * w + xx, on;
        if (shape === 0) on = yy >= h - 2;                                   // 底部兩排
        else if (shape === 1) on = Math.abs(xx - (w - 1) / 2) + Math.abs(yy - (h - 1) / 2) <= Math.min(w, h) / 3; // 菱形
        else on = (xx + yy) % 3 === 0 && yy >= 1;                             // 斜紋
        if (on && def.stones.indexOf(c) < 0) def.ice.push(c);
      }
      void cy;
    }
    if (useAnchor) {
      var want = 2 + (tier >= 3 ? 1 : 0), cols = [];
      for (xx = 0; xx < w; xx++) if (!stoneCols[xx]) cols.push(xx);
      rng.shuffle(cols);
      for (k = 0; k < want && k < cols.length; k++) def.anchors.push(cols[k]);
    }
    /* 目標顏色：兩到三種 */
    var goalColors = rng.shuffle(Array.from({ length: colors }, function (_, i) { return i; })).slice(0, tier >= 4 ? 4 : tier >= 2 ? 3 : 2);
    var trial = JSON.parse(JSON.stringify(def));
    trial.goals = goalColors.map(function (cc) { return { t: 'c', c: cc, n: 1 }; });
    if (def.ice.length) trial.goals.push({ t: 'ice' });
    if (def.anchors.length) trial.goals.push({ t: 'anchor', n: def.anchors.length });
    var sim = DG.dots.simulate(trial, def.moves);
    /* 冰塊在機器人的步數內清不完就減量 */
    for (var tries = 0; def.ice.length && sim.iceLeft > 0 && tries < 3; tries++) {
      def.ice = def.ice.filter(function (_, i) { return i % 2 === 0; });
      trial.ice = def.ice;
      sim = DG.dots.simulate(trial, def.moves);
    }
    if (sim.iceLeft > 0) def.ice = [];
    def.goals = goalColors.map(function (cc) {
      return { t: 'c', c: cc, n: Math.max(4, Math.round(sim.byColor[cc] * P.f / (def.ice.length || def.anchors.length ? 1.25 : 1))) };
    });
    if (def.ice.length) def.goals.push({ t: 'ice', n: def.ice.length });
    if (def.anchors.length) {
      if (sim.anchors >= def.anchors.length) def.goals.push({ t: 'anchor', n: def.anchors.length });
      else def.anchors = [];
    }
    dotsCache[cacheKey] = JSON.stringify(def);
    return def;
  }

  /* ---------------------------------------------------------------- pix */
  var PIX_DOTS = [[14, 24], [24, 38], [38, 58], [58, 90], [96, 130]];
  /* 第 index 關：每難度 100 關共用 25 張畫（神話沿用困難的 25 張，點數加倍）。
   * 同一張畫在難度內出現 4 次（k / 25 = 0..3），點數隨關卡遞增；奇數次左右鏡像，後半 50 關編號倒著走。 */
  function pixPuzzle(index, tier, t) {
    var arts = DG.pixArt.list, k = index % 100;
    var art = arts[Math.min(tier, 3) * 25 + k % 25];
    var r = PIX_DOTS[tier], target = Math.round(lerp(r[0], r[1], t));
    if (art.dots) target = Math.round(lerp(r[0], r[1], t) * art.dots);
    var p = DG.pix.build(art, target);
    if (Math.floor(k / 25) % 2 === 1) {
      p.flip = true;
      p.dots = p.dots.map(function (d) { return [Math.round((100 - d[0]) * 100) / 100, d[1]]; });
    }
    if (k >= 50) {
      /* 後半 50 關：編號倒著走，同一張畫會是不一樣的題目 */
      var N = p.dots.length;
      p.dots = p.dots.slice().reverse();
      p.strokes = p.strokes.map(function (st) { return { from: N - 1 - st.to, to: N - 1 - st.from, closed: st.closed }; }).reverse();
    }
    return p;
  }

  /* ---------------------------------------------------------------- 對外 */

  function make(type, tier, t, seed, idx) {
    var rng = R.make('param|' + type + '|' + seed);
    var p;
    if (type === 'flow') { var fp = flowParams(tier, t, rng); fp.seed = seed; p = DG.flow.generate(fp); }
    else if (type === 'line') { var lp = lineParams(tier, t); lp.seed = seed; p = DG.line.generate(lp); }
    else if (type === 'dots') p = { type: 'dots', def: dotsDef(tier, t, seed, idx) };
    else throw new Error('unknown type');
    p.tier = tier;
    return p;
  }

  /** 闖關第 idx 關（0 起算） */
  function get(type, idx) {
    var tier = tierOf(type, idx), pt = perTier(type), t = (idx % pt) / (pt - 1);
    var p;
    if (type === 'pix') p = pixPuzzle(idx, tier, t);
    else p = make(type, tier, t, type + '-L' + idx, idx);
    p.tier = tier; p.idx = idx;
    return p;
  }

  /** 指定難度、種子的一題（每日挑戰與線上競速） */
  function custom(type, tier, seed) {
    var rng = R.make('custom|' + type + '|' + seed), t = 0.3 + rng.next() * 0.6;
    if (type === 'pix') {
      var pt = perTier('pix'), idx = tier * pt + rng.int(pt);
      var p = pixPuzzle(idx, tier, t); p.tier = tier; p.idx = idx; return p;
    }
    return make(type, tier, t, type + '-S' + seed, null);
  }

  function daily(type, date) { return custom(type, 2, 'daily-' + date); }

  function puzzleId(p) { return p.type + ':' + (p.idx != null ? p.idx : '') ; }

  DG.levels = { TYPES: TYPES, COUNT: COUNT, TIERS: TIERS, perTier: perTier, tierOf: tierOf, get: get, custom: custom, daily: daily, puzzleId: puzzleId };
  if (isNode) module.exports = DG.levels;
}(typeof window !== 'undefined' ? window : globalThis));
