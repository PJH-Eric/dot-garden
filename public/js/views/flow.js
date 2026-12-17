/* views/flow.js — 花徑相連的盤面（SVG） */
(function (w) {
  'use strict';
  var K = w.ViewKit, F = w.DG.flow, S = 10;

  function mount(host, p, opts) {
    opts = opts || {};
    var W = p.w, H = p.h, n = W * H, k = p.ends.length;
    var root = K.svg('svg', { class: 'board-svg flow', viewBox: '0 0 ' + W * S + ' ' + H * S, role: 'application', 'aria-roledescription': 'puzzle', tabindex: '0' });
    host.appendChild(root);
    var gBg = K.svg('g', null, root), gTint = K.svg('g', null, root), gPipe = K.svg('g', null, root), gEnd = K.svg('g', null, root), gCur = K.svg('g', null, root);
    for (var i = 0; i < n; i++) {
      K.svg('rect', { x: (i % W) * S + 0.4, y: Math.floor(i / W) * S + 0.4, width: S - 0.8, height: S - 0.8, rx: 1.6, class: 'cell' }, gBg);
    }
    var paths = [], base = null, cur = -1, undo = [], locked = false, hints = 0, cursor = p.ends[0] ? p.ends[0][0] : 0, penDown = false, lastStatus = null;
    for (i = 0; i < k; i++) paths.push([]);
    var zoom = K.zoomer(root, [0, 0, W * S, H * S]);

    function cellAt(x, y) {
      var q = K.toLocal(root, x, y), cx = Math.floor(q.x / S), cy = Math.floor(q.y / S);
      if (cx < 0 || cy < 0 || cx >= W || cy >= H) return -1;
      return cy * W + cx;
    }
    function center(c) { return [(c % W) * S + S / 2, Math.floor(c / W) * S + S / 2]; }
    function owner(cell) { for (var c = 0; c < k; c++) if (paths[c].indexOf(cell) >= 0) return c; return -1; }
    function complete(c) {
      var s = paths[c], e = p.ends[c];
      return s.length >= 2 && ((s[0] === e[0] && s[s.length - 1] === e[1]) || (s[0] === e[1] && s[s.length - 1] === e[0]));
    }

    function render() {
      gTint.innerHTML = ''; gPipe.innerHTML = ''; gEnd.innerHTML = ''; gCur.innerHTML = '';
      for (var c = 0; c < k; c++) {
        var s = paths[c], done = complete(c);
        s.forEach(function (cell) {
          K.svg('rect', { x: (cell % W) * S + 0.4, y: Math.floor(cell / W) * S + 0.4, width: S - 0.8, height: S - 0.8, rx: 1.6, fill: K.LIGHT[c], class: 'tint' }, gTint);
        });
        if (s.length >= 2) {
          K.svg('polyline', { points: s.map(function (x) { return center(x).join(','); }).join(' '), fill: 'none', stroke: K.COLORS[c], 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'pipe' + (done ? ' done' : '') }, gPipe);
        }
        p.ends[c].forEach(function (e) {
          var ct = center(e);
          if (done) K.svg('circle', { cx: ct[0], cy: ct[1], r: 4.4, fill: 'none', stroke: K.COLORS[c], 'stroke-width': 0.7, opacity: 0.55, class: 'halo' }, gEnd);
          K.svg('circle', { cx: ct[0], cy: ct[1], r: 3.5, fill: K.COLORS[c], class: 'end' }, gEnd);
          if (w.Store.settings.shapes && !done) K.symbol(c, ct[0], ct[1], 5.2, gEnd);
          /* 完成後兩端換成白色勾：灰階下也看得出這一組已連好 */
          if (done) K.svg('path', { d: 'M' + (ct[0] - 1.7) + ' ' + (ct[1] + 0.1) + 'L' + (ct[0] - 0.4) + ' ' + (ct[1] + 1.4) + 'L' + (ct[0] + 1.8) + ' ' + (ct[1] - 1.4), fill: 'none', stroke: '#fff', 'stroke-width': 0.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'end-check' }, gEnd);
        });
      }
      /* 拖曳時預亮下一步可走的格子；倒數第二格標成「原路折返」 */
      if (cur >= 0 && paths[cur].length) {
        var hs = paths[cur], hd = hs[hs.length - 1], hx = hd % W, hy = Math.floor(hd / W);
        if (!complete(cur)) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var nx = hx + d[0], ny = hy + d[1];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
          var nc = ny * W + nx, ec2 = F.endColor(p, nc);
          if (hs.indexOf(nc) >= 0 || (ec2 >= 0 && ec2 !== cur)) return;
          K.svg('rect', { x: nx * S + 1.2, y: ny * S + 1.2, width: S - 2.4, height: S - 2.4, rx: 2, class: 'next-cell', stroke: K.COLORS[cur] }, gCur);
        });
        if (hs.length >= 2) { var bc = center(hs[hs.length - 2]); K.svg('circle', { cx: bc[0], cy: bc[1], r: 2.2, class: 'back-mark' }, gCur); }
      }
      if (root.classList.contains('kbd')) {
        var ct = center(cursor);
        K.svg('rect', { x: ct[0] - S / 2 + 0.3, y: ct[1] - S / 2 + 0.3, width: S - 0.6, height: S - 0.6, rx: 2, class: 'cursor' + (penDown ? ' down' : '') }, gCur);
      }
      emit();
    }

    function status() {
      var r = F.check(p, paths);
      return { connected: r.connected || 0, pairs: k, filled: r.filled || 0, total: n, ok: !!r.ok };
    }
    function emit() {
      var st = status();
      var key = JSON.stringify(st);
      if (key === lastStatus) return;
      lastStatus = key;
      if (opts.onChange) opts.onChange(st);
    }

    function startAt(cell) {
      if (cell < 0 || locked) return false;
      var ec = F.endColor(p, cell);
      var before = paths.map(function (s) { return s.slice(); });
      base = paths.map(function (s) { return s.slice(); });
      if (ec >= 0) { cur = ec; paths[ec] = [cell]; }
      else {
        var o = owner(cell);
        if (o < 0) { base = null; return false; }
        cur = o; paths[o] = paths[o].slice(0, paths[o].indexOf(cell) + 1);
      }
      base[cur] = [];
      undo.push(before);
      w.Sound.play('tap');
      render();
      return true;
    }

    function recut() {
      var set = {};
      paths[cur].forEach(function (x) { set[x] = 1; });
      for (var c = 0; c < k; c++) {
        if (c === cur) continue;
        var s = base[c], cut = s.length;
        for (var i2 = 0; i2 < s.length; i2++) if (set[s[i2]]) { cut = i2; break; }
        paths[c] = s.slice(0, cut);
      }
    }

    function stepTo(cell) {
      var s = paths[cur], last = s[s.length - 1];
      if (cell === last) return;
      if (s.length >= 2 && cell === s[s.length - 2]) { s.pop(); recut(); w.Sound.play('back'); return; }
      var idx = s.indexOf(cell);
      if (idx >= 0) { paths[cur] = s.slice(0, idx + 1); recut(); return; }
      if (!F.adjacent(last, cell, W)) return;
      if (complete(cur)) return;
      var ec = F.endColor(p, cell);
      if (ec >= 0 && ec !== cur) return;
      s.push(cell);
      recut();
      if (complete(cur)) { w.Sound.play('link'); w.Sound.buzz(15); } else w.Sound.play('step', s.length);
    }

    function moveTo(cell) {
      if (cur < 0 || cell < 0) return;
      /* 拖太快跳格時，沿直線補上中間的格子 */
      var guard = 0;
      while (paths[cur].length && paths[cur][paths[cur].length - 1] !== cell && guard++ < 30) {
        var last = paths[cur][paths[cur].length - 1];
        if (F.adjacent(last, cell, W) || paths[cur].indexOf(cell) >= 0) { stepTo(cell); break; }
        var lx = last % W, ly = Math.floor(last / W), tx = cell % W, ty = Math.floor(cell / W);
        var nx = lx + Math.sign(tx - lx), ny = ly;
        if (Math.abs(tx - lx) < Math.abs(ty - ly)) { nx = lx; ny = ly + Math.sign(ty - ly); }
        var before = paths[cur].length;
        stepTo(ny * W + nx);
        if (paths[cur].length === before) break;
      }
      render();
    }

    function finish() {
      if (cur < 0) return;
      if (undo.length && JSON.stringify(undo[undo.length - 1]) === JSON.stringify(paths)) undo.pop();
      resetStroke();
      render();
      if (status().ok) win();
    }

    function win() {
      locked = true;
      root.classList.add('won');
      if (opts.onWin) opts.onWin({ hints: hints });
    }

    function resetStroke() {
      cur = -1; base = null; penDown = false;
    }

    /* ---- 指標事件 ---- */
    var activeId = null, dragStart = -1;
    function cancelDrag() {
      if (activeId == null) return;
      activeId = null; dragStart = -1;
      if (cur >= 0) { paths = undo.pop(); resetStroke(); render(); }
    }

    root.addEventListener('pointerdown', function (e) {
      if (zoom.onDown(e)) { cancelDrag(); return; }
      if (activeId != null || locked || e.button !== 0) return;
      var cell = cellAt(e.clientX, e.clientY);
      if (cell < 0 || (F.endColor(p, cell) < 0 && owner(cell) < 0)) return;
      if (penDown) finish();
      root.classList.remove('kbd');
      root.focus({ preventScroll: true });
      activeId = e.pointerId; dragStart = cell;
      root.setPointerCapture(e.pointerId);
      e.preventDefault();
      render();
    });
    root.addEventListener('pointermove', function (e) {
      if (zoom.onMove(e)) return;
      if (e.pointerId !== activeId || locked) return;
      var cell = cellAt(e.clientX, e.clientY);
      if (cell < 0 || cell === dragStart) return;
      // 點一下只取得焦點，跨到下一格才開始改線。
      if (dragStart >= 0) { startAt(dragStart); dragStart = -1; }
      moveTo(cell);
    });
    root.addEventListener('pointerup', function (e) {
      zoom.onUp(e);
      if (e.pointerId !== activeId) return;
      activeId = null; dragStart = -1;
      finish();
    });
    root.addEventListener('pointercancel', function (e) {
      zoom.onUp(e);
      if (e.pointerId === activeId) cancelDrag();
    });

    /* ---- 鍵盤 ---- */
    function key(e) {
      if (locked || activeId != null) return false;
      // Tab／Shift+Tab：游標跳到下一個／上一個還沒連好的端點
      if (e.key === 'Tab') {
        var list = [];
        for (var c = 0; c < k; c++) if (!complete(c)) list.push(p.ends[c][0], p.ends[c][1]);
        if (!list.length) return false;
        var at = list.indexOf(cursor), stp = e.shiftKey ? -1 : 1;
        if (penDown) finish();
        cursor = list[at < 0 ? (stp > 0 ? 0 : list.length - 1) : (at + stp + list.length) % list.length];
        root.classList.add('kbd'); render();
        return true;
      }
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) {
        root.classList.add('kbd');
        var x = cursor % W + d[0], y = Math.floor(cursor / W) + d[1];
        if (x < 0 || y < 0 || x >= W || y >= H) return true;
        cursor = y * W + x;
        if (penDown) {
          moveTo(cursor);
          if (status().ok) finish();
        } else render();
        return true;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (e.repeat) return true;
        root.classList.add('kbd');
        if (penDown) finish();
        else { penDown = startAt(cursor); render(); }
        return true;
      }
      return false;
    }

    var api = {
      root: root,
      key: key,
      zoom: zoom,
      undo: function () {
        if (locked || activeId != null || !undo.length) return false;
        paths = undo.pop();
        resetStroke();
        render(); return true;
      },
      restart: function () {
        activeId = null; dragStart = -1;
        resetStroke();
        paths = paths.map(function () { return []; }); undo = []; locked = false; hints = 0; root.classList.remove('won'); render();
      },
      hint: function () {
        if (locked || activeId != null) return false;
        if (penDown) finish();
        var sol = p.solution, best = -1;
        for (var c = 0; c < k; c++) {
          /* solution 的顏色順序與 ends 一致 */
          var sc = sol[c];
          var same = paths[c].length === sc.length && (paths[c].join() === sc.join() || paths[c].join() === sc.slice().reverse().join());
          if (!same) { best = c; break; }
        }
        if (best < 0) return false;
        undo.push(paths.map(function (s) { return s.slice(); }));
        base = paths.map(function (s) { return s.slice(); });
        cur = best; paths[best] = sol[best].slice(); recut(); cur = -1; base = null;
        hints++;
        if (paths[best].indexOf(cursor) >= 0) {
          for (var next = 0; next < k; next++) {
            if (!complete(next)) { cursor = p.ends[next][0]; break; }
          }
        }
        render();
        if (status().ok) win();
        return true;
      },
      setLocked: function (b) { locked = b; if (b) cancelDrag(); },
      progress: function () { var st = status(); return Math.min(0.99, (st.connected / st.pairs) * 0.5 + (st.filled / st.total) * 0.5) * (st.ok ? 1 / 0.99 : 1); },
      solution: function () { return paths.map(function (s) { return s.slice(); }); },
      refresh: render,
      destroy: function () { root.remove(); }
    };
    render();
    return api;
  }

  w.Views.flow = { mount: mount };
}(window));
