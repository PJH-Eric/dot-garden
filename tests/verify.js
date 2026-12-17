/* tests/verify.js — 規則核心測試：每一關都要可解、可重現 */
'use strict';
const assert = require('assert');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const L = require('../public/js/rules/levels.js');
const { flow, line, dots, pix, pixArt, rng } = globalThis.DG;
let n = 0;
function ok(name, fn) { fn(); n++; if (process.env.V) console.log('✓', name); }

ok('插畫剛好 100 張且 id 不重複', () => {
  assert.strictEqual(pixArt.list.length, 100);
  assert.strictEqual(new Set(pixArt.list.map(a => a.id)).size, 100);
  assert.deepStrictEqual(L.COUNT, { flow: 500, dots: 500, line: 500, pix: 500 });
  assert.strictEqual(L.TIERS, 5);
});

ok('花徑相連 500 關都有解且填滿', () => {
  for (let i = 0; i < L.COUNT.flow; i++) {
    const p = L.get('flow', i);
    assert(p, 'flow ' + i);
    const r = flow.check(p, p.solution);
    assert(r.ok, 'flow ' + i + ' ' + JSON.stringify(r));
    assert(p.ends.every(e => e[0] !== e[1]));
    p.solution.forEach(s => assert(s.length >= 3));
  }
});

ok('花徑相連：交叉、缺格、接錯色都判失敗', () => {
  const p = L.get('flow', 10);
  const s = p.solution.map(x => x.slice());
  assert(!flow.check(p, s.map((x, i) => i === 0 ? x.slice(0, -1) : x)).ok, '少一格');
  const t = s.map(x => x.slice()); t[0] = t[0].concat([t[1][1]]);
  assert(!flow.check(p, t).ok, '重疊');
  assert(!flow.check(p, [[0, 2]].concat(s.slice(1))).ok, '跳格');
});

ok('花徑相連：點端點可取消並復原，鍵盤補完最後一格就結算', () => {
  const handlers = {};
  const classes = new Set();
  const root = {
    classList: { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x) },
    addEventListener: (event, handler) => { handlers[event] = handler; },
    focus() {},
    setPointerCapture() {}
  };
  const window = {
    DG: { flow },
    Views: {},
    Store: { settings: {} },
    Sound: { play() {}, buzz() {} },
    ViewKit: {
      svg: tag => tag === 'svg' ? root : {},
      toLocal: (_, x, y) => ({ x, y }),
      zoomer: () => ({ onDown: () => false, onMove: () => false, onUp() {} }),
      COLORS: ['red', 'blue'],
      LIGHT: ['pink', 'lightblue']
    }
  };
  const source = readFileSync(require.resolve('../public/js/views/flow.js'), 'utf8');
  runInNewContext(source, { window });
  const p = { w: 3, h: 2, ends: [[0, 2], [3, 5]], solution: [[0, 1, 2], [3, 4, 5]] };
  const wins = [];
  const view = window.Views.flow.mount({ appendChild() {} }, p, { onWin: info => wins.push(info.hints) });
  assert(view.hint());
  const before = JSON.stringify(view.solution());
  function tap(clientX) {
    const pointer = { button: 0, pointerId: 1, clientX, clientY: 5, preventDefault() {} };
    handlers.pointerdown(pointer);
    handlers.pointerup(pointer);
  }
  tap(15);
  assert.strictEqual(JSON.stringify(view.solution()), before);
  for (const endpoint of [5, 25]) {
    tap(endpoint);
    assert.strictEqual(view.solution()[0].length, 0);
    assert(view.undo());
    assert.strictEqual(JSON.stringify(view.solution()), before);
  }
  view.key({ key: ' ' });
  view.key({ key: 'ArrowRight' });
  assert.strictEqual(wins.length, 0);
  view.key({ key: 'ArrowRight' });
  assert.deepStrictEqual(wins, [1]);
  assert.strictEqual(view.key({ key: ' ' }), false);
});

