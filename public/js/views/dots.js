/* views/dots.js — 點點消消的盤面（SVG＋落下動畫） */
(function (w) {
  'use strict';
  var K = w.ViewKit, D = w.DG.dots, S = 10;

  function mount(host, p, opts) {
    opts = opts || {};
    var def = p.def, st = D.create(def), W = st.w, H = st.h;
    var root = K.svg('svg', { class: 'board-svg dots', viewBox: '0 0 ' + W * S + ' ' + H * S, role: 'application', 'aria-roledescription': 'puzzle', tabindex: '0' });
    host.appendChild(root);
    var gBg = K.svg('g', null, root), gIce = K.svg('g', null, root), gLine = K.svg('g', null, root), gPiece = K.svg('g', null, root), gFx = K.svg('g', null, root), gCur = K.svg('g', null, root);
    for (var i = 0; i < W * H; i++) K.svg('circle', { cx: (i % W) * S + S / 2, cy: Math.floor(i / W) * S + S / 2, r: 0.7, class: 'grid-dot' }, gBg);
    var path = [], loop = false, moves = [], locked = false, hints = 0, cursor = Math.floor(H / 2) * W + Math.floor(W / 2), penDown = false, hintPath = null;
    var zoom = K.zoomer(root, [0, 0, W * S, H * S]);
    var reduce = function () { return w.Store.settings.motion; };

    function center(c) { return [(c % W) * S + S / 2, Math.floor(c / W) * S + S / 2]; }
    function cellAt(x, y, strict) {
      var q = K.toLocal(root, x, y), cx = Math.floor(q.x / S), cy = Math.floor(q.y / S);
      if (cx < 0 || cy < 0 || cx >= W || cy >= H) return -1;
      if (strict) { var ct = center(cy * W + cx); if (Math.hypot(q.x - ct[0], q.y - ct[1]) > S * 0.46) return -1; }
      return cy * W + cx;
    }

    function drawPiece(cell, c, from, isNew) {
      var ct = center(c);
      var g = K.svg('g', { class: 'piece' + (isNew ? ' new' : '') }, gPiece);
      if (cell.k === 'dot') {
        var inPath = path.indexOf(c) >= 0, r = inPath ? 3.4 : 2.9;
        if (loop && cell.c === st.cells[path[0]].c) r = 3.4;
        K.svg('circle', { cx: 0, cy: 0, r: r, fill: K.COLORS[cell.c], class: 'dot' + (inPath ? ' on' : '') }, g);
        if (w.Store.settings.shapes) K.symbol(cell.c, 0, 0, r, g);
      } else if (cell.k === 'anchor') {
        K.svg('path', { d: 'M0 -3.6C2.6 -3.6 3.4 -0.6 3.4 0.8C3.4 3 1.8 4 0 4C-1.8 4 -3.4 3 -3.4 0.8C-3.4 -0.6 -2.6 -3.6 0 -3.6Z', class: 'seed' }, g);
        K.svg('path', { d: 'M0 -3.4C0 -5 1 -6 2.6 -6.2C2.6 -4.6 1.6 -3.6 0 -3.4Z', class: 'sprout' }, g);
        K.svg('path', { d: 'M-1.2 0.6L0 2L1.2 0.6', class: 'seed-arrow' }, g);
      } else if (cell.k === 'stone') {
        K.svg('rect', { x: -4.3, y: -4.3, width: 8.6, height: 8.6, rx: 2.2, class: 'stone' }, g);
        K.svg('path', { d: 'M-2.4 -1.6Q0 -2.6 2 -1M-1 1.8Q1 1.2 2.6 2.2', class: 'stone-line' }, g);
      }
      var fx = ct[0], fy = from == null ? ct[1] : from;
      g.style.transform = 'translate(' + fx + 'px,' + fy + 'px)';
      if (from != null && from !== ct[1] && !reduce()) {
        var dist = Math.abs(ct[1] - from);
        g.style.transition = 'none';
        w.requestAnimationFrame(function () {
          w.requestAnimationFrame(function () {
            g.style.transition = 'transform ' + Math.min(0.5, 0.16 + dist / 160) + 's cubic-bezier(.3,1.3,.6,1)';
            g.style.transform = 'translate(' + ct[0] + 'px,' + ct[1] + 'px)';
          });
        });
      } else g.style.transform = 'translate(' + ct[0] + 'px,' + ct[1] + 'px)';
    }

    function render(prevPos, spawnRank) {
      gIce.innerHTML = ''; gPiece.innerHTML = ''; gLine.innerHTML = ''; gCur.innerHTML = '';
      st.ice.forEach(function (v, c) {
        if (!v) return;
        var ct = center(c);
        K.svg('rect', { x: ct[0] - 4.6, y: ct[1] - 4.6, width: 9.2, height: 9.2, rx: 2, class: 'ice' }, gIce);
        K.svg('path', { d: 'M' + (ct[0] - 3) + ' ' + (ct[1] - 1) + 'l2 -2M' + (ct[0] + 1) + ' ' + (ct[1] + 3) + 'l2.4 -2.4', class: 'ice-glint' }, gIce);
      });
      st.cells.forEach(function (cell, c) {
        if (!cell) return;
        var from = null;
        if (prevPos) {
          if (prevPos.has(cell)) { var pc = prevPos.get(cell); from = center(pc)[1]; }
          else from = -S * (spawnRank[c] || 1) + S / 2;
        }
        drawPiece(cell, c, from, prevPos && !prevPos.has(cell));
      });
      if (path.length) {
        var col = K.COLORS[st.cells[path[0]].c];
        var pts = path.map(function (x) { return center(x).join(','); });
        K.svg('polyline', { points: pts.join(' '), fill: 'none', stroke: col, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'trail' }, gLine);
        if (loop) root.style.setProperty('--loop', col);
      }
      root.classList.toggle('looping', loop);
      if (hintPath) {
        K.svg('polyline', { points: hintPath.map(function (x) { return center(x).join(','); }).join(' '), fill: 'none', class: 'hint-trail' }, gLine);
      }
      /* 拖曳時預亮下一個可連的同色點（含可圍成方形的點）；倒數第二個點標成「原路折返」 */
      if (path.length && !loop) {
        var hd = path[path.length - 1], pc0 = st.cells[path[0]].c;
        st.cells.forEach(function (cl, c4) {
          if (!cl || cl.k !== 'dot' || cl.c !== pc0 || c4 === hd || !D.adjacent(hd, c4, W)) return;
          if (path.indexOf(c4) >= 0 && !(path.length >= 3 && c4 !== path[path.length - 2] && D.validMove(st, path.concat([c4])).loop)) return;
          if (path.length >= 2 && c4 === path[path.length - 2]) return;
          var nc4 = center(c4);
          K.svg('circle', { cx: nc4[0], cy: nc4[1], r: 4.4, class: 'next-cell', stroke: K.COLORS[pc0] }, gCur);
        });
        if (path.length >= 2) { var bc = center(path[path.length - 2]); K.svg('circle', { cx: bc[0], cy: bc[1], r: 4.4, class: 'back-mark' }, gCur); }
      }
      if (root.classList.contains('kbd')) {
        var ct = center(cursor);
        K.svg('circle', { cx: ct[0], cy: ct[1], r: 4.6, class: 'cursor' + (penDown ? ' down' : '') }, gCur);
      }
      emit();
    }
    function emit() {
      if (opts.onChange) opts.onChange({ movesLeft: st.movesLeft, moves: st.moves, goals: st.goals, score: st.score, colors: st.colors });
    }

    function start(c) {
      if (locked || c < 0) return false;
      var cell = st.cells[c];
      if (!cell || cell.k !== 'dot') return false;
      path = [c]; loop = false; hintPath = null;
      w.Sound.play('step', 0);
      render();
      return true;
    }
    function extend(c) {
      if (!path.length || c < 0 || c === path[path.length - 1]) return;
      if (path.length >= 2 && c === path[path.length - 2]) { path.pop(); loop = false; w.Sound.play('back'); render(); return; }
      if (loop) return;
      var last = path[path.length - 1], cell = st.cells[c], col = st.cells[path[0]].c;
      if (!D.adjacent(last, c, W) || !cell || cell.k !== 'dot' || cell.c !== col) return;
      if (path.indexOf(c) >= 0) {
        if (D.validMove(st, path.concat([c])).loop) { path.push(c); loop = true; w.Sound.play('square'); w.Sound.buzz(20); render(); }
        return;
      }
      path.push(c);
      w.Sound.play('step', path.length - 1);
      render();
    }
    function commit() {
      if (path.length < 2) { path = []; loop = false; render(); return; }
      var mv = path.slice();
      path = []; loop = false;
      var prev = new Map();
      st.cells.forEach(function (cell, i2) { if (cell) prev.set(cell, i2); });
      var r = D.apply(st, mv);
      if (!r.ok) { render(); return; }
      moves.push(mv);
      /* 消除特效 */
      gFx.innerHTML = '';
      if (!reduce()) r.cleared.forEach(function (c) {
        var ct = center(c);
        K.svg('circle', { cx: ct[0], cy: ct[1], r: 3, fill: K.COLORS[r.color], class: 'burst' }, gFx);
      });
      w.setTimeout(function () { gFx.innerHTML = ''; }, 520);
      /* 新補的點：同一欄由下往上排序，決定從多高的地方落下 */
      var rank = {}, per = {};
      for (var y = H - 1; y >= 0; y--) for (var x = 0; x < W; x++) {
        var c2 = y * W + x;
        if (st.cells[c2] && !prev.has(st.cells[c2])) { per[x] = (per[x] || 0) + 1; rank[c2] = per[x]; }
      }
      Object.keys(rank).forEach(function (c3) { var x2 = c3 % W; rank[c3] = per[x2] - rank[c3] + 1; });
      w.Sound.play(r.loop ? 'square' : 'pop', r.cleared.length);
      if (r.loop && opts.onToast) opts.onToast('msg.square');
      if (r.shuffled && opts.onToast) opts.onToast('msg.shuffle');
      render(prev, rank);
      if (st.over) {
        locked = true;
        w.setTimeout(function () {
          if (st.won) { root.classList.add('won'); if (opts.onWin) opts.onWin({ hints: hints, movesLeft: st.movesLeft, moves: st.moves, score: st.score }); }
          else if (opts.onLose) opts.onLose({ score: st.score, progress: D.progress(st) });
        }, reduce() ? 100 : 560);
      }
    }

    var activeId = null, lastPos = null;
    root.addEventListener('pointerdown', function (e) {
      if (zoom.onDown(e)) { path = []; loop = false; activeId = null; render(); return; }
      if (activeId != null) return;
      root.classList.remove('kbd');
      if (start(cellAt(e.clientX, e.clientY))) { lastPos = { x: e.clientX, y: e.clientY }; activeId = e.pointerId; root.setPointerCapture(e.pointerId); e.preventDefault(); }
    });
    root.addEventListener('pointermove', function (e) {
      if (zoom.onMove(e)) return;
      if (e.pointerId !== activeId) return;
      // 快速拖曳：沿上一個位置到目前位置每約 8px 取樣，不漏掉中間的點
      var from = lastPos || { x: e.clientX, y: e.clientY }, n = Math.min(40, Math.max(1, Math.ceil(Math.hypot(e.clientX - from.x, e.clientY - from.y) / 8)));
      for (var k = 1; k <= n; k++) extend(cellAt(from.x + (e.clientX - from.x) * k / n, from.y + (e.clientY - from.y) * k / n, true));
      lastPos = { x: e.clientX, y: e.clientY };
    });
    function up(e) { zoom.onUp(e); if (e.pointerId === activeId) { activeId = null; commit(); } }
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', function (e) { zoom.onUp(e); if (e.pointerId === activeId) { activeId = null; path = []; loop = false; render(); } });

    function key(e) {
      if (locked) return false;
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) {
        root.classList.add('kbd');
        var x = cursor % W + d[0], y = Math.floor(cursor / W) + d[1];
        if (x < 0 || y < 0 || x >= W || y >= H) return true;
        cursor = y * W + x;
        if (penDown) extend(cursor); else render();
        return true;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        root.classList.add('kbd');
        if (penDown) { penDown = false; commit(); } else if (start(cursor)) penDown = true;
        render();
        return true;
      }
      if (e.key === 'Escape' && penDown) { penDown = false; path = []; loop = false; render(); return true; }
      return false;
    }

    var api = {
      root: root, key: key, zoom: zoom,
      undo: function () { return false; },
      restart: function () { st = D.create(def); moves = []; path = []; loop = false; locked = false; hints = 0; hintPath = null; root.classList.remove('won'); render(); },
      hint: function () {
        if (locked) return false;
        var mv = D.bestMove(st);
        if (!mv) return false;
        hints++; hintPath = mv; render();
        w.setTimeout(function () { if (hintPath === mv) { hintPath = null; render(); } }, 2600);
        return true;
      },
      setLocked: function (b) { locked = b; },
      progress: function () { return D.progress(st); },
      solution: function () { return moves.map(function (m) { return m.slice(); }); },
      state: function () { return st; },
      refresh: function () { render(); },
      destroy: function () { root.remove(); }
    };
    render();
    return api;
  }

  w.Views.dots = { mount: mount };
}(window));
