/* ui.js — 自訂介面元件：開關、滑桿、分段選擇、自繪捲軸、彈窗、選單、提示訊息
 * 外觀全部由 style.css 控制；這裡只負責結構、鍵盤、觸控與 ARIA。
 */
(function (w) {
  'use strict';
  var doc = w.document;
  function $(sel, root) { return typeof sel === 'string' ? (root || doc).querySelector(sel) : sel; }
  function h(tag, attrs, kids) {
    var el = doc.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') el.className = attrs[k];
      else if (k === 'text') el.textContent = attrs[k];
      else if (k === 'html') el.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null && attrs[k] !== false) el.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return el;
  }

  /* ---------------------------------------------------------- 開關 */
  function toggle(el, opts) {
    el = $(el);
    el.setAttribute('role', 'switch');
    el.classList.add('ui-switch');
    if (!el.querySelector('.ui-switch-knob')) el.appendChild(h('span', { class: 'ui-switch-knob', 'aria-hidden': 'true' }));
    var api = {
      get value() { return el.getAttribute('aria-checked') === 'true'; },
      set: function (v, silent) { el.setAttribute('aria-checked', v ? 'true' : 'false'); if (!silent && opts.onChange) opts.onChange(!!v); }
    };
    el.addEventListener('click', function () { api.set(!api.value); });
    api.set(!!opts.value, true);
    return api;
  }

  /* ---------------------------------------------------------- 滑桿 */
  function slider(el, opts) {
    el = $(el);
    var min = opts.min || 0, max = opts.max == null ? 100 : opts.max, step = opts.step || 5, val = opts.value;
    el.classList.add('ui-slider');
    el.setAttribute('role', 'slider');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-valuemin', min); el.setAttribute('aria-valuemax', max);
    el.innerHTML = '<span class="ui-slider-track"><span class="ui-slider-fill"></span></span><span class="ui-slider-thumb"></span>';
    var fill = el.querySelector('.ui-slider-fill'), thumb = el.querySelector('.ui-slider-thumb');
    function render() {
      var pct = (val - min) / (max - min) * 100;
      fill.style.width = pct + '%'; thumb.style.left = pct + '%';
      el.setAttribute('aria-valuenow', val);
      el.setAttribute('aria-valuetext', val + '%');
    }
    function set(v, silent) {
      v = Math.max(min, Math.min(max, Math.round(v / step) * step));
      if (v === val && silent !== 'force') { render(); return; }
      val = v; render();
      if (silent !== true && opts.onChange) opts.onChange(val);
    }
    function fromX(x) { var r = el.getBoundingClientRect(); set(min + (x - r.left) / r.width * (max - min)); }
    el.addEventListener('pointerdown', function (e) {
      if (el.getAttribute('aria-disabled') === 'true') return;
      el.setPointerCapture(e.pointerId); fromX(e.clientX); el.classList.add('drag');
      function mv(ev) { fromX(ev.clientX); }
      function up() { el.classList.remove('drag'); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); }
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
    el.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowLeft' || k === 'ArrowDown') set(val - step);
      else if (k === 'ArrowRight' || k === 'ArrowUp') set(val + step);
      else if (k === 'Home') set(min); else if (k === 'End') set(max);
      else return;
      e.preventDefault();
    });
    render();
    return { get value() { return val; }, set: set, disable: function (d) { el.setAttribute('aria-disabled', d ? 'true' : 'false'); } };
  }

  /* ---------------------------------------------------------- 分段選擇（radiogroup） */
  function seg(el, opts) {
    el = $(el);
    el.setAttribute('role', 'radiogroup');
    el.classList.add('ui-seg');
    var value = opts.value;
    function build() {
      el.innerHTML = '';
      opts.items().forEach(function (it) {
        var b = h('button', { type: 'button', class: 'ui-seg-item' + (it.cls ? ' ' + it.cls : ''), role: 'radio', 'data-v': it.value, 'aria-checked': String(it.value === value), tabindex: it.value === value ? '0' : '-1', disabled: it.disabled || null });
        b.innerHTML = it.html || '';
        if (!it.html) b.textContent = it.label;
        b.addEventListener('click', function () { set(it.value); });
        el.appendChild(b);
      });
    }
    function set(v, silent) {
      value = v;
      el.querySelectorAll('.ui-seg-item').forEach(function (b) {
        var on = b.getAttribute('data-v') === String(v);
        b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
      });
      if (!silent && opts.onChange) opts.onChange(v);
    }
    el.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(el.querySelectorAll('.ui-seg-item:not([disabled])'));
      var i = items.indexOf(doc.activeElement);
      if (i < 0) return;
      var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var n = items[(i + d + items.length) % items.length];
      n.focus(); n.click();
    });
    build();
    return { get value() { return value; }, set: set, rebuild: function () { build(); } };
  }

  /* ---------------------------------------------------------- 自繪捲軸 */
  function scroll(el) {
    el = $(el);
    if (el._ui) return el._ui;
    el.classList.add('ui-scroll');
    var vp = h('div', { class: 'ui-scroll-vp', tabindex: '-1' });
    while (el.firstChild) vp.appendChild(el.firstChild);
    var bar = h('div', { class: 'ui-scroll-bar', 'aria-hidden': 'true' }, [h('div', { class: 'ui-scroll-thumb' })]);
    el.appendChild(vp); el.appendChild(bar);
    var thumb = bar.firstChild, raf = 0;
    function update() {
      raf = 0;
      var ch = vp.clientHeight, sh = vp.scrollHeight;
      var need = sh > ch + 1;
      el.classList.toggle('has-scroll', need);
      if (!need) return;
      var th = Math.max(28, ch * ch / sh), tr = bar.clientHeight - th;
      thumb.style.height = th + 'px';
      thumb.style.transform = 'translateY(' + (vp.scrollTop / (sh - ch) * tr) + 'px)';
    }
    function req() { if (!raf) raf = w.requestAnimationFrame(update); }
    vp.addEventListener('scroll', req, { passive: true });
    if (w.ResizeObserver) { var ro = new w.ResizeObserver(req); ro.observe(vp); ro.observe(el); }
    if (w.MutationObserver) new w.MutationObserver(req).observe(vp, { childList: true, subtree: true });
    thumb.addEventListener('pointerdown', function (e) {
      e.preventDefault(); thumb.setPointerCapture(e.pointerId); el.classList.add('dragging');
      var y0 = e.clientY, s0 = vp.scrollTop;
      function mv(ev) {
        var ch = vp.clientHeight, sh = vp.scrollHeight, th = thumb.offsetHeight, tr = bar.clientHeight - th;
        vp.scrollTop = s0 + (ev.clientY - y0) / tr * (sh - ch);
      }
      function up() { el.classList.remove('dragging'); thumb.removeEventListener('pointermove', mv); thumb.removeEventListener('pointerup', up); }
      thumb.addEventListener('pointermove', mv); thumb.addEventListener('pointerup', up);
    });
    bar.addEventListener('pointerdown', function (e) {
      if (e.target !== bar) return;
      var r = thumb.getBoundingClientRect();
      vp.scrollBy({ top: (e.clientY < r.top ? -1 : 1) * vp.clientHeight * 0.8, behavior: 'smooth' });
    });
    req();
    el._ui = { vp: vp, update: req, toBottom: function () { vp.scrollTop = vp.scrollHeight; req(); }, nearBottom: function () { return vp.scrollHeight - vp.scrollTop - vp.clientHeight < 40; } };
    return el._ui;
  }

  /* ---------------------------------------------------------- 彈窗 */
  var stack = [];
  function focusables(root) {
    return Array.prototype.filter.call(root.querySelectorAll('button,[href],input,[tabindex]:not([tabindex="-1"]),[role="slider"],[role="switch"]'), function (e) {
      return !e.disabled && e.offsetParent !== null && !e.closest('[hidden]');
    });
  }
  function openModal(el, opts) {
    el = $(el); opts = opts || {};
    if (stack.some(function (s) { return s.el === el; })) return;
    var rec = { el: el, ret: doc.activeElement, onClose: opts.onClose };
    stack.push(rec);
    el.hidden = false;
    el.classList.add('open');
    var f = opts.focus ? $(opts.focus, el) : focusables(el)[0];
    if (f) w.setTimeout(function () { f.focus(); }, 30);
  }
  function closeModal(el) {
    el = el ? $(el) : (stack[stack.length - 1] || {}).el;
    var i = -1;
    stack.forEach(function (s, k) { if (s.el === el) i = k; });
    if (i < 0) return;
    var rec = stack.splice(i, 1)[0];
    el.classList.remove('open');
    el.hidden = true;
    if (rec.ret && rec.ret.focus && doc.contains(rec.ret)) rec.ret.focus();
    if (rec.onClose) rec.onClose();
  }
  function topModal() { return stack.length ? stack[stack.length - 1].el : null; }
  doc.addEventListener('keydown', function (e) {
    var top = topModal();
    if (!top) return;
    if (doc.querySelector('.result-share-dialog-layer')) return; // 分享視窗自己處理 Esc
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (top.getAttribute('data-noesc') == null) closeModal(top); }
    else if (e.key === 'Tab') {
      var f = focusables(top);
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!top.contains(doc.activeElement)) { e.preventDefault(); first.focus(); }
    }
  }, true);
  doc.addEventListener('click', function (e) {
    var m = e.target.closest && e.target.closest('[data-close-modal]');
    if (m) closeModal(m.closest('.modal'));
  });

  /* ---------------------------------------------------------- 下拉選單 */
  function menu(btn, opts) {
    btn = $(btn);
    var pop = h('div', { class: 'ui-menu', role: 'menu', hidden: true });
    doc.body.appendChild(pop);
    btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
    function close(ret) {
      if (pop.hidden) return;
      pop.hidden = true; btn.setAttribute('aria-expanded', 'false');
      doc.removeEventListener('pointerdown', outside, true);
      if (ret !== false) btn.focus();
    }
    function outside(e) { if (!pop.contains(e.target) && !btn.contains(e.target)) close(false); }
    function open() {
      pop.innerHTML = '';
      opts.items().forEach(function (it) {
        var b = h('button', { type: 'button', role: 'menuitemradio', class: 'ui-menu-item', 'aria-checked': String(!!it.checked), lang: it.lang || null }, [it.label]);
        b.addEventListener('click', function () { close(); it.select(); });
        pop.appendChild(b);
      });
      pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
      var r = btn.getBoundingClientRect();
      pop.style.top = (r.bottom + 6) + 'px';
      pop.style.right = Math.max(8, w.innerWidth - r.right) + 'px';
      var cur = pop.querySelector('[aria-checked="true"]') || pop.firstChild;
      cur.focus();
      doc.addEventListener('pointerdown', outside, true);
    }
    btn.addEventListener('click', function () { if (pop.hidden) open(); else close(); });
    pop.addEventListener('keydown', function (e) {
      var items = Array.prototype.slice.call(pop.children), i = items.indexOf(doc.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') close(false);
    });
    w.addEventListener('resize', function () { close(false); });
    return { close: close };
  }

  /* ---------------------------------------------------------- 提示訊息 */
  var toastEl = null, toastTimer = 0;
  function toast(text, ms) {
    if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }); doc.body.appendChild(toastEl); }
    toastEl.textContent = text;
    toastEl.classList.add('show');
    w.clearTimeout(toastTimer);
    toastTimer = w.setTimeout(function () { toastEl.classList.remove('show'); }, ms || 2200);
  }

  /* ---------------------------------------------------------- 圖示（全部自繪，不用 emoji） */
  var ICONS = {
    gear: '<path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Zm8.2 4.7-1.6.9c-.1.5-.3 1-.6 1.5l.5 1.8-1.7 1.7-1.8-.5c-.5.3-1 .5-1.5.6l-.9 1.6h-2.4l-.9-1.6c-.5-.1-1-.3-1.5-.6l-1.8.5-1.7-1.7.5-1.8c-.3-.5-.5-1-.6-1.5l-1.6-.9v-2.4l1.6-.9c.1-.5.3-1 .6-1.5l-.5-1.8 1.7-1.7 1.8.5c.5-.3 1-.5 1.5-.6l.9-1.6h2.4l.9 1.6c.5.1 1 .3 1.5.6l1.8-.5 1.7 1.7-.5 1.8c.3.5.5 1 .6 1.5l1.6.9Z" fill="currentColor" fill-rule="evenodd"/>',
    globe: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.8 12h16.4M12 3.6c2.4 2.4 3.4 5.2 3.4 8.4s-1 6-3.4 8.4c-2.4-2.4-3.4-5.2-3.4-8.4s1-6 3.4-8.4Z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    back: '<path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    pause: '<rect x="7" y="5.5" width="3.4" height="13" rx="1.4" fill="currentColor"/><rect x="13.6" y="5.5" width="3.4" height="13" rx="1.4" fill="currentColor"/>',
    hint: '<path d="M12 3.5a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2v.7h5.2v-.7c0-.8.4-1.5 1-2A6 6 0 0 0 12 3.5Z" fill="currentColor"/><rect x="9.4" y="18" width="5.2" height="2.4" rx="1.1" fill="currentColor"/>',
    undo: '<path d="M8.5 7.5 4.5 11l4 3.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 11h9a5 5 0 0 1 0 10h-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    restart: '<path d="M18.5 12a6.5 6.5 0 1 1-2-4.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M17.8 3.8v4.4h-4.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    plus: '<path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    minus: '<path d="M6 12h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    fit: '<path d="M5 9V5h4M19 9V5h-4M5 15v4h4M19 15v4h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="8.8" cy="8.8" r="1.3" fill="currentColor"/><circle cx="15.2" cy="8.8" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="8.8" cy="15.2" r="1.3" fill="currentColor"/><circle cx="15.2" cy="15.2" r="1.3" fill="currentColor"/>',
    star: '<path d="M12 3.2l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.5l-5.4 2.9 1.2-5.9-4.4-4.1 6-.7Z" fill="currentColor"/>',
    lock: '<rect x="6" y="10.5" width="12" height="9" rx="2.2" fill="currentColor"/><path d="M8.8 10.5V8a3.2 3.2 0 0 1 6.4 0v2.5" fill="none" stroke="currentColor" stroke-width="2"/>',
    check: '<path d="M5.5 12.5l4.2 4.2 8.8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    chat: '<path d="M5 5.5h14a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-7l-4.5 3.4V17.5H5A2.5 2.5 0 0 1 2.5 15V8A2.5 2.5 0 0 1 5 5.5Z" fill="currentColor"/>',
    list: '<path d="M5 7h14M5 12h14M5 17h9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    send: '<path d="M3.4 11.1 19.6 4.3c.9-.4 1.8.5 1.4 1.4l-6.8 16.2c-.4.9-1.7.9-2-.1l-1.6-5.4-5.4-1.6c-1-.3-1-1.6-.1-2Z" fill="currentColor"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="14.8" r="1.9" fill="currentColor"/>',
    people: '<circle cx="9" cy="8.5" r="3.2" fill="currentColor"/><path d="M2.8 19c.5-3.4 3-5.3 6.2-5.3s5.7 1.9 6.2 5.3Z" fill="currentColor"/><circle cx="16.6" cy="9.4" r="2.6" fill="currentColor" opacity=".55"/><path d="M15.9 13.7c2.8 0 4.8 1.6 5.3 4.6h-4.4c-.2-1.8-.8-3.3-1.9-4.4Z" fill="currentColor" opacity=".55"/>',
    book: '<path d="M4 5.5c3-.9 5.6-.6 8 1v13c-2.4-1.6-5-1.9-8-1Zm16 0c-3-.9-5.6-.6-8 1v13c2.4-1.6 5-1.9 8-1Z" fill="currentColor"/>',
    medal: '<circle cx="12" cy="14" r="5.6" fill="currentColor"/><path d="M8.2 9.6 5.8 3.5h4l2 4.4 2-4.4h4l-2.4 6.1" fill="currentColor" opacity=".55"/>',
    eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
    heart: '<path d="M12 20.3C7.3 16.8 3.5 13.7 3.5 9.6 3.5 7 5.5 5 8 5c1.6 0 3 .8 4 2.1C13 5.8 14.4 5 16 5c2.5 0 4.5 2 4.5 4.6 0 4.1-3.8 7.2-8.5 10.7Z" fill="currentColor"/>'
  };
  function icon(name, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || '') + '</svg>'; }

  w.UI = { $: $, h: h, toggle: toggle, slider: slider, seg: seg, scroll: scroll, openModal: openModal, closeModal: closeModal, topModal: topModal, menu: menu, toast: toast, icon: icon };
}(window));