ok('一筆繞園 500 關都有解；重複走線判失敗；提示能接續', () => {
  for (let i = 0; i < L.COUNT.line; i++) {
    const p = L.get('line', i);
    assert(line.check(p, p.solution).ok, 'line ' + i);
    const half = p.solution.slice(0, Math.ceil(p.solution.length / 2));
    const h = line.hint(p, half);
    assert(h.next != null || h.done, 'hint ' + i);
    /* 跟著提示走一定走得完 */
    const seq = half.slice();
    for (let k = 0; k < 100; k++) { const hh = line.hint(p, seq); if (hh.done) break; assert(hh.next != null, 'stuck ' + i); seq.push(hh.next); }
    assert(line.check(p, seq).ok, 'hint path ' + i);
  }
  const p = L.get('line', 3);
  const bad = p.solution.concat([p.solution[p.solution.length - 2]]);
  assert(!line.check(p, bad).ok);
});

ok('點點消消 500 關可產生、目標合理、重播一致', () => {
  for (let i = 0; i < L.COUNT.dots; i++) {
    const p = L.get('dots', i), d = p.def;
    assert(d.goals.length >= 2, 'goals ' + i);
    d.goals.forEach(g => assert(g.n >= 1, 'n ' + i));
    const st = dots.create(d);
    assert(dots.hasMove(st));
    /* 機器人實際玩看看，至少要能完成一部分 */
    const moves = [];
    const s2 = dots.create(d);
    while (!s2.over) { const m = dots.bestMove(s2); moves.push(m); assert(dots.apply(s2, m).ok); }
    const r = dots.replay(d, moves);
    assert(r.ok && r.st.score === s2.score && r.st.won === s2.won, 'replay ' + i);
  }
});

ok('點點消消：正方形會清掉全部同色', () => {
  const d = { w: 4, h: 4, colors: 3, moves: 5, seed: 'sq', goals: [{ t: 'c', c: 0, n: 99 }] };
  const st = dots.create(d);
  [0, 1, 4, 5].forEach(i => { st.cells[i] = { k: 'dot', c: 0 }; });
  st.cells[10] = { k: 'dot', c: 0 };
  const total = st.cells.filter(c => c.k === 'dot' && c.c === 0).length;
  const r = dots.apply(st, [0, 1, 5, 4, 0]);
  assert(r.ok && r.loop && r.cleared.length === total);
  assert(!dots.validMove(dots.create(d), [0, 1, 0]).ok, '折返不算正方形');
});

ok('點點消消：下墜物落地、冰塊碎掉', () => {
  const d = { w: 3, h: 3, colors: 2, moves: 9, seed: 'a', anchors: [1], ice: [7], goals: [{ t: 'anchor', n: 1 }, { t: 'ice', n: 1 }] };
  const st = dots.create(d);
  st.cells[4] = { k: 'dot', c: 0 }; st.cells[7] = { k: 'dot', c: 0 };
  const r = dots.apply(st, [4, 7]);
  assert(r.ok);
  assert.strictEqual(st.anchorsOut, 1);
  assert.strictEqual(st.iceLeft, 0);
  assert(st.won);
});

ok('點點成畫 500 關點數隨難度增加', () => {
  const avg = [0, 0, 0, 0, 0];
  for (let i = 0; i < L.COUNT.pix; i++) {
    const p = L.get('pix', i);
    assert(p.dots.length >= 10, 'pix ' + i);
    assert(pix.check(p, p.dots.map((_, k) => k)).ok);
    avg[p.tier] += p.dots.length / 100;
  }
  assert(avg[0] < avg[1] && avg[1] < avg[2] && avg[2] < avg[3] && avg[3] < avg[4], JSON.stringify(avg));
  const p = L.get('pix', 0);
  assert(!pix.check(p, [0, 2]).ok);
});

