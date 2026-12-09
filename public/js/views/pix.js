/* views/pix.js — 點點成畫的盤面 */
(function (w) {
  'use strict';
  var K = w.ViewKit, X = w.DG.pix;

  function mount(host, p, opts) {
    opts = opts || {};
    var art = w.DG.pixArt.byId(p.art), N = p.dots.length;
    var xs = p.dots.map(function (d) { return d[0]; }), ys = p.dots.map(function (d) { return d[1]; });
    var x0 = Math.max(-6, Math.min.apply(null, xs) - 7), x1 = Math.min(106, Math.max.apply(null, xs) + 7);
    var y0 = Math.max(-6, Math.min.apply(null, ys) - 7), y1 = Math.min(106, Math.max.apply(null, ys) + 7);
    var VB = [x0, y0, x1 - x0, y1 - y0];
    var root = K.svg('svg', { class: 'board-svg pix', viewBox: VB.join(' '), role: 'application', 'aria-roledescription': 'puzzle', tabindex: '0' });
    host.appendChild(root);
    var gArt = K.svg('g', { class: 'art' }, root), gLine = K.svg('g', null, root), gDot = K.svg('g', null, root), gNum = K.svg('g', { class: 'nums' }, root), gCur = K.svg('g', null, root);
    if (p.flip) gArt.setAttribute('transform', 'translate(100 0) scale(-1 1)'); // 鏡像關卡：插畫跟著左右翻轉
    var done = 0, misses = 0, hints = 0, locked = false, showNext = p.tier <= 1, flashNext = false;
    var zoom = K.zoomer(root, VB, { maxZoom: gap < 2.5 ? 6 : 3.2 });

    /* 點越密，點與數字越小（再用縮放看清楚） */
    var gaps = p.dots.map(function (d, i) { var b = 1e9; p.dots.forEach(function (e, j) { if (j !== i) b = Math.min(b, Math.hypot(d[0] - e[0], d[1] - e[1])); }); return b; }).sort(function (a, b) { return a - b; });
    var gap = gaps[Math.floor(gaps.length / 2)] || 4;
    var DOT_R = Math.min(1.15, gap * 0.26), FS = Math.max(1.3, Math.min(2.7, gap * 0.8)), OFF = Math.min(3.1, gap * 0.9 + 0.8);
    /* 數字放在點的外側（遠離所在筆畫的中心），避免壓到線 */
    var labels = p.dots.map(function (d, i) {
      var st = p.strokes.filter(function (s) { return i >= s.from && i <= s.to; })[0];
      var cx = 0, cy = 0, cnt = 0;
      for (var j = st.from; j <= st.to; j++) { cx += p.dots[j][0]; cy += p.dots[j][1]; cnt++; }
      cx /= cnt; cy /= cnt;
      var dx = d[0] - cx, dy = d[1] - cy, L = Math.hypot(dx, dy) || 1;
      return [d[0] + dx / L * OFF, d[1] + dy / L * OFF + FS * 0.33];
    });

    function strokeOf(i) { for (var s = 0; s < p.strokes.length; s++) if (i >= p.strokes[s].from && i <= p.strokes[s].to) return p.strokes[s]; return null; }

    function render() {
      gLine.innerHTML = ''; gDot.innerHTML = ''; gNum.innerHTML = ''; gCur.innerHTML = '';
      var big = w.Store.settings.bigNum, fs = big ? FS * 1.35 : FS;
      for (var i = 1; i < done; i++) {
        if (!X.connects(p, i)) continue;
        K.svg('line', { x1: p.dots[i - 1][0], y1: p.dots[i - 1][1], x2: p.dots[i][0], y2: p.dots[i][1], class: 'seg' }, gLine);
      }
      p.strokes.forEach(function (s) {
        if (s.closed && done > s.to) K.svg('line', { x1: p.dots[s.to][0], y1: p.dots[s.to][1], x2: p.dots[s.from][0], y2: p.dots[s.from][1], class: 'seg' }, gLine);
      });
      if (locked && done >= N) return;
      p.dots.forEach(function (d, i) {
        var cls = 'pd' + (i < done ? ' on' : '') + (i === done ? ' next' : '');
        if (i === done && (showNext || flashNext)) cls += ' glow';
        K.svg('circle', { cx: d[0], cy: d[1], r: i < done ? DOT_R * 0.7 : DOT_R, class: cls }, gDot);
        if (i >= done) {
          var lb = labels[i];
          var t = K.svg('text', { x: lb[0], y: lb[1], 'font-size': fs, class: 'pn' + (i === done ? ' next' : '') + (strokeOf(i).from === i && i > 0 ? ' newstroke' : '') }, gNum);
          t.textContent = String(i + 1);
        }
      });
      if (root.classList.contains('kbd') && done < N) { var c = p.dots[done]; K.svg('circle', { cx: c[0], cy: c[1], r: 3.6, class: 'cursor' }, gCur); }
      if (opts.onChange) opts.onChange({ done: done, total: N });
    }

    function reveal() {
      gArt.innerHTML = '';
      (art.fills || []).forEach(function (f) { K.svg('path', { d: f[0], fill: f[1] }, gArt); });
      var g = K.svg('g', null, gArt); g.innerHTML = art.deco || '';
      root.classList.add('revealed');
    }

    function connect(i) {
      if (i !== done) return false;
      done++;
      w.Sound.play('step', done % 11);
      flashNext = false;
      render();
      if (done >= N) {
        locked = true;
        reveal();
        render();
        w.Sound.buzz(20);
        zoom.setBase([-4, -4, 108, 108]);
        if (opts.onWin) opts.onWin({ hints: hints, misses: misses });
      }
      return true;
    }

    function pxPerUnit() { var r = root.getBoundingClientRect(); var vb = root.viewBox.baseVal; return r.width / vb.width; }
    function pick(x, y, px) {
      var q = K.toLocal(root, x, y), rad = px / pxPerUnit(), best = -1, bd = rad;
      for (var i = done; i < N; i++) { var d = Math.hypot(p.dots[i][0] - q.x, p.dots[i][1] - q.y); if (d < bd) { bd = d; best = i; } }
      var dn = done < N ? Math.hypot(p.dots[done][0] - q.x, p.dots[done][1] - q.y) : 1e9;
      return { best: best, nextNear: dn < rad * 1.25 };
    }

    var activeId = null;
    root.addEventListener('pointerdown', function (e) {
      if (zoom.onDown(e)) { activeId = null; return; }
      if (activeId != null || locked) return;
      root.classList.remove('kbd');
      var r = pick(e.clientX, e.clientY, 22);
      if (r.nextNear || r.best === done) { e.preventDefault(); connect(done); activeId = e.pointerId; root.setPointerCapture(e.pointerId); }
      else if (r.best >= 0) {
        misses++; w.Sound.play('error');
        flashNext = true; render();
        if (opts.onToast) opts.onToast('msg.wrong', { n: done + 1 });
      } else { activeId = e.pointerId; }
    });
    root.addEventListener('pointermove', function (e) {
      if (zoom.onMove(e)) return;
      if (e.pointerId !== activeId || locked) return;
      // 快速拖曳可能一次劃過連續幾個點：在範圍內就連續連線（最多 6 個，避免卡死）
      for (var k = 0; k < 6 && !locked; k++) { if (!pick(e.clientX, e.clientY, 14).nextNear || !connect(done)) break; }
    });
    function up(e) { zoom.onUp(e); if (e.pointerId === activeId) activeId = null; }
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);

    function key(e) {
      if (locked) return false;
      if (e.key === ' ' || e.key === 'Enter') { root.classList.add('kbd'); connect(done); render(); return true; }
      if (e.key === '+' || e.key === '=') { zoom.zoomBy(1.25); return true; }
      if (e.key === '-') { zoom.zoomBy(0.8); return true; }
      return false;
    }

    var api = {
      root: root, key: key, zoom: zoom,
      undo: function () { if (locked || !done) return false; done--; render(); return true; },
      restart: function () { done = 0; misses = 0; hints = 0; locked = false; gArt.innerHTML = ''; root.classList.remove('revealed', 'won'); zoom.setBase(VB); render(); },
      hint: function () { if (locked) return false; hints++; flashNext = true; render(); return true; },
      setLocked: function (b) { locked = b; },
      progress: function () { return done / N; },
      solution: function () { var s = []; for (var i = 0; i < done; i++) s.push(i); return s; },
      refresh: render,
      destroy: function () { root.remove(); }
    };
    render();
    return api;
  }

  w.Views.pix = { mount: mount };
}(window));
