/* views/common.js — 盤面共用：SVG 建立、座標換算、調色盤＋色彩輔助圖形、雙指縮放 */
(function (w) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent) {
    var el = w.document.createElementNS(NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) el.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(el);
    return el;
  }

  /* 柔和但彼此分得開的 12 色（相鄰色號刻意錯開明度） */
  var COLORS = ['#E07A7A', '#EDB443', '#5FA0D6', '#6FB06C', '#A285D3', '#EE8D55', '#3FA9A0', '#D575AA', '#7F8AA3', '#AEAA3E', '#B67F52', '#4F6FAE'];
  var LIGHT = ['#F6D8D6', '#F8EACB', '#D4E5F4', '#D8EBD5', '#E5DDF3', '#F9DFCF', '#CCE9E5', '#F3D8E8', '#DDE1E9', '#EAE8C8', '#EEDDCF', '#D3DBEC'];

  /** 色彩輔助：每個色號一種白色小圖形 */
  function symbol(c, cx, cy, r, parent) {
    var s = r * 0.5, d;
    switch (c % 12) {
      case 0: return svg('circle', { cx: cx, cy: cy, r: s * 0.55, fill: '#fff' }, parent);
      case 1: d = 'M' + cx + ' ' + (cy - s) + 'L' + (cx + s) + ' ' + (cy + s * 0.8) + 'L' + (cx - s) + ' ' + (cy + s * 0.8) + 'Z'; break;
      case 2: d = 'M' + (cx - s * 0.75) + ' ' + (cy - s * 0.75) + 'h' + s * 1.5 + 'v' + s * 1.5 + 'h' + (-s * 1.5) + 'Z'; break;
      case 3: d = 'M' + cx + ' ' + (cy - s) + 'L' + (cx + s) + ' ' + cy + 'L' + cx + ' ' + (cy + s) + 'L' + (cx - s) + ' ' + cy + 'Z'; break;
      case 4: d = 'M' + (cx - s) + ' ' + cy + 'H' + (cx + s) + 'M' + cx + ' ' + (cy - s) + 'V' + (cy + s); return svg('path', { d: d, stroke: '#fff', 'stroke-width': s * 0.45, 'stroke-linecap': 'round' }, parent);
      case 5: return svg('circle', { cx: cx, cy: cy, r: s * 0.7, fill: 'none', stroke: '#fff', 'stroke-width': s * 0.35 }, parent);
      case 6: d = 'M' + (cx - s * 0.8) + ' ' + (cy - s * 0.8) + 'L' + (cx + s * 0.8) + ' ' + (cy + s * 0.8) + 'M' + (cx + s * 0.8) + ' ' + (cy - s * 0.8) + 'L' + (cx - s * 0.8) + ' ' + (cy + s * 0.8); return svg('path', { d: d, stroke: '#fff', 'stroke-width': s * 0.4, 'stroke-linecap': 'round' }, parent);
      case 7: d = 'M' + cx + ' ' + (cy + s) + 'L' + (cx + s) + ' ' + (cy - s * 0.8) + 'L' + (cx - s) + ' ' + (cy - s * 0.8) + 'Z'; break;
      case 8: d = 'M' + (cx - s) + ' ' + cy + 'H' + (cx + s); return svg('path', { d: d, stroke: '#fff', 'stroke-width': s * 0.5, 'stroke-linecap': 'round' }, parent);
      case 9: d = 'M' + cx + ' ' + (cy - s) + 'V' + (cy + s); return svg('path', { d: d, stroke: '#fff', 'stroke-width': s * 0.5, 'stroke-linecap': 'round' }, parent);
      case 10: return [svg('circle', { cx: cx - s * 0.45, cy: cy, r: s * 0.3, fill: '#fff' }, parent), svg('circle', { cx: cx + s * 0.45, cy: cy, r: s * 0.3, fill: '#fff' }, parent)];
      default: d = 'M' + (cx - s) + ' ' + (cy + s * 0.5) + 'L' + cx + ' ' + (cy - s * 0.5) + 'L' + (cx + s) + ' ' + (cy + s * 0.5);
        return svg('path', { d: d, fill: 'none', stroke: '#fff', 'stroke-width': s * 0.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, parent);
    }
    return svg('path', { d: d, fill: '#fff' }, parent);
  }

  /** 把螢幕座標轉成 SVG 使用者座標 */
  function toLocal(svgEl, x, y) {
    var m = svgEl.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    var p = svgEl.createSVGPoint(); p.x = x; p.y = y;
    var q = p.matrixTransform(m.inverse());
    return { x: q.x, y: q.y };
  }

  /**
   * 縮放平移：改 viewBox。雙指捏合、滑鼠滾輪、按鈕都走這裡。
   * 回傳 { zoomBy(f), reset(), active(): 是否有兩指在操作, onDown(e)/onMove(e)/onUp(e) 給盤面轉呼叫 }
   */
  function zoomer(svgEl, base, o) {
    var vb = base.slice(), pts = {}, start = null, minW = base[2] / ((o && o.maxZoom) || 3.2);
    function apply() { svgEl.setAttribute('viewBox', vb.map(function (v) { return Math.round(v * 100) / 100; }).join(' ')); }
    function clamp() {
      vb[2] = Math.min(base[2], Math.max(minW, vb[2]));
      vb[3] = vb[2] * base[3] / base[2];
      vb[0] = Math.min(base[0] + base[2] - vb[2], Math.max(base[0], vb[0]));
      vb[1] = Math.min(base[1] + base[3] - vb[3], Math.max(base[1], vb[1]));
    }
    function zoomAt(f, cx, cy) {
      var nw = vb[2] / f;
      vb[0] = cx - (cx - vb[0]) * nw / vb[2];
      vb[1] = cy - (cy - vb[1]) * nw / vb[2];
      vb[2] = nw; clamp(); apply();
    }
    function count() { return Object.keys(pts).length; }
    var api = {
      zoomBy: function (f) { zoomAt(f, vb[0] + vb[2] / 2, vb[1] + vb[3] / 2); },
      reset: function () { vb = base.slice(); apply(); },
      setBase: function (b) { base = b.slice(); minW = base[2] / ((o && o.maxZoom) || 3.2); vb = base.slice(); apply(); },
      zoomed: function () { return vb[2] < base[2] - 0.01; },
      active: function () { return count() >= 2; },
      onDown: function (e) {
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (count() === 2) {
          var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]];
          start = { d: Math.hypot(a.x - b.x, a.y - b.y), mid: toLocal(svgEl, (a.x + b.x) / 2, (a.y + b.y) / 2), vb: vb.slice() };
          return true;
        }
        return false;
      },
      onMove: function (e) {
        if (!pts[e.pointerId]) return false;
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (count() < 2 || !start) return false;
        var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        vb = start.vb.slice();
        apply();
        var mid = toLocal(svgEl, (a.x + b.x) / 2, (a.y + b.y) / 2);
        zoomAt(d / start.d, start.mid.x, start.mid.y);
        /* 平移：讓兩指中點保持在原本那個位置 */
        var now = toLocal(svgEl, (a.x + b.x) / 2, (a.y + b.y) / 2);
        vb[0] += start.mid.x - now.x; vb[1] += start.mid.y - now.y; clamp(); apply();
        void mid;
        return true;
      },
      onUp: function (e) { delete pts[e.pointerId]; if (count() < 2) start = null; }
    };
    svgEl.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      var p = toLocal(svgEl, e.clientX, e.clientY);
      zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, p.x, p.y);
    }, { passive: false });
    apply();
    return api;
  }

  function el(tag, cls) { var e = w.document.createElement(tag); if (cls) e.className = cls; return e; }

  w.Views = w.Views || {};
  w.ViewKit = { svg: svg, COLORS: COLORS, LIGHT: LIGHT, symbol: symbol, toLocal: toLocal, zoomer: zoomer, el: el };
}(window));