ok('每難度 100 關：點點成畫沒有重複關卡、鏡像關卡點座標對稱、點點消消機關不提早登場', () => {
  assert.strictEqual(L.perTier('flow'), 100);
  for (let tier = 0; tier < 5; tier++) {
    const seen = new Set();
    for (let k = 0; k < 100; k++) {
      const p = L.get('pix', tier * 100 + k);
      seen.add(p.art + '|' + p.dots.length + '|' + !!p.flip + '|' + p.dots[0].join(','));
      assert.strictEqual(p.tier, tier);
      assert.strictEqual(!!p.flip, Math.floor(k / 25) % 2 === 1, 'flip pix ' + (tier * 100 + k));
    }
    assert.strictEqual(seen.size, 100, '難度 ' + tier + ' 有重複的點點成畫關卡');
  }
  // 機關節奏：最低難度前 100 關（換算 g<50）不應出現石塊／冰塊／種子
  for (let i = 0; i < 100; i++) {
    const d = L.get('dots', i).def;
    assert(!d.stones.length && !d.ice.length && !d.anchors.length, '點點消消第 ' + i + ' 關機關提早登場');
  }
});

ok('每日挑戰與線上題目：同種子同題，不同種子不同題', () => {
  for (const t of L.TYPES) {
    const a = JSON.stringify(L.daily(t, '2026-12-08')), b = JSON.stringify(L.daily(t, '2026-12-08'));
    assert.strictEqual(a, b, t);
    if (t !== 'pix') assert.notStrictEqual(a, JSON.stringify(L.daily(t, '2026-12-09')), t);
    for (let tier = 0; tier < 5; tier++) assert(L.custom(t, tier, 'x' + tier));
  }
  assert.strictEqual(rng.taipeiDate(Date.UTC(2026, 11, 8, 16, 30)), '2026-12-09');
});

ok('單機隨機：四種玩法 × 五段難度 × 多組種子都有解、同種子可重現、不同種子換題', () => {
  for (const t of L.TYPES) {
    for (let tier = 0; tier < 5; tier++) {
      const seen = new Set();
      for (let k = 0; k < 24; k++) {
        const seed = 'rand-' + k + '-' + tier;
        const p = L.custom(t, tier, seed);
        assert.strictEqual(p.tier, tier, t + ' tier ' + tier);
        assert.strictEqual(JSON.stringify(p), JSON.stringify(L.custom(t, tier, seed)), t + ' 同種子要同題');
        seen.add(JSON.stringify(p));
        if (t === 'flow') assert(flow.check(p, p.solution).ok, 'flow ' + seed);
        else if (t === 'line') assert(line.check(p, p.solution).ok, 'line ' + seed);
        else if (t === 'pix') assert(pix.check(p, p.dots.map((_, i) => i)).ok, 'pix ' + seed);
        else {
          const d = p.def, st = dots.create(d);
          assert(d.goals.length >= 2 && dots.hasMove(st), 'dots ' + seed);
          const moves = [];
          while (!st.over) { const m = dots.bestMove(st); moves.push(m); assert(dots.apply(st, m).ok); }
          assert(dots.replay(d, moves).ok, 'dots replay ' + seed);
        }
      }
      if (t !== 'pix') assert(seen.size > 12, t + ' tier ' + tier + ' 隨機題要有變化（' + seen.size + '）');
    }
  }
});

ok('HUD 標題：單機關號獨立成不可縮的區塊，窄螢幕只縮短遊戲名稱', () => {
  const fs = require('fs'), path = require('path');
  const app = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', 'style.css'), 'utf8');
  assert.ok(app.includes('function paintHudTitle') && app.includes("'ht-n'") && !app.includes("$('#play-title').textContent = hudTitle("));
  assert.ok(/\.ht-n \{ flex: none;/.test(css) && /\.ht-type \{ min-width: 0;/.test(css));
});

console.log('規則測試全部通過（' + n + ' 組）');
