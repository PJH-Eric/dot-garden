/* app.js — 畫面流程：首頁、選關、遊戲、每日挑戰、說明、紀錄、設定、語言 */
(function (w) {
  'use strict';
  var doc = w.document, $ = UI.$, h = UI.h, t = I18N.t, S = Store, LV = DG.levels;
  var TYPES = LV.TYPES;
  var TYPE_COLOR = { flow: '#E07A7A', dots: '#5FA0D6', line: '#6FB06C', pix: '#EDB443' };

  /* ------------------------------------------------------------ 圖示、捲軸 */
  function paintIcons(root) {
    (root || doc).querySelectorAll('.ib-ico[data-icon]').forEach(function (el) { if (!el.firstChild) el.innerHTML = UI.icon(el.getAttribute('data-icon')); });
  }
  $('#b-settings .ib-ico').innerHTML = UI.icon('gear');
  $('#b-lang .ib-ico').innerHTML = UI.icon('globe');
  $('#lobby-link .ib-ico').innerHTML = UI.icon('back');
  paintIcons();
  doc.querySelectorAll('.scrollbox').forEach(function (el) { UI.scroll(el); });
  if (S.settings.motion) doc.body.classList.add('reduce-motion');

  /* ------------------------------------------------------------ 縮圖（首頁卡片、說明） */
  var PREVIEW = {
    flow: '<svg viewBox="0 0 80 60" aria-hidden="true"><g fill="#FBF8F2" stroke="#E2DACB" stroke-width=".5">' + (function () { var s = ''; for (var y = 0; y < 3; y++) for (var x = 0; x < 4; x++) s += '<rect x="' + (6 + x * 17.5) + '" y="' + (4 + y * 17.5) + '" width="16" height="16" rx="3"/>'; return s; }()) + '</g><polyline points="14,12 31.5,12 49,12 49,29.5 31.5,29.5" fill="none" stroke="#E07A7A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><polyline points="14,29.5 14,47 31.5,47 49,47 66.5,47 66.5,29.5 66.5,12" fill="none" stroke="#5FA0D6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="12" r="5.5" fill="#E07A7A"/><circle cx="31.5" cy="29.5" r="5.5" fill="#E07A7A"/><circle cx="14" cy="29.5" r="5.5" fill="#5FA0D6"/><circle cx="66.5" cy="12" r="5.5" fill="#5FA0D6"/></svg>',
    dots: '<svg viewBox="0 0 80 60" aria-hidden="true">' + (function () { var c = ['#E07A7A', '#5FA0D6', '#EDB443', '#6FB06C'], m = [1, 2, 0, 3, 3, 1, 2, 0, 1, 3, 3, 2, 0, 2, 1, 0, 2, 1], s = ''; for (var i = 0; i < 18; i++) s += '<circle cx="' + (13 + (i % 6) * 11) + '" cy="' + (12 + Math.floor(i / 6) * 18) + '" r="4" fill="' + c[m[i]] + '"/>'; return s; }()) + '<path d="M46 12H57V30H46Z" fill="none" stroke="#6FB06C" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    line: '<svg viewBox="0 0 80 60" aria-hidden="true"><g stroke="#D3C9B6" stroke-width="2.4" stroke-linecap="round" fill="none"><path d="M20 48L40 10L60 48Z M20 48L60 26M60 48L20 26M20 26H60"/></g><path d="M20 48L40 10L60 48L20 26H60" fill="none" stroke="#6F9C7C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><g fill="#FBF8F2" stroke="#6E6A62" stroke-width="1"><circle cx="20" cy="48" r="3"/><circle cx="40" cy="10" r="3"/><circle cx="60" cy="48" r="3"/><circle cx="20" cy="26" r="3"/></g><circle cx="60" cy="26" r="3.6" fill="#E07A7A"/></svg>',
    pix: '<svg viewBox="0 0 80 60" aria-hidden="true"><path d="M40 52C30 44 18 36 18 24C18 16 24 11 30 11C35 11 38 14 40 18C42 14 45 11 50 11C56 11 62 16 62 24C62 36 50 44 40 52Z" fill="#F6D8D6" opacity=".7"/><polyline points="40,52 29,44 19,33 18,22 24,13 33,12 40,18 47,12" fill="none" stroke="#3C3A36" stroke-width=".9" stroke-linecap="round"/><g fill="#3C3A36"><circle cx="40" cy="52" r="1.3"/><circle cx="29" cy="44" r="1.3"/><circle cx="19" cy="33" r="1.3"/><circle cx="18" cy="22" r="1.3"/><circle cx="24" cy="13" r="1.3"/><circle cx="33" cy="12" r="1.3"/><circle cx="40" cy="18" r="1.3"/><circle cx="47" cy="12" r="1.3"/><circle cx="56" cy="13" r="1.3"/><circle cx="62" cy="22" r="1.3"/><circle cx="61" cy="33" r="1.3"/><circle cx="51" cy="44" r="1.3"/></g><g font-size="5" fill="#6E6A62" font-family="sans-serif" text-anchor="middle"><text x="59" y="11">9</text><text x="66" y="23">10</text><text x="66" y="36">11</text><text x="55" y="49">12</text></g><circle cx="56" cy="13" r="2.2" fill="#E07A7A"/></svg>'
  };

  /* ------------------------------------------------------------ 導覽 */
  var screenStack = ['s-home'];
  var current = 's-home';
  var screenHooks = {};
  function show(id, opts) {
    opts = opts || {};
    if (current === id && !opts.force) return;
    var prev = current;
    doc.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    current = id;
    if (!opts.replace && !opts.back) {
      if (id === 's-home') screenStack = ['s-home'];
      else { screenStack.push(id); try { w.history.pushState({ s: id }, ''); } catch (e) { /* file:// */ } }
    }
    if (w.ServerOutage) w.ServerOutage.setScreen(id === 's-play' && App.mode === 'online' ? 'room' : id);
    if (screenHooks[prev] && screenHooks[prev].leave) screenHooks[prev].leave(id);
    if (screenHooks[id] && screenHooks[id].enter) screenHooks[id].enter(opts);
    doc.querySelectorAll('#' + id + ' .scrollbox').forEach(function (el) { if (el._ui) el._ui.update(); });
    var hd = doc.querySelector('#' + id + ' h2, #' + id + ' h1');
    if (hd && opts.focus !== false) { hd.setAttribute('tabindex', '-1'); hd.focus({ preventScroll: true }); }
    if (w.LobbyChatUI) w.LobbyChatUI.refresh();
  }
  function backTarget() {
    var m = G && G.cfg && G.cfg.mode;
    if (m === 'solo') return { to: 's-select', key: 'nav.toSelect' };
    if (m === 'random') return { to: 's-random', key: 'nav.toRandom' };
    if (m === 'daily') return { to: 's-mode', key: 'nav.toMode' };
    return null;
  }
  function leaveTo(to) { Game.stop(); screenStack = ['s-home']; if (to !== 's-home') { screenStack.push('s-mode'); if (to !== 's-mode') screenStack.push(to); } show(to, { replace: true }); }
  function syncBackBtns() {
    var bt = backTarget();
    ['#b-p-back', '#b-r-back'].forEach(function (id) { var b = $(id); b.hidden = !bt; if (bt) b.textContent = t(bt.key); });
  }
  function goBack() {
    if (current === 's-play') { if (App.mode === 'online') { if (w.OnlineUI) w.OnlineUI.leaveRoom(); return; } Game.stop(); }
    screenStack.pop();
    var to = screenStack[screenStack.length - 1] || 's-home';
    if (current === 's-play' && App.mode === 'solo') to = 's-select';
    if (current === 's-play' && App.mode === 'random') to = 's-random';
    show(to, { back: true });
  }
  w.addEventListener('popstate', function () {
    if (UI.topModal()) { UI.closeModal(); try { w.history.pushState({ s: current }, ''); } catch (e) { /* 忽略 */ } return; }
    if (current === 's-play' && Game.running() && !Game.paused()) { Game.pause(); try { w.history.pushState({ s: current }, ''); } catch (e) { /* 忽略 */ } return; }
    goBack();
  });
  doc.addEventListener('click', function (e) { if (e.target.closest('[data-back]')) { try { w.history.back(); } catch (er) { goBack(); } } });

  /* 進入某個玩法後，整個畫面套上該玩法的主題色（CSS 讀 body[data-type]） */
  function theme(type) { if (type) doc.body.setAttribute('data-type', type); else doc.body.removeAttribute('data-type'); }
  var App = { theme: theme, mode: 'solo', show: show, goBack: goBack, get current() { return current; }, hooks: screenHooks, PREVIEW: PREVIEW, TYPE_COLOR: TYPE_COLOR };
  w.App = App;

  /* ------------------------------------------------------------ 首頁 */
  function renderHome() {
    var g = $('#mode-grid'); g.innerHTML = '';
    TYPES.forEach(function (type) {
      var card = h('button', { type: 'button', class: 'mode-card', 'data-type': type });
      card.innerHTML = PREVIEW[type] + '<b>' + t('type.' + type) + '</b><em class="act">' + t('type.' + type + '.act') + '</em><span>' + t('type.' + type + '.sub') + '</span>';
      card.addEventListener('click', function () { openMode(type); });
      g.appendChild(card);
    });
  }
  screenHooks['s-home'] = { enter: function () { theme(null); renderHome(); } };
  $('#b-help').addEventListener('click', function () { show('s-help'); });
  $('#b-stats').addEventListener('click', function () { show('s-stats'); });

  /* ------------------------------------------------------------ 選關 */
  var sel = { type: 'flow', tier: 0 };
  var tierSeg = UI.seg('#sel-tier', {
    value: 0,
    items: function () { return [0, 1, 2, 3, 4].map(function (i) { return { value: i, label: t('tier.' + i) }; }); },
    onChange: function (v) { sel.tier = +v; renderSelect(); }
  });
  function openSelect(type) {
    sel.type = type;
    sel.tier = LV.tierOf(type, S.firstOpen(type, LV.COUNT[type]));
    tierSeg.set(sel.tier, true);
    show('s-select');
  }
  function stars(n, max) { var s = ''; for (var i = 0; i < (max || 3); i++) s += '<span class="' + (i < n ? 'on' : '') + '">' + UI.icon('star') + '</span>'; return s; }
  function renderSelect() {
    theme(sel.type);
    $('#sel-title').textContent = t('type.' + sel.type) + '・' + t('mode.levels');
    var g = $('#level-grid'); g.innerHTML = '';
    var per = LV.perTier(sel.type), from = sel.tier * per, firstOpen = S.firstOpen(sel.type, LV.COUNT[sel.type]);
    for (var i = from; i < from + per; i++) {
      var rec = S.level(sel.type, i), open = S.unlocked(sel.type, i, per);
      var b = h('button', { type: 'button', class: 'lv' + (rec ? ' done' : '') + (i === firstOpen ? ' cur' : ''), disabled: !open || null, 'data-idx': i });
      b.setAttribute('aria-label', t('sel.level', { n: i + 1 }) + (rec ? '，' + t('sel.stars', { n: rec.stars }) : open ? '' : '，' + t('sel.locked')));
      b.innerHTML = open ? '<b>' + (i + 1) + '</b><span class="stars">' + stars(rec ? rec.stars : 0) + '</span>' : UI.icon('lock') + '<small>' + (i + 1) + '</small>';
      if (open) b.addEventListener('click', (function (idx) { return function () { Game.startLevel(sel.type, idx); }; }(i)));
      g.appendChild(b);
    }
    var cur = g.querySelector('.cur');
    if (cur) w.requestAnimationFrame(function () { cur.scrollIntoView({ block: 'nearest' }); });
  }
  screenHooks['s-select'] = { enter: function () { tierSeg.rebuild(); tierSeg.set(sel.tier, true); renderSelect(); } };

  /* ------------------------------------------------------------ 玩法模式頁：闖關／單機隨機／線上競速／每日挑戰 */
  var modeType = 'flow';
  function today() { return DG.rng.taipeiDate(); }
  function fmt(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  App.fmt = fmt;
  function openMode(type) { modeType = type; show('s-mode'); }
  function modeOpt(icon, title, sub, onClick, done) {
    var b = h('button', { type: 'button', class: 'mode-opt' + (done ? ' done' : '') });
    b.innerHTML = '<span class="mo-ico">' + icon + '</span><span><b>' + title + '</b><small>' + sub + '</small></span>';
    b.addEventListener('click', onClick);
    return b;
  }
  function hero(sel, type, note, pct) {
    var el = $(sel);
    el.innerHTML = '<div class="hero-art">' + PREVIEW[type] + '</div><div class="hero-txt"><b>' + t('type.' + type) + '</b><span>' + t('type.' + type + '.sub') + '</span>' +
      (pct != null ? '<div class="hero-bar" role="img" aria-label="' + note + '"><i style="width:' + Math.round(pct * 1000) / 10 + '%"></i></div><small>' + note + '</small>' : '') + '</div>';
  }
  App.hero = hero;
  function renderMode() {
    var type = modeType, d = today(), rec = S.daily(d), done = rec[type] != null;
    theme(type);
    $('#mode-title').textContent = t('type.' + type);
    hero('#mode-hero', type, t('mode.levels.sub', { a: S.cleared(type), b: LV.COUNT[type] }), S.cleared(type) / LV.COUNT[type]);
    $('#mode-sub').textContent = t('type.' + type + '.sub');
    var g = $('#mode-list'); g.innerHTML = '';
    g.appendChild(modeOpt(UI.icon('star'), t('mode.levels'), t('mode.levels.sub', { a: S.cleared(type), b: LV.COUNT[type] }), function () { openSelect(type); }));
    g.appendChild(modeOpt(UI.icon('dice'), t('mode.random'), t('mode.random.sub'), function () { show('s-random'); }));
    g.appendChild(modeOpt(UI.icon('people'), t('mode.online'), t('mode.online.sub'), function () { if (w.OnlineUI) w.OnlineUI.presetType(type); show('s-lobby'); }));
    g.appendChild(modeOpt(UI.icon('calendar'), t('mode.daily'), done ? t('daily.done', { t: fmt(rec[type]) }) : t('daily.todo'), function () { Game.startDaily(type, d); }, done));
    var st = S.streak(d);
    $('#daily-streak').textContent = st ? t('daily.streak', { n: st }) : '';
  }
  screenHooks['s-mode'] = { enter: renderMode };

  /* ------------------------------------------------------------ 單機隨機：選難度，每次一題新的 */
  /* 難度圖示：5 顆小圓點，亮幾顆代表第幾級 */
  function pips(n) {
    var html = '<span class="pips" aria-hidden="true">';
    for (var i = 1; i <= 5; i++) html += '<i' + (i <= n ? ' class="on"' : '') + '></i>';
    return html + '</span>';
  }
  function renderRandom() {
    var type = modeType;
    theme(type);
    $('#rand-title').textContent = t('type.' + type) + '・' + t('mode.random');
    hero('#rand-hero', type, null, null);
    var g = $('#rand-list'); g.innerHTML = '';
    g.appendChild(h('p', { class: 'muted list-note', text: t('rand.note') }));
    [0, 1, 2, 3, 4].forEach(function (tier) {
      var rec = S.randomRec(type, tier);
      g.appendChild(modeOpt(pips(tier + 1), t('tier.' + tier), rec ? t('rand.best', { t: fmt(rec.best), n: rec.n }) : t('rand.none'), function () { Game.startRandom(type, tier); }, !!rec));
    });
  }
  screenHooks['s-random'] = { enter: renderRandom };

  /* ------------------------------------------------------------ 說明 */
  function renderHelp() {
    var b = $('#help-body'); b.innerHTML = '';
    TYPES.forEach(function (type) {
      var s = h('section');
      s.innerHTML = PREVIEW[type] + '<div><h3>' + t('type.' + type) + '</h3><p>' + t('help.' + type) + '</p></div>';
      b.appendChild(s);
    });
    var s2 = h('section'); s2.style.gridTemplateColumns = '1fr';
    s2.innerHTML = '<div><p>' + t('help.modes') + '</p><p style="margin-top:8px">' + t('help.keys') + '</p></div>';
    b.appendChild(s2);
  }
  screenHooks['s-help'] = { enter: renderHelp };

  /* ------------------------------------------------------------ 紀錄 */
  function renderStats() {
    var g = $('#stats-grid'); g.innerHTML = '';
    TYPES.forEach(function (type) {
      var c = h('div', { class: 'stat-card', 'data-type': type });
      var pc = S.cleared(type) / LV.COUNT[type];
      c.innerHTML = '<div class="sc-head"><span class="sc-art">' + PREVIEW[type] + '</span><h3>' + t('type.' + type) + '</h3></div><div class="hero-bar"><i style="width:' + Math.round(pc * 1000) / 10 + '%"></i></div><dl><dt>' + t('stats.cleared') + '</dt><dd>' + S.cleared(type) + ' / ' + LV.COUNT[type] + '</dd><dt>' + t('stats.stars') + '</dt><dd>' + S.stars(type) + ' / ' + LV.COUNT[type] * 3 + '</dd></dl>';
      g.appendChild(c);
    });
    var c2 = h('div', { class: 'stat-card' });
    c2.innerHTML = '<div class="sc-head"><span class="sc-art ico-wrap">' + UI.icon('calendar') + '</span><h3>' + t('daily.title') + '</h3></div><dl><dt>' + t('stats.daily') + '</dt><dd>' + S.dailyCount() + '</dd><dt>' + t('stats.random') + '</dt><dd>' + S.randomCount() + '</dd><dt>' + t('stats.streak') + '</dt><dd>' + S.stats.bestStreak + '</dd><dt>' + t('stats.time') + '</dt><dd>' + Math.round(S.stats.playMs / 60000) + ' min</dd></dl>';
    g.appendChild(c2);
  }
  screenHooks['s-stats'] = { enter: renderStats };
  var confirmReset = 0;
  $('#b-stats-reset').addEventListener('click', function () {
    if (Date.now() - confirmReset > 4000) { confirmReset = Date.now(); UI.toast(t('stats.confirm') + '（' + t('common.ok') + '：再按一次）', 3800); return; }
    S.resetAll(); confirmReset = 0; renderStats();
  });

  /* ============================================================ 遊戲 */
  var HINTS = { flow: 3, dots: 3, line: 3, pix: 99 };
  var G = null; // 目前這一局

  function setStatusText(s) { $('#status').textContent = s; }
  /* 花徑相連：連通進度放在關名旁（副標），底部原文字改成只給讀屏使用 */
  function hudSub() {
    if (!G) return;
    var s = subFor(G.cfg), st = G.lastStatus;
    if (G.type === 'flow' && st) s += '・' + t('stat.flowShort', { c: st.connected, p: st.pairs });
    $('#hud-sub').textContent = s;
  }

  function hudGoals(st) {
    var box = $('#goals');
    box.innerHTML = '';
    st.goals.forEach(function (g) {
      var met = g.got >= g.n, icon;
      if (g.t === 'c') icon = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="' + ViewKit.COLORS[g.c] + '"/></svg>';
      else if (g.t === 'ice') icon = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4" fill="#DCEEF8" stroke="#B8DAEE"/><path d="M8 11l3-3M12 17l4-4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';
      else icon = '<svg viewBox="0 0 24 24"><path d="M12 6C16 6 17 10 17 12C17 16 15 18 12 18C9 18 7 16 7 12C7 10 8 6 12 6Z" fill="#B88A5E"/><path d="M12 6C12 3 14 2 16 2C16 4 14 6 12 6Z" fill="#7DB87A"/></svg>';
      var el = h('span', { class: 'goal' + (met ? ' met' : '') });
      el.innerHTML = icon + '<b>' + Math.min(g.got, g.n) + '/' + g.n + '</b>';
      el.setAttribute('aria-label', t('goal.' + g.t) + ' ' + Math.min(g.got, g.n) + '/' + g.n);
      box.appendChild(el);
    });
    $('#hud-moves-n').textContent = st.movesLeft;
    $('#hud-moves').classList.toggle('low', st.movesLeft <= 3);
  }

  function onChange(type, st) {
    if (!G) return;
    G.lastStatus = st;
    if (type === 'flow') {
      setStatusText(t('stat.flow', { c: st.connected, p: st.pairs, f: Math.floor(st.filled / st.total * 100) }));
      hudSub();
      if (st.connected === st.pairs && !st.ok && G.notifiedFill !== st.filled) { G.notifiedFill = st.filled; UI.toast(t('msg.flowFill', { n: st.total - st.filled })); }
    } else if (type === 'line') setStatusText(t('stat.line', { u: st.used, t: st.total }));
    else if (type === 'pix') setStatusText(t('stat.pix', { d: st.done, t: st.total }));
    else if (type === 'dots') { hudGoals(st); setStatusText(t('stat.dots', { m: st.movesLeft })); }
    if (G.onProgress) G.onProgress(G.view ? G.view.progress() : 0);
  }

  /* ---- 計時 ---- */
  var tick = 0;
  function now() { return w.performance.now(); }
  function elapsed() { if (!G) return 0; return G.acc + (G.runAt ? now() - G.runAt : 0); }
  function drawTime() {
    if (!G) return;
    var ms = G.timeFn ? G.timeFn() : elapsed();
    $('#hud-time').textContent = fmt(ms);
  }
  function startClock() { if (!G || G.runAt || G.over) return; G.runAt = now(); w.clearInterval(tick); tick = w.setInterval(drawTime, 250); drawTime(); }
  function stopClock() { if (!G || !G.runAt) return; G.acc += now() - G.runAt; G.runAt = 0; drawTime(); }

  /* ---- 3、2、1 倒數 ---- */
  var cdTimer = 0;
  function countdown(done, opts) {
    opts = opts || {};
    var el = $('#countdown'), num = $('#cd-num');
    w.clearTimeout(cdTimer);
    if (G && G.view) G.view.setLocked(true);
    setToolsDisabled(true);
    if (w.__SKIP_COUNTDOWN) { el.hidden = true; if (G && G.view && !G.cfg.locked) G.view.setLocked(false); setToolsDisabled(false); done(); return; }
    function render(n) {
      el.hidden = false; el.classList.remove('go');
      num.textContent = n;
      num.style.animation = 'none'; void num.offsetWidth; num.style.animation = '';
      el.setAttribute('aria-label', t('cd.aria', { n: n }));
      w.Sound.play('count');
    }
    function finish() {
      el.classList.add('go'); num.textContent = t('cd.go'); num.style.animation = 'none'; void num.offsetWidth; num.style.animation = '';
      el.setAttribute('aria-label', t('cd.go'));
      w.Sound.play('go');
      if (G && G.view && !G.cfg.locked) G.view.setLocked(false);
      setToolsDisabled(false);
      done();
      cdTimer = w.setTimeout(function () { el.hidden = true; el.classList.remove('go'); }, 650);
    }
    if (opts.until) {
      /* 線上：依伺服器時間點倒數；時間已過就直接開始 */
      var loop = function () {
        var left = opts.until - opts.clock();
        if (left <= 0) { if (left > -800) finish(); else { el.hidden = true; if (G && G.view && !G.cfg.locked) G.view.setLocked(false); setToolsDisabled(false); done(); } return; }
        var n = Math.ceil(left / 1000);
        if (num.textContent !== String(n) || el.hidden) render(n);
        cdTimer = w.setTimeout(loop, Math.min(200, left));
      };
      loop();
      return;
    }
    var n = 3;
    render(n);
    var step = function () { n--; if (n <= 0) finish(); else { render(n); cdTimer = w.setTimeout(step, 1000); } };
    cdTimer = w.setTimeout(step, 1000);
  }
  function cancelCountdown() { w.clearTimeout(cdTimer); $('#countdown').hidden = true; }
  function setToolsDisabled(b) { ['#b-hint', '#b-undo', '#b-restart'].forEach(function (s) { $(s).disabled = b || $(s).dataset.off === '1'; }); }

  /* ---- 開局 ---- */
  function titleFor(cfg) {
    if (cfg.mode === 'solo') return t('hud.level', { type: t('type.' + cfg.type), n: cfg.idx + 1 });
    if (cfg.mode === 'daily') return t('hud.daily', { type: t('type.' + cfg.type) });
    if (cfg.mode === 'random') return t('hud.random', { type: t('type.' + cfg.type) });
    return t('hud.online', { type: t('type.' + cfg.type), tier: t('tier.' + cfg.puzzle.tier) });
  }
  /* 單機關卡標題：「關號」不可被截掉。窄螢幕放不下時只縮短前面的遊戲名稱（加省略號），關號固定完整顯示 */
  function paintHudTitle(cfg) {
    var h2 = $('#play-title');
    h2.textContent = '';
    if (cfg.mode !== 'solo') { h2.classList.remove('split'); h2.textContent = hudTitle(cfg); return; }
    var a = document.createElement('span'), b = document.createElement('span');
    a.className = 'ht-type'; a.textContent = t('type.' + cfg.type);
    b.className = 'ht-n'; b.textContent = t('hud.level', { type: '', n: cfg.idx + 1 });
    h2.classList.add('split'); h2.appendChild(a); h2.appendChild(b);
  }
  function hudTitle(cfg) { return (cfg.mode === 'random' || cfg.mode === 'daily') ? t('type.' + cfg.type) : titleFor(cfg); }
  function subFor(cfg) {
    if (cfg.mode === 'random') return t('tier.' + (cfg.puzzle.tier || 0)) + '・' + t('mode.random');
    if (cfg.mode === 'daily') return t('mode.daily') + '・' + cfg.date;
    if (cfg.subFn) return cfg.subFn();
    return t('tier.' + (cfg.puzzle.tier || 0));
  }
  function begin(cfg) {
    stop(true);
    $('#ov-pause').classList.toggle('flow-pause', cfg.type === 'flow');
    App.mode = cfg.mode;
    theme(cfg.type);
    G = { cfg: cfg, type: cfg.type, puzzle: cfg.puzzle, acc: 0, runAt: 0, hints: 0, hintsMax: cfg.mode === 'online' ? 0 : HINTS[cfg.type], startedAt: Date.now(), onProgress: cfg.onProgress, timeFn: cfg.timeFn, over: false };
    $('#ov-result').hidden = true; $('#ov-pause').hidden = true;
    backdrop(false);
    paintHudTitle(cfg);
    $('#hud-sub').textContent = subFor(cfg);
    $('#status').classList.toggle('sr-only', cfg.type === 'flow');
    $('#hud-moves').hidden = cfg.type !== 'dots'; $('#goals').hidden = cfg.type !== 'dots';
    $('#zoom-ctl').hidden = !(cfg.type === 'pix' || (cfg.type === 'flow' && cfg.puzzle.w >= 8));
    $('#b-undo').dataset.off = cfg.type === 'dots' ? '1' : '';
    $('#b-undo').hidden = cfg.type === 'dots';
    $('#b-hint').hidden = G.hintsMax === 0;
    $('#b-hint').dataset.off = '';
    updateHintCount();
    var host = $('#board-host'); host.innerHTML = '';
    G.view = Views[cfg.type].mount(host, cfg.puzzle, {
      onChange: function (st) { onChange(cfg.type, st); },
      onWin: function (info) { finishGame(true, info); },
      onLose: function (info) { finishGame(false, info); },
      onToast: function (k, p) { UI.toast(t(k, p)); }
    });
    G.view.root.setAttribute('aria-label', titleFor(cfg) + '。' + t('type.' + cfg.type + '.sub') + '。' + t('help.keys'));
    show('s-play', { replace: current === 's-play' });
    drawTime();
    if (cfg.mode !== 'online') countdown(startClock);
    else if (cfg.startAt) countdown(function () { startClock(); }, { until: cfg.startAt, clock: cfg.clock });
    else { G.view.setLocked(!!cfg.locked); startClock(); }
    if (w.GameAnalytics) w.GameAnalytics.start({ mode: cfg.mode === 'online' ? 'online' : 'solo', difficulty: String(cfg.puzzle.tier), variant: cfg.type, players: 1 });
    w.setTimeout(function () { if (G && G.view) G.view.root.focus({ preventScroll: true }); }, 50);
  }
  function updateHintCount() {
    if (!G) return;
    var left = G.hintsMax - G.hints;
    $('#hint-cnt').textContent = G.hintsMax >= 99 ? '' : String(Math.max(0, left));
  }
  function stop(silent) {
    cancelCountdown();
    w.clearInterval(tick);
    if (G) { if (!G.played) S.addPlay(elapsed()); if (G.view) G.view.destroy(); }
    G = null;
    $('#board-host').style.visibility = '';
    $('#ov-result').hidden = true; $('#ov-pause').hidden = true;
    backdrop(false);
    void silent;
  }

  function starsFor(type, info) {
    if (type === 'dots') { var r = info.movesLeft / info.moves; var s = r >= 0.3 ? 3 : r >= 0.1 ? 2 : 1; return Math.max(1, s - (info.hints ? 1 : 0)); }
    if (type === 'pix') { var m = info.misses + info.hints; return m <= 2 ? 3 : m <= 6 ? 2 : 1; }
    return info.hints === 0 ? 3 : info.hints === 1 ? 2 : 1;
  }

  function finishGame(won, info) {
    if (!G || G.over) return;
    G.over = won || G.cfg.mode !== 'online';
    if (won || G.cfg.mode !== 'online') { stopClock(); w.clearInterval(tick); }
    var ms = G.timeFn ? G.timeFn() : elapsed();
    if (!G.played) { S.addPlay(elapsed()); G.played = true; }
    w.Sound.play(won ? 'win' : 'lose');
    if (won) { w.Sound.buzz(30); petals(); }
    if (G.cfg.onFinish) { G.cfg.onFinish(won, info, ms, G.view); return; }
    if (w.GameAnalytics) w.GameAnalytics.end({ result: won ? 'win' : 'lose' });
    var cfg = G.cfg, type = G.type, starsN = won ? starsFor(type, info) : 0, best = null, newBest = false;
    if (won && cfg.mode === 'solo') { var r = S.saveLevel(type, cfg.idx, starsN, ms); newBest = r.newBest; best = S.level(type, cfg.idx).time; }
    if (won && cfg.mode === 'random') newBest = S.saveRandom(type, cfg.tier, ms);
    if (won && cfg.mode === 'daily') { newBest = S.saveDaily(cfg.date, type, ms) && S.daily(cfg.date)[type] === ms; }
    var mkStats = function () {
      var stats = [{ label: t('res.time'), value: fmt(ms), isNew: newBest }];
      if (best != null && !newBest) stats.push({ label: t('res.best'), value: fmt(best) });
      if (type === 'dots') { stats.push({ label: t('res.moves'), value: info.movesLeft != null ? info.movesLeft : 0 }); stats.push({ label: t('res.score'), value: info.score }); }
      else if (type === 'pix') stats.push({ label: t('res.miss'), value: info.misses || 0 });
      else stats.push({ label: t('res.hints'), value: info.hints || 0 });
      return stats;
    };
    var hasNext = (cfg.mode === 'solo' && cfg.idx + 1 < LV.COUNT[type]) || cfg.mode === 'random';
    var build = function () { return {
      title: won ? t(cfg.mode === 'daily' ? 'res.daily' : 'res.win') : t('res.lose'),
      sub: titleFor(cfg) + '・' + t('tier.' + cfg.puzzle.tier),
      stars: won ? starsN : 0,
      stats: mkStats(),
      thumb: won && G ? G.view.root : null,
      next: won && hasNext ? { label: t(cfg.mode === 'random' ? 'res.nextRand' : 'res.next'), fn: function () { if (cfg.mode === 'random') Game.startRandom(type, cfg.tier); else Game.startLevel(type, cfg.idx + 1); } } : null,
      // 單機隨機勝利時「再來一題」已是新題目，與「再來一局」重複，故隱藏後者
      again: (won && hasNext && cfg.mode === 'random') ? null : { label: won ? t('res.again') : t('res.retry'), primary: !won || !hasNext, fn: function () { Game.restart(); } },
      room: null,
      home: function () { Game.stop(); show('s-home'); }
    }; };
    // 點點成畫完成時先停留看完整原圖，約 3.5 秒後再跳出結算；期間離開遊戲則取消
    if (won && cfg.type === 'pix') {
      w.setTimeout(function () { if (current === 's-play' && G && G.over) Result.show(build(), build); }, 3500);
    } else Result.show(build(), build);
  }

  function petals() {
    if (S.settings.motion) return;
    var main = $('#play .main'), cols = ['#F0A9C0', '#F6D8D6', '#F8EACB', '#D8EBD5', '#E5DDF3'];
    for (var i = 0; i < 26; i++) {
      var p = h('span', { class: 'petal' });
      p.style.left = Math.random() * 100 + '%';
      p.style.background = cols[i % cols.length];
      p.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
      p.style.animationDuration = (2.4 + Math.random() * 2.2) + 's';
      p.style.animationDelay = (Math.random() * 0.8) + 's';
      main.appendChild(p);
      w.setTimeout(function (el) { return function () { el.remove(); }; }(p), 5600);
    }
  }

  /* 疊層開著時，後面的 HUD／盤面／工具列不能被 Tab 或點到（線上側欄與右上角保持可用） */
  function backdrop(on) { ['#hud', '#goals', '#stage', '#tools'].forEach(function (q) { var el = $(q); if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); }); }
  App.backdrop = backdrop;

  /* ---- 結算 overlay ---- */
  var Result = {
    show: function (o, build) {
      Result.build = build || null;
      $('#res-title').textContent = o.title;
      $('#res-sub').textContent = o.sub || '';
      $('#res-stars').innerHTML = o.stars == null ? '' : stars(o.stars);
      $('#res-stars').hidden = o.stars == null;
      $('#res-stats').innerHTML = (o.stats || []).map(function (s) { return '<div><small>' + s.label + '</small><b>' + s.value + '</b>' + (s.isNew ? '<span class="new">' + t('res.newBest') + '</span>' : '') + '</div>'; }).join('');
      var th = $('#res-thumb');
      th.innerHTML = '';
      if (o.thumb) { var cl = o.thumb.cloneNode(true); cl.removeAttribute('tabindex'); cl.removeAttribute('role'); cl.classList.remove('kbd'); cl.setAttribute('aria-hidden', 'true'); th.appendChild(cl); }
      th.hidden = !o.thumb;
      $('#res-stats').setAttribute('data-n', (o.stats || []).length);
      $('#res-rank').innerHTML = o.rankHtml || '';
      var bn = $('#b-r-next'), ba = $('#b-r-again'), br = $('#b-r-room'), bh = $('#b-r-home');
      bn.hidden = !o.next; if (o.next) { bn.textContent = o.next.label; bn.onclick = o.next.fn; }
      ba.hidden = !o.again;
      if (o.again) { ba.textContent = o.again.label; ba.onclick = o.again.fn; ba.disabled = !!o.again.disabled; ba.classList.toggle('primary', !!o.again.primary && !o.next); }
      bn.classList.add('primary');
      // 非線上房間不顯示「回到房間」，避免灰掉的按鈕佔位
      br.hidden = !o.room; br.disabled = false; br.onclick = o.room || null;
      $('#res-note').textContent = o.note != null ? o.note : '';
      syncBackBtns();
      bh.onclick = o.home;
      var rb = $('#res-btns'); rb.setAttribute('data-n', rb.querySelectorAll('.btn:not([hidden]):not(.primary)').length);
      $('#ov-result').hidden = false;
      backdrop(true);
      var ts = doc.querySelector('.toast'); if (ts) ts.classList.remove('show');
      var sc = $('#res-scroll'); if (sc._ui) { sc._ui.vp.scrollTop = 0; sc._ui.update(); }
      w.setTimeout(function () { (o.next ? bn : ba).focus(); }, 60);
    },
    hide: function () { $('#ov-result').hidden = true; Result.build = null; backdrop(!$('#ov-pause').hidden); }
  };
  App.Result = Result;

  /* ---- 暫停 ---- */
  function pause() {
    if (!G || G.over || App.mode === 'online' || !$('#ov-result').hidden || !$('#ov-pause').hidden) return;
    cancelCountdown();
    stopClock();
    G.view.setLocked(true);
    $('#ov-pause').hidden = false; syncBackBtns();
    backdrop(true);
    if (G.type !== 'flow') $('#board-host').style.visibility = 'hidden';
    w.setTimeout(function () { $('#b-resume').focus(); }, 30);
  }
  function resume() {
    if (!G) return;
    $('#ov-pause').hidden = true;
    backdrop(false);
    $('#board-host').style.visibility = '';
    countdown(startClock);
    w.setTimeout(function () { if (G) G.view.root.focus({ preventScroll: true }); }, 30);
  }
  $('#b-pause').addEventListener('click', function () {
    if (App.mode === 'online') { if (w.OnlineUI) w.OnlineUI.leaveRoom(); return; }
    pause();
  });
  $('#b-resume').addEventListener('click', resume);
  $('#b-p-restart').addEventListener('click', function () { Game.restart(); });
  $('#b-p-back').addEventListener('click', function () { var bt = backTarget(); if (bt) leaveTo(bt.to); });
  $('#b-r-back').addEventListener('click', function () { var bt = backTarget(); if (bt) leaveTo(bt.to); });
  $('#b-p-home').addEventListener('click', function () { Game.stop(); show('s-home'); });
  doc.addEventListener('visibilitychange', function () { if (doc.hidden && G && App.mode !== 'online' && $('#ov-pause').hidden && !G.over) pause(); });

  /* ---- 工具按鈕 ---- */
  $('#b-hint').addEventListener('click', function () {
    if (!G || G.over) return;
    if (G.type === 'flow' && doc.activeElement === this) G.view.root.focus({ preventScroll: true });
    if (G.hints >= G.hintsMax) { UI.toast(t('msg.noHint')); return; }
    var r = G.view.hint();
    if (r === true) { G.hints++; w.Sound.play('hint'); updateHintCount(); }
  });
  $('#b-undo').addEventListener('click', function () { if (G && G.view.undo()) w.Sound.play('back'); });
  $('#b-restart').addEventListener('click', function () {
    if (!G) return;
    if (App.mode === 'online') { G.view.restart(); if (G.cfg.onRestart) G.cfg.onRestart(); return; }
    G.view.restart(); G.hints = 0; updateHintCount();
  });
  $('#b-zin').addEventListener('click', function () { if (G) G.view.zoom.zoomBy(1.3); });
  $('#b-zout').addEventListener('click', function () { if (G) G.view.zoom.zoomBy(1 / 1.3); });
  $('#b-zfit').addEventListener('click', function () { if (G) G.view.zoom.reset(); });

  var Game = {
    startLevel: function (type, idx) { begin({ mode: 'solo', type: type, idx: idx, puzzle: LV.get(type, idx) }); },
    startRandom: function (type, tier) {
      var seed = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      begin({ mode: 'random', type: type, tier: tier, seed: seed, puzzle: LV.custom(type, tier, seed) });
    },
    startDaily: function (type, date) { begin({ mode: 'daily', type: type, date: date, puzzle: LV.daily(type, date) }); },
    startOnline: function (cfg) { cfg.mode = 'online'; begin(cfg); },
    restart: function () {
      if (!G) return;
      var cfg = G.cfg;
      if (cfg.mode === 'online') return;
      begin(cfg);
    },
    stop: function () { stop(); if (w.GameAnalytics) w.GameAnalytics.reset(); },
    pause: pause,
    running: function () { return !!G; },
    paused: function () { return !$('#ov-pause').hidden; },
    get g() { return G; },
    elapsed: elapsed
  };
  App.Game = Game;
  w.Game = Game;

  /* ------------------------------------------------------------ 鍵盤 */
  /* 選單頁鍵盤：Esc／Backspace 返回；數字鍵直接選第 N 個選項 */
  function menuKey(e) {
    var k = e.key;
    if ((k === 'Escape' || k === 'Backspace') && current !== 's-home') { e.preventDefault(); goBack(); return; }
    if (/^[1-9]$/.test(k) && !e.shiftKey) {
      var sel = { 's-home': '#mode-grid .mode-card', 's-mode': '#mode-list .mode-opt', 's-random': '#rand-list .mode-opt' }[current];
      var list = sel ? doc.querySelectorAll(sel) : [];
      var el = list[+k - 1];
      if (el) { e.preventDefault(); el.click(); }
    }
  }
  /* 結算頁鍵盤：N 下一關／再來一題、R 再來一局、B 返回、H 回首頁、Enter 主要按鈕 */
  function resultKey(e) {
    if (e.target.closest && e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
    var k = e.key.toLowerCase(), pick = function (id) { var b = $(id); if (b && !b.hidden && !b.disabled) { e.preventDefault(); b.click(); return true; } return false; };
    if (k === 'enter') { pick('#b-r-next') || pick('#b-r-again'); }
    else if (k === 'n') pick('#b-r-next');
    else if (k === 'r') pick('#b-r-again');
    else if (k === 'b') pick('#b-r-back') || pick('#b-r-room');
    else if (k === 'h') pick('#b-r-home');
  }
  doc.addEventListener('keydown', function (e) {
    if (UI.topModal() || doc.querySelector('.result-share-dialog-layer') || e.altKey || e.ctrlKey || e.metaKey) return;
    var tag0 = (e.target.tagName || '').toLowerCase();
    if (tag0 === 'input' || tag0 === 'textarea' || tag0 === 'select') return;
    if (current !== 's-play') { menuKey(e); return; }
    if (!G) return;
    if (!$('#ov-pause').hidden) { if (e.key === 'Escape') { e.preventDefault(); resume(); } return; }
    if (!$('#ov-result').hidden) { resultKey(e); return; }
    if (e.key === 'Escape') { e.preventDefault(); if (App.mode !== 'online') pause(); return; }
    if (!$('#countdown').hidden && !$('#countdown').classList.contains('go')) return;
    if (G.over) return;
    if (e.target.closest && e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
    if (G.view.key(e)) { e.preventDefault(); return; }
    var k = e.key.toLowerCase();
    if (k === 'h' && !$('#b-hint').hidden) { e.preventDefault(); $('#b-hint').click(); }
    else if (k === 'r') { e.preventDefault(); $('#b-restart').click(); }
    else if (e.key === 'Backspace' || k === 'z') { e.preventDefault(); $('#b-undo').click(); }
  });

  /* ------------------------------------------------------------ 設定 */
  var setCtl = {};
  function buildSettings() {
    var L = $('#set-list'); L.innerHTML = '';
    function row(key, title, sub) {
      var r = h('div', { class: 'set-row' });
      var id = 'set-' + key;
      r.innerHTML = '<div class="lbl" id="' + id + '-l"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
      var b = h('button', { type: 'button', 'aria-labelledby': id + '-l' });
      r.appendChild(b); L.appendChild(r);
      setCtl[key] = UI.toggle(b, { value: S.settings[key], onChange: function (v) { S.setSetting(key, v); } });
    }
    function vol(key, title, dep) {
      var r = h('div', { class: 'set-row vol' });
      r.innerHTML = '<div class="lbl" id="set-' + key + '-l">' + title + '</div>';
      var s = h('div', { 'aria-labelledby': 'set-' + key + '-l' }), v = h('span', { class: 'val', text: S.settings[key] + '%' });
      r.appendChild(s); r.appendChild(v); L.appendChild(r);
      setCtl[key] = UI.slider(s, { value: S.settings[key], onChange: function (x) { S.setSetting(key, x); v.textContent = x + '%'; } });
      setCtl[key].disable(!S.settings[dep]);
      setCtl[key]._v = v;
    }
    row('music', t('set.music')); vol('musicVol', t('set.musicVol'), 'music');
    row('sfx', t('set.sfx')); vol('sfxVol', t('set.sfxVol'), 'sfx');
    row('haptic', t('set.haptic'), t('set.hapticSub'));
    row('motion', t('set.motion'), t('set.motionSub'));
    row('shapes', t('set.shapes'), t('set.shapesSub'));
    row('bigNum', t('set.bigNum'), t('set.bigNumSub'));
    if (w.LobbyChatUI) S.settings.lobbyChat = w.LobbyChatUI.isEnabled();
    row('lobbyChat', w.LobbyChatUI ? w.LobbyChatUI.text('set') : '大廳聊天室', w.LobbyChatUI ? w.LobbyChatUI.text('setSub') : '');
  }
  S.onSetting(function (k, v) {
    if (k === 'music' && setCtl.musicVol) setCtl.musicVol.disable(!v);
    if (k === 'sfx' && setCtl.sfxVol) setCtl.sfxVol.disable(!v);
    if (k === 'motion') doc.body.classList.toggle('reduce-motion', !!v);
    if ((k === 'shapes' || k === 'bigNum') && G && G.view) G.view.refresh();
    if (k === 'lobbyChat' && w.LobbyChatUI) w.LobbyChatUI.setEnabled(!!v);
  });
  $('#b-settings').addEventListener('click', function () { buildSettings(); UI.openModal('#m-settings'); });
  $('#b-set-reset').addEventListener('click', function () {
    S.resetSettings();
    Object.keys(setCtl).forEach(function (k) { if (setCtl[k]._v) { setCtl[k].set(S.settings[k], true); setCtl[k]._v.textContent = S.settings[k] + '%'; } else setCtl[k].set(S.settings[k], true); });
    setCtl.musicVol.disable(!S.settings.music); setCtl.sfxVol.disable(!S.settings.sfx);
  });

  /* ------------------------------------------------------------ 語言 */
  function syncLang() { $('#lang-code').textContent = I18N.SHORT[I18N.lang]; }
  UI.menu('#b-lang', {
    items: function () { return I18N.LANGS.map(function (l) { return { label: I18N.LABEL[l], lang: { 'zh-TW': 'zh-Hant', 'zh-CN': 'zh-Hans', en: 'en' }[l], checked: l === I18N.lang, select: function () { I18N.set(l); } }; }); }
  });
  w.addEventListener('langchange', function () {
    syncLang();
    if (screenHooks[current] && screenHooks[current].enter) screenHooks[current].enter({ lang: true });
    if (G) { paintHudTitle(G.cfg); hudSub(); if (G.lastStatus) onChange(G.type, G.lastStatus); }
    if (!$('#ov-result').hidden && Result.build) Result.show(Result.build(), Result.build);
    if (!$('#m-settings').hidden) buildSettings();
    tierSeg.rebuild();
  });
  I18N.apply(); document.title = t('meta.title'); syncLang();
  renderHome();
  try { w.history.replaceState({ s: 's-home' }, ''); } catch (e) { /* 忽略 */ }

  /* 測試用掛勾 */
  if (/[?&]test=1/.test(w.location.search)) w.__SKIP_COUNTDOWN = /[?&]nocd=1/.test(w.location.search);
}(window));
