/* views/line.js — 一筆繞園的盤面 */
(function (w) {
  'use strict';
  var K = w.ViewKit, L = w.DG.line, S = 20, M = 10;

  function mount(host, p, opts) {
    opts = opts || {};
    var VW = (p.cols - 1) * S + M * 2, VH = (p.rows - 1) * S + M * 2;
    var root = K.svg('svg', { class: 'board-svg line', viewBox: '0 0 ' + VW + ' ' + VH, role: 'application', 'aria-roledescription': 'puzzle', tabindex: '0' });
    host.appendChild(root);
    var gEdge = K.svg('g', null, root), gUsed = K.svg('g', null, root), gHint = K.svg('g', null, root), gPt = K.svg('g', null, root);
    var seq = [], undo = [], locked = false, hints = 0, cursor = 0, hintMark = null, dragging = false;
    var zoom = K.zoomer(root, [0, 0, VW, VH]);
    function pos(i) { return [M + p.points[i][0] * S, M + p.points[i][1] * S]; }
    function nearest(x, y, rad) {
      var q = K.toLocal(root, x, y), best = -1, bd = rad;
      p.points.forEach(function (pt, i) { var c = pos(i), d = Math.hypot(c[0] - q.x, c[1] - q.y); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    var used = {};
    function rebuildUsed() { used = {}; for (var i = 1; i < seq.length; i++) used[L.key(seq[i - 1], seq[i])] = 1; }
    function canGo(a, b) { var k = L.key(a, b); return !used[k] && p.edges.some(function (e) { return L.key(e[0], e[1]) === k; }); }

    function render() {
      gEdge.innerHTML = ''; gUsed.innerHTML = ''; gHint.innerHTML = ''; gPt.innerHTML = '';
      p.edges.forEach(function (e) {
        var a = pos(e[0]), b = pos(e[1]);
        K.svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'edge' + (used[L.key(e[0], e[1])] ? ' gone' : '') }, gEdge);
      });
      for (var i = 1; i < seq.length; i++) {
        var a = pos(seq[i - 1]), b = pos(seq[i]);
        K.svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'used' }, gUsed);
      }
      if (hintMark) {
        if (hintMark.next != null) { var h1 = pos(hintMark.from), h2 = pos(hintMark.next); K.svg('line', { x1: h1[0], y1: h1[1], x2: h2[0], y2: h2[1], class: 'hint-edge' }, gHint); }
        if (hintMark.start != null) { var hs = pos(hintMark.start); K.svg('circle', { cx: hs[0], cy: hs[1], r: 5.4, class: 'hint-ring' }, gHint); }
      }
      root.classList.toggle('dragging', dragging);
      var deg = L.remainingDegree(p, seq), end = seq.length ? seq[seq.length - 1] : -1;
      p.points.forEach(function (pt, i) {
        var c = pos(i), cls = 'pt' + (deg[i] === 0 ? ' spent' : '') + (i === end ? ' head' : '');
        if (end >= 0 && i !== end && canGo(end, i)) cls += ' reach';
        if (dragging && seq.length >= 2 && i === seq[seq.length - 2]) cls += ' backstep';
        K.svg('circle', { cx: c[0], cy: c[1], r: i === end ? 3.6 : 2.8, class: cls }, gPt);
      });
      if (root.classList.contains('kbd')) { var cc = pos(cursor); K.svg('circle', { cx: cc[0], cy: cc[1], r: 5.6, class: 'cursor' }, gPt); }
      if (opts.onChange) opts.onChange({ used: Math.max(0, seq.length - 1), total: p.edges.length });
    }

    function tryVisit(i) {
      if (i < 0 || locked) return false;
      if (!seq.length) { undo.push(seq.slice()); seq = [i]; hintMark = null; w.Sound.play('tap'); render(); return true; }
      var end = seq[seq.length - 1];
      if (i === end) return true;
      if (seq.length >= 2 && i === seq[seq.length - 2] && dragging) { seq.pop(); rebuildUsed(); w.Sound.play('back'); render(); return true; }
      if (canGo(end, i)) {
        undo.push(seq.slice());
        seq.push(i); rebuildUsed(); hintMark = null;
        w.Sound.play('step', seq.length - 2);
        render();
        if (L.check(p, seq).ok) { locked = true; root.classList.add('won'); w.Sound.buzz(20); if (opts.onWin) opts.onWin({ hints: hints }); }
        else if (L.remainingDegree(p, seq)[i] === 0 && opts.onToast) opts.onToast('msg.lineStuck');
        return true;
      }
      return false;
    }

    var activeId = null, startPt = -1, lastPos = null;
    root.addEventListener('pointerdown', function (e) {
      if (zoom.onDown(e)) { activeId = null; dragging = false; return; }
      if (activeId != null || locked) return;
      root.classList.remove('kbd');
      var i = nearest(e.clientX, e.clientY, 8);
      if (i < 0) return;
      e.preventDefault();
      activeId = e.pointerId; root.setPointerCapture(e.pointerId); lastPos = { x: e.clientX, y: e.clientY };
      startPt = i;
      var end = seq.length ? seq[seq.length - 1] : -1;
      if (!seq.length || i === end) { dragging = true; tryVisit(i); }
      else if (!tryVisit(i)) {
        /* 點到別的地方：如果還沒走任何一條線，就改從這裡出發 */
        if (seq.length === 1) { seq = [i]; rebuildUsed(); render(); dragging = true; }
        else { w.Sound.play('error'); root.classList.add('shake'); w.setTimeout(function () { root.classList.remove('shake'); }, 300); }
      } else dragging = true;
    });
    root.addEventListener('pointermove', function (e) {
      if (zoom.onMove(e)) return;
      if (e.pointerId !== activeId || !dragging) return;
      // 快速拖曳：沿上一個位置到目前位置每約 8px 取樣，不漏掉中間的節點
      var from = lastPos || { x: e.clientX, y: e.clientY }, n = Math.min(40, Math.max(1, Math.ceil(Math.hypot(e.clientX - from.x, e.clientY - from.y) / 8)));
      for (var k = 1; k <= n && !locked; k++) {
        var i = nearest(from.x + (e.clientX - from.x) * k / n, from.y + (e.clientY - from.y) * k / n, 5.5);
        if (i >= 0) tryVisit(i);
      }
      lastPos = { x: e.clientX, y: e.clientY };
    });
    function up(e) { zoom.onUp(e); if (e.pointerId === activeId) { activeId = null; dragging = false; render(); } }
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);

    function key(e) {
      if (locked) return false;
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) {
        root.classList.add('kbd');
        /* 往該方向找最近的點 */
        var c = p.points[cursor], best = -1, bd = 1e9;
        p.points.forEach(function (pt, i) {
          var dx = pt[0] - c[0], dy = pt[1] - c[1];
          if (i === cursor || dx * d[0] + dy * d[1] <= 0) return;
          var score = Math.hypot(dx, dy) + Math.abs(d[0] ? dy : dx) * 2;
          if (score < bd) { bd = score; best = i; }
        });
        if (best >= 0) cursor = best;
        render(); return true;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        root.classList.add('kbd');
        if (!tryVisit(cursor)) w.Sound.play('error');
        render(); return true;
      }
      return false;
    }

    var api = {
      root: root, key: key, zoom: zoom,
      undo: function () { if (locked || !undo.length) return false; seq = undo.pop(); rebuildUsed(); hintMark = null; render(); return true; },
      restart: function () { seq = []; undo = []; rebuildUsed(); locked = false; hints = 0; hintMark = null; root.classList.remove('won'); render(); },
      hint: function () {
        if (locked) return false;
        var h = L.hint(p, seq);
        if (h.stuck) { if (opts.onToast) opts.onToast('msg.lineStuck'); hintMark = null; render(); return 'stuck'; }
        if (h.done) return false;
        hints++; hintMark = h; render();
        if (h.start != null && opts.onToast) opts.onToast('msg.lineStart');
        return true;
      },
      setLocked: function (b) { locked = b; },
      progress: function () { return Math.max(0, seq.length - 1) / p.edges.length; },
      solution: function () { return seq.slice(); },
      refresh: render,
      destroy: function () { root.remove(); }
    };
    render();
    return api;
  }

  w.Views.line = { mount: mount };
}(window));
