/* online-ui.js — 線上大廳、房間、同題競速、觀戰、邀請、房間聊天、大廳聊天室 */
(function (w) {
  'use strict';
  var doc = w.document, $ = UI.$, h = UI.h, t = I18N.t, S = Store, LV = DG.levels, O = w.Online;
  var R = { view: null, round: 0, finished: false, failed: false, myId: null, lastPhase: null, resultShownRound: 0, entry: null, unread: 0 };

  /* ------------------------------------------------------------ 暱稱 */
  function randomNick() {
    var L = (w.LobbyChat && w.LobbyChat.DICT[I18N.lang]) || w.LobbyChat.DICT['zh-TW'];
    var a = L.adj[Math.floor(Math.random() * L.adj.length)], b = L.animal[Math.floor(Math.random() * L.animal.length)];
    return (I18N.lang === 'en' ? a + ' ' + b : a + b).slice(0, 12);
  }
  function nick() { var v = $('#nick').value.trim(); return v || S.nick || randomNick(); }
  if (!S.nick) S.nick = randomNick();
  $('#nick').value = S.nick;
  $('#nick').addEventListener('change', function () { var v = $('#nick').value.trim().slice(0, 12); if (v) S.nick = v; });
  $('#b-nick-rand').addEventListener('click', function () { var n = randomNick(); $('#nick').value = n; S.nick = n; });

  /* ------------------------------------------------------------ 開房選項 */
  /* 大廳只服務從首頁選定的那一個玩法：只列同玩法的房間、開房不能改玩法 */
  var lobbyType = 'flow';
  function setLobbyType(type) { if (LV.TYPES.indexOf(type) >= 0) lobbyType = type; paintLobbyTitle(); if (App.theme) App.theme(lobbyType); }
  function paintLobbyTitle() { var el = $('#lobby-title'); el.textContent = ''; var a = document.createElement('span'), b = document.createElement('span'); a.textContent = t('type.' + lobbyType); b.className = 'lt-sub'; b.textContent = '・' + t('lobby.title'); el.appendChild(a); el.appendChild(b); }
  var newTier = UI.seg('#new-tier', { value: 1, items: function () { return [0, 1, 2, 3, 4].map(function (i) { return { value: i, label: t('tier.' + i) }; }); } });
  var newPrivate = UI.toggle('#new-private', { value: false });

  /* ------------------------------------------------------------ 連線狀態 */
  O.on('status', function (s) {
    var el = $('#conn'), map = { idle: 'conn.idle', unset: 'conn.offline', loading: 'conn.loading', connecting: 'conn.connecting', reconnecting: 'conn.connecting', connected: 'conn.connected', error: 'conn.error' };
    $('#conn-text').textContent = t(map[s.status] || 'conn.idle');
    el.className = 'conn ' + (s.status === 'connected' ? 'ok' : s.status === 'error' || s.status === 'unset' ? 'err' : 'wait');
    $('#b-reconnect').hidden = s.status !== 'error';
    ['#b-create', '#b-open-create', '#b-join', '#b-invite-join'].forEach(function (q) { $(q).disabled = s.status !== 'connected'; });
    if (w.LobbyChatUI) w.LobbyChatUI.setConnected(s.status === 'connected');
  });
  O.on('ready', function (r) {
    R.myId = r.id;
    if (App.current === 's-lobby') O.fire('lobby:subscribe');
    /* 斷線重連：回到原本的房間 */
    if (R.view && R.view.code) O.send('room:join', { code: R.view.code, name: nick() }).then(function (res) { if (!res.ok) roomGone(res.code); });
    if (R.entry && R.entry.pending) checkInvite();
    if (R.resume && !R.view) { var code = R.resume; R.resume = null; O.send('room:join', { code: code, name: nick() }).then(function (res) { if (!res.ok) clearResume(); }); }
  });
  $('#b-reconnect').addEventListener('click', function () { O.connect().catch(function () { /* 狀態列會顯示 */ }); });

  /* ------------------------------------------------------------ 大廳 */
  App.hooks['s-lobby'] = {
    enter: function (opts) {
      if (opts && opts.lang) { paintLobbyTitle(); renderRooms(allRooms); return; }
      newTier.rebuild(); paintLobbyTitle(); App.theme(lobbyType);
      $('#nick').value = S.nick || randomNick();
      if (O.status === 'connected') O.fire('lobby:subscribe');
      else O.connect().catch(function () { /* 狀態列會顯示 */ });
    },
    leave: function (to) {
      O.fire('lobby:unsubscribe');
      if (to !== 's-play') O.disconnect(); // 離開線上模式就斷線，不在背景連著
    }
  };
  var lastRooms = [], allRooms = [];
  function tierPips(n) { var x = '<span class="pips" aria-hidden="true">'; for (var i = 1; i <= 5; i++) x += '<i' + (i <= n ? ' class="on"' : '') + '></i>'; return x + '</span>'; }
  function renderRooms(list) {
    lastRooms = (list || []).filter(function (r) { return r.type === lobbyType; });
    allRooms = list || [];
    var box = $('#room-list'); box.innerHTML = '';
    $('#room-count').textContent = lastRooms.length;
    if (!lastRooms.length) { box.appendChild(h('div', { class: 'empty', html: '<svg viewBox="0 0 120 50" aria-hidden="true"><path d="M14 34C30 10 46 10 56 26S86 44 104 16" fill="none" stroke="var(--tc, #6F9C7C)" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7"/><circle cx="14" cy="34" r="6" fill="var(--tc, #6F9C7C)"/><circle cx="104" cy="16" r="6" fill="var(--tc, #6F9C7C)" opacity=".45"/></svg><p>' + t('lobby.empty') + '</p>' })); return; }
    lastRooms.forEach(function (r) {
      var it = h('div', { class: 'room-item' + (r.phase === 'race' ? ' racing' : '') });
      var badge = h('span', { class: 'ri-tier', html: tierPips(r.tier + 1) });
      it.appendChild(badge);
      var main = h('div', { class: 'ri-main' });
      main.appendChild(h('b', { text: r.name || t('room.code') + ' ' + r.code }));
      var meta = h('div', { class: 'ri-meta' });
      meta.appendChild(h('span', { class: 'chip', text: t('tier.' + r.tier) }));
      meta.appendChild(h('span', { class: 'chip', html: UI.icon('people') + t('lobby.players', { n: r.players, m: r.max }) }));
      meta.appendChild(h('span', { class: 'chip ' + (r.phase === 'race' ? 'warm' : 'ok'), text: t(r.phase === 'race' ? 'lobby.playing' : 'lobby.waiting') }));
      main.appendChild(meta);
      it.appendChild(main);
      var row = h('div', { class: 'row ri-btns' });
      var full = r.players >= r.max || r.phase === 'race';
      var bj = h('button', { type: 'button', class: 'btn small primary', text: t('lobby.join'), disabled: full || null });
      bj.addEventListener('click', function () { joinRoom(r.code, 'player'); });
      var bw = h('button', { type: 'button', class: 'btn small', text: t('lobby.watch') });
      bw.addEventListener('click', function () { joinRoom(r.code, 'spectator'); });
      row.appendChild(bj); row.appendChild(bw); it.appendChild(row);
      box.appendChild(it);
    });
  }
  O.on('lobby:rooms', function (p) { renderRooms(p.rooms); });

  function errText(code) { return t('err.' + code) !== 'err.' + code ? t('err.' + code) : t('err.invalid'); }

  $('#b-open-create').addEventListener('click', function () {
    newTier.rebuild();
    $('#create-type').textContent = t('lobby.type') + '：' + t('type.' + lobbyType);
    UI.openModal('#m-create', { focus: '#room-name' });
  });
  $('#room-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#b-create').click(); } });
  $('#b-create').addEventListener('click', function () {
    if ($('#b-create').disabled) return;
    $('#b-create').disabled = true;
    S.nick = nick();
    O.send('room:create', { name: S.nick, roomName: $('#room-name').value, private: newPrivate.value, type: lobbyType, tier: newTier.value }).then(function (r) {
      $('#b-create').disabled = O.status !== 'connected';
      if (!r.ok) return UI.toast(errText(r.code));
      UI.closeModal('#m-create'); $('#room-name').value = '';
      if (w.GameAnalytics) w.GameAnalytics.track('room_create', { mode: 'online' });
    });
  });
  function joinRoom(code, role, token) {
    S.nick = nick();
    return O.send('room:join', { code: code, role: role, token: token, name: S.nick, type: token ? undefined : lobbyType }).then(function (r) {
      if (!r.ok) { UI.toast(errText(r.code)); return r; }
      if (w.GameAnalytics) w.GameAnalytics.track('room_join', { mode: 'online', via: token ? 'invite_link' : 'lobby' });
      if (r.downgraded) UI.toast(t('inv.playerSub'));
      return r;
    });
  }
  $('#b-join').addEventListener('click', function () {
    var c = $('#join-code').value.trim().toUpperCase();
    if (c.length >= 4) joinRoom(c, 'player');
  });
  $('#join-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#b-join').click(); });

  /* ------------------------------------------------------------ 重新整理後回到原房間（伺服器保留座位 30 秒） */
  var RESUME_KEY = 'dot-garden:resume';
  function saveResume() { try { if (R.view) { if (w.GameBackend) w.GameBackend.rememberRoom(); w.sessionStorage.setItem(RESUME_KEY, JSON.stringify({ code: R.view.code, at: Date.now() })); } } catch (e) { /* 忽略 */ } }
  function clearResume() { try { if (w.GameBackend) w.GameBackend.forgetRoom(); w.sessionStorage.removeItem(RESUME_KEY); } catch (e) { /* 忽略 */ } }
  w.setInterval(function () { if (R.view) saveResume(); }, 4000);
  w.addEventListener('pagehide', saveResume);
  (function () {
    var r = null;
    try { r = JSON.parse(w.sessionStorage.getItem(RESUME_KEY) || 'null'); } catch (e) { /* 忽略 */ }
    if (r && r.code && Date.now() - r.at < 28000 && !/[?&]room=/.test(w.location.search)) {
      R.resume = r.code;
      w.setTimeout(function () { App.show('s-lobby'); }, 0);
    } else clearResume();
  }());

  /* ------------------------------------------------------------ 邀請連結進場：先停在大廳確認暱稱 */
  (function () {
    var e = w.GameConfig && w.GameConfig.entry ? w.GameConfig.entry() : null;
    if (e && e.room) {
      R.entry = { code: e.room, token: e.invite, pending: true };
      w.setTimeout(function () { App.show('s-lobby'); }, 0);
      try { w.history.replaceState({ s: 's-home' }, '', w.location.pathname + (w.location.search.replace(/([?&])(room|invite)=[^&]*/g, '$1').replace(/[?&]+$/, '').replace(/\?&+/, '?'))); } catch (er) { /* 忽略 */ }
    }
  }());
  function checkInvite() {
    var e = R.entry;
    O.send('invite:check', { code: e.code, token: e.token }).then(function (r) {
      e.pending = false;
      var gate = $('#invite-gate');
      if (!r.ok && e.token) { UI.toast(errText(r.code)); R.entry = null; gate.hidden = true; return; }
      e.role = r.ok ? r.role : 'player';
      if (r.ok && r.room) setLobbyType(r.room.type);
      $('#invite-note').textContent = t('lobby.inviteNote', { code: e.code, role: t(e.role === 'spectator' ? 'inv.spec' : 'inv.player') });
      gate.hidden = false;
      $('#nick').focus();
    });
  }
  $('#b-invite-join').addEventListener('click', function () {
    var e = R.entry; if (!e) return;
    joinRoom(e.code, e.role, e.token).then(function (r) { if (r.ok) { R.entry = null; $('#invite-gate').hidden = true; } });
  });
  $('#b-invite-cancel').addEventListener('click', function () { R.entry = null; $('#invite-gate').hidden = true; });

  /* ------------------------------------------------------------ 房間畫面 */
  var side = $('#side');
  function setSideOpen(open) { side.classList.toggle('open', open); if (open) R.unread = 0; paintUnread(); }
  $('#b-side-open').addEventListener('click', function () { setSideOpen(true); });
  $('#b-side-close').addEventListener('click', function () { setSideOpen(false); $('#b-side-open').focus(); });
  function tab(which) {
    ['sum', 'chat'].forEach(function (k) {
      var on = k === which;
      $('#tab-' + k).classList.toggle('on', on); $('#tab-' + k).setAttribute('aria-selected', String(on));
      $('#pane-' + k).classList.toggle('on', on);
    });
    if (which === 'chat') { R.unread = 0; paintUnread(); var cs = $('#chat-scroll')._ui; if (cs) cs.toBottom(); }
  }
  $('#tab-sum').addEventListener('click', function () { tab('sum'); });
  $('#tab-chat').addEventListener('click', function () { tab('chat'); });
  function paintUnread() {
    var n = R.unread;
    [$('#chat-badge'), $('#side-badge')].forEach(function (b) { b.hidden = !n; b.textContent = n; });
  }

  function me() { return R.view && R.view.you; }
  function isPlayer() { return me() && me().role === 'player'; }
  function fmt(ms) { return App.fmt(Math.max(0, ms)); }

  function enterRoomScreen() {
    if (!$('#m-create').hidden) UI.closeModal('#m-create');
    App.mode = 'online';
    side.hidden = false;
    $('#b-side-open').hidden = false;
    if (App.current !== 's-play') App.show('s-play', { focus: false });
    if (w.ServerOutage) w.ServerOutage.setScreen('room');
    var bp = $('#b-pause'); bp.querySelector('.ib-ico').innerHTML = UI.icon('back'); bp.setAttribute('aria-label', t('room.leave')); bp.title = t('room.leave');
  }
  function exitRoomScreen() {
    side.hidden = true; side.classList.remove('open');
    $('#b-side-open').hidden = true;
    $('#ov-wait').hidden = true;
    Game.stop();
    var bp = $('#b-pause'); bp.querySelector('.ib-ico').innerHTML = UI.icon('pause'); bp.setAttribute('aria-label', t('hud.pause')); bp.title = t('hud.pause');
    R.view = null; R.round = 0;
    clearResume();
    App.mode = 'solo';
  }

  O.on('room:sync', function (v) {
    var first = !R.view;
    R.view = v;
    setLobbyType(v.type);
    if (first) { enterRoomScreen(); renderChatAll(v.chat); saveResume(); }
    renderSummary();
    if (v.phase === 'race' && v.round !== R.round) startRace(v);
    else if (v.phase === 'wait') showWait();
    else if (v.phase === 'over') showOver();
    else if (v.phase === 'race') { var showW = R.finished || R.failed || !isPlayer(); $('#ov-wait').hidden = !showW; if (showW) renderRaceWait(); }
    if (App.current !== 's-play') App.show('s-play', { focus: false });
  });

  function startRace(v) {
    R.round = v.round; R.finished = false; R.failed = false; R.lastP = -1;
    $('#ov-wait').hidden = true;
    App.Result.hide();
    var puzzle = LV.custom(v.type, v.tier, v.seed);
    var spectator = !isPlayer();
    Game.startOnline({
      type: v.type, puzzle: puzzle, startAt: v.startAt, clock: O.serverNow, locked: spectator,
      subFn: function () { return (v.name || t('room.code') + ' ' + v.code) + '・' + t('room.limit', { m: Math.round(v.limitMs / 60000) }); },
      timeFn: function () {
        var mine = myResult();
        if (mine && mine.finished) return mine.ms;
        return Math.max(0, Math.min(R.view.limitMs, O.serverNow() - R.view.startAt));
      },
      onProgress: function (p) {
        if (spectator || R.finished) return;
        var q = Math.round(p * 100) / 100;
        if (q !== R.lastP) { R.lastP = q; O.fire('room:progress', { p: q }); }
      },
      onFinish: function (won, info, ms, view) {
        if (spectator) return;
        if (won) {
          O.send('room:submit', { solution: view.solution() }).then(function (r) {
            if (!r.ok) { UI.toast(errText(r.code)); return; }
            R.finished = true;
            renderRaceWait();
            $('#ov-wait').hidden = false;
          });
        } else {
          /* 點點消消步數用完：可以重新挑戰，時間照算 */
          O.fire('room:fail');
          R.failed = true;
          renderRaceWait();
          $('#ov-wait').hidden = false;
        }
      },
      onRestart: function () { R.lastP = -1; }
    });
    if (spectator) {
      $('#b-hint').hidden = true; $('#b-undo').hidden = true; $('#b-restart').hidden = true;
      $('#status').textContent = t('room.specView');
      renderRaceWait(); $('#ov-wait').hidden = false;
    } else $('#b-restart').hidden = false;
  }

  function myResult() { var m = R.view && R.view.members.filter(function (x) { return x.id === me().id; })[0]; return m && m.result; }

  function seatList(v, showReady) {
    var box = h('div', { class: 'seats' });
    v.members.filter(function (m) { return m.role === 'player'; }).forEach(function (m) {
      var row = h('div', { class: 'seat' });
      row.appendChild(h('span', { class: 'nm', text: m.name + (m.id === me().id ? '（' + t('room.you') + '）' : '') }));
      if (m.host) row.appendChild(h('span', { class: 'pill', text: t('room.host') }));
      if (!m.connected) row.appendChild(h('span', { class: 'no', text: t('room.offline') }));
      else if (showReady) row.appendChild(h('span', { class: m.ready || m.host ? 'ok' : 'no', html: m.ready || m.host ? UI.icon('check') : '…' }));
      box.appendChild(row);
    });
    return box;
  }

  function btn(label, cls, fn, disabled) { var b = h('button', { type: 'button', class: 'btn ' + (cls || ''), text: label, disabled: disabled || null }); b.addEventListener('click', fn); return b; }

  function showWait() {
    Game.stop();
    $('#ov-wait').classList.remove('peek');
    App.Result.hide();
    R.round = 0;
    var v = R.view;
    $('#play-title').classList.remove('split');
    $('#play-title').textContent = v.name || t('room.code') + ' ' + v.code;
    $('#hud-sub').textContent = t('type.' + v.type) + '・' + t('tier.' + v.tier);
    $('#hud-time').textContent = '0:00';
    $('#status').textContent = '';
    ['#b-hint', '#b-undo', '#b-restart'].forEach(function (q) { $(q).hidden = true; });
    $('#goals').hidden = true; $('#hud-moves').hidden = true; $('#zoom-ctl').hidden = true;
    $('#board-host').innerHTML = '';
    var c = $('#wait-card'); c.innerHTML = '';
    c.appendChild(h('h3', { text: t('room.seats') }));
    c.appendChild(seatList(v, true));
    if (me().host) {
      c.appendChild(h('div', { class: 'field-label', text: t('room.settings') }));
      var tr = h('div'); c.appendChild(tr);
      UI.seg(tr, { value: v.tier, items: function () { return [0, 1, 2, 3, 4].map(function (i) { return { value: i, label: t('tier.' + i) }; }); }, onChange: function (x) { O.fire('room:options', { tier: +x }); } });
    } else c.appendChild(h('p', { class: 'muted', text: t('type.' + v.type) + '・' + t('tier.' + v.tier) + '・' + t('room.waitHost') }));
    var btns = h('div', { class: 'btns' });
    if (isPlayer()) {
      var others = v.members.filter(function (m) { return m.role === 'player' && m.connected && !m.host; });
      if (me().host) btns.appendChild(btn(t('room.start'), 'primary', function () { O.send('room:start').then(function (r) { if (!r.ok) UI.toast(r.code === 'needReady' ? t('room.needReady') : errText(r.code)); }); }, !others.every(function (m) { return m.ready; })));
      else { var mine = v.members.filter(function (m) { return m.id === me().id; })[0]; btns.appendChild(btn(t(mine.ready ? 'room.unready' : 'room.ready'), mine.ready ? '' : 'primary', function () { O.fire('room:ready', { ready: !mine.ready }); })); }
    } else c.appendChild(h('p', { class: 'muted', text: t('room.youSpec') }));
    btns.appendChild(btn(t('room.invite'), '', openInvite, !isPlayer()));
    btns.appendChild(btn(t('room.leave'), 'ghost', leaveRoom));
    c.appendChild(btns);
    $('#ov-wait').hidden = false;
    var ws = $('#ov-wait .scrollbox'); if (ws && ws._ui) ws._ui.update();
  }

  function renderRaceWait() {
    var v = R.view, c = $('#wait-card'); c.innerHTML = '';
    $('#ov-wait').classList.toggle('peek', !!(v && v.phase === 'race' && !R.failed));
    if (!v || v.phase !== 'race') return;
    if (!isPlayer()) { c.appendChild(h('h3', { text: t('room.specView') })); }
    else if (R.finished) { var mr = myResult(); c.appendChild(h('h3', { text: t('room.waitOthers') })); if (mr) c.appendChild(h('p', { class: 'muted', text: t('room.finished', { t: fmt(mr.ms) }) })); }
    else if (R.failed) {
      c.appendChild(h('h3', { text: t('room.failedDots') }));
      var b = h('div', { class: 'btns' });
      b.appendChild(btn(t('room.retryDots'), 'primary', function () { R.failed = false; $('#ov-wait').hidden = true; Game.g && Game.g.view.restart(); if (Game.g) { Game.g.over = false; } }));
      c.appendChild(b);
    }
    c.appendChild(progressList(v));
  }

  function progressList(v) {
    var list = h('div', { class: 'plist' });
    v.members.filter(function (m) { return m.role === 'player'; }).forEach(function (m) {
      var r = m.result || { progress: 0 };
      var it = h('div', { class: 'pl' + (m.id === me().id ? ' me' : '') + (m.connected ? '' : ' off') });
      var top = h('div', { class: 'top' });
      top.appendChild(h('span', { class: 'nm', text: m.name }));
      if (m.host) top.appendChild(h('span', { class: 'tag2', text: t('room.host') }));
      if (m.id === me().id) top.appendChild(h('span', { class: 'tag2', text: t('room.you') }));
      it.appendChild(top);
      if (v.phase === 'race' || v.phase === 'over') {
        it.appendChild(h('div', { class: 'bar', html: '<i style="width:' + Math.round((r.finished ? 1 : r.progress) * 100) + '%"></i>' }));
        it.appendChild(h('small', { text: !m.connected ? t('room.offline') : r.finished ? t('room.finished', { t: fmt(r.ms) }) : t('room.solving', { p: Math.round(r.progress * 100) }) }));
      } else it.appendChild(h('small', { text: m.ready || m.host ? t('room.ready') : '…' }));
      list.appendChild(it);
    });
    return list;
  }

  function renderSummary() {
    var v = R.view, b = $('#sum-body'); b.innerHTML = '';
    var top = h('div', { class: 'sum-room' });
    top.innerHTML = '<span>' + t('room.code') + '</span><b>' + v.code + '</b><span>' + t('type.' + v.type) + '・' + t('tier.' + v.tier) + '</span>';
    b.appendChild(top);
    if (!isPlayer()) b.appendChild(h('p', { class: 'muted small', text: t('room.youSpec') }));
    b.appendChild(progressList(v));
    var specs = v.members.filter(function (m) { return m.role === 'spectator'; });
    if (specs.length) b.appendChild(h('p', { class: 'muted small', text: t('room.spectator') + '：' + specs.map(function (m) { return m.name; }).join('、') }));
    var acts = h('div', { class: 'side-actions' });
    if (v.phase !== 'race') {
      if (isPlayer()) acts.appendChild(btn(t('room.stand'), 'small', function () { O.fire('room:stand'); }));
      else acts.appendChild(btn(t('room.sit'), 'small', function () { O.fire('room:sit'); }));
    }
    acts.appendChild(btn(t('room.invite'), 'small', openInvite, !isPlayer()));
    acts.appendChild(btn(t('room.leave'), 'small ghost', leaveRoom));
    b.appendChild(acts);
  }

  function showOver() {
    var v = R.view;
    if (Game.g) { Game.g.over = true; Game.g.view.setLocked(true); }
    $('#ov-wait').hidden = true;
    if (R.resultShownRound === v.round && R.resultDismissed) { renderOverCard(); return; }
    var rows = v.standings || [], mine = rows.filter(function (r) { return r.id === me().id; })[0];
    var html = '<ol>' + rows.map(function (r) {
      return '<li class="' + (r.id === me().id ? 'me' : '') + '"><span class="rk">' + r.rank + '</span><span class="nm">' + esc(r.name) + '</span><span>' + (r.finished ? fmt(r.ms) : Math.round(r.progress * 100) + '%') + '</span></li>';
    }).join('') + '</ol>';
    var voted = v.rematch.indexOf(me().id) >= 0, players = v.members.filter(function (m) { return m.role === 'player' && m.connected; }).length;
    App.Result.show({
      title: mine ? (mine.finished ? (mine.rank === 1 ? t('res.win') : t('res.rank') + ' ' + mine.rank) : t('res.dnf')) : t('room.specView'),
      sub: t('type.' + v.type) + '・' + t('tier.' + v.tier),
      stars: null,
      stats: mine ? [{ label: t('res.rank'), value: mine.rank + ' / ' + rows.length }, { label: t('res.time'), value: mine.finished ? fmt(mine.ms) : '—' }] : [],
      rankHtml: html,
      next: null,
      again: { label: voted ? t('room.rematchVotes', { a: v.rematch.length, b: players }) : t('room.rematch'), primary: true, disabled: !isPlayer() || voted, fn: function () { O.fire('room:rematch'); } },
      room: function () { R.resultDismissed = true; App.Result.hide(); if (me().host) O.fire('room:reset'); else renderOverCard(); },
      note: '',
      home: function () { leaveRoom(true); }
    });
    if (R.resultShownRound !== v.round) { R.resultShownRound = v.round; R.resultDismissed = false; if (w.GameAnalytics) w.GameAnalytics.end({ result: mine && mine.rank === 1 ? 'win' : 'lose' }); }
  }
  function renderOverCard() {
    var v = R.view, c = $('#wait-card'); c.innerHTML = '';
    $('#ov-wait').classList.remove('peek');
    c.appendChild(h('h3', { text: t('room.waitHost') }));
    c.appendChild(progressList(v));
    var btns = h('div', { class: 'btns' });
    var voted = v.rematch.indexOf(me().id) >= 0, players = v.members.filter(function (m) { return m.role === 'player' && m.connected; }).length;
    if (isPlayer()) btns.appendChild(btn(voted ? t('room.rematchVotes', { a: v.rematch.length, b: players }) : t('room.rematch'), 'primary', function () { O.fire('room:rematch'); }, voted));
    btns.appendChild(btn(t('room.leave'), 'ghost', leaveRoom));
    c.appendChild(btns);
    $('#ov-wait').hidden = false;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function leaveRoom(toHome) {
    O.fire('room:leave');
    exitRoomScreen();
    if (toHome === true) { O.disconnect(); App.show('s-home'); }
    else App.show('s-lobby', { replace: true });
  }
  function roomGone(code) {
    exitRoomScreen();
    UI.toast(code === 'empty' ? t('room.closedNote') : errText(code || 'gone'), 3200);
    App.show('s-lobby', { replace: true });
  }
  O.on('room:closed', function (p) { roomGone(p && p.code); });
  O.on('room:error', function (p) { if (p && p.code === 'gone' && R.view) roomGone('gone'); });

  /* ------------------------------------------------------------ 房間聊天 */
  function sysText(x) {
    if (typeof x === 'string') return x;
    var name = x.n || '';
    if (x.k === 'created') return name + ' ' + (I18N.lang === 'en' ? 'opened the room' : I18N.lang === 'zh-CN' ? '开了房间' : '開了房間');
    if (x.k === 'joined') return name + ' ' + (I18N.lang === 'en' ? 'joined' : '加入了') + '（' + t(x.r === 'spectator' ? 'room.spectator' : 'room.player') + '）';
    if (x.k === 'left') return name + ' ' + (I18N.lang === 'en' ? 'left' : I18N.lang === 'zh-CN' ? '离开了' : '離開了');
    if (x.k === 'offline') return name + ' ' + t('room.offline');
    return '';
  }
  function chatNode(m) {
    var d = h('div', { class: 'm' + (m.sys ? ' sys' : '') });
    if (m.sys) d.textContent = sysText(m.text);
    else { d.appendChild(h('b', { text: m.name + (m.mine ? '（' + t('room.you') + '）' : '') + '：' })); d.appendChild(doc.createTextNode(m.text)); }
    return d;
  }
  function renderChatAll(list) {
    var log = $('#chat-log'); log.innerHTML = '';
    (list || []).forEach(function (m) { log.appendChild(chatNode(m)); });
    var cs = $('#chat-scroll')._ui; if (cs) cs.toBottom();
  }
  O.on('room:chat', function (p) {
    var cs = $('#chat-scroll')._ui, near = cs ? cs.nearBottom() : true;
    $('#chat-log').appendChild(chatNode(p.message));
    if (near && cs) cs.toBottom();
    var visible = $('#pane-chat').classList.contains('on') && (side.classList.contains('open') || w.getComputedStyle(side).position !== 'absolute');
    if (!visible && !p.message.mine) { R.unread++; paintUnread(); }
  });
  $('#chat-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('#chat-input').value.trim();
    if (!v) return;
    O.fire('room:chat', { text: v });
    $('#chat-input').value = '';
  });

  /* ------------------------------------------------------------ 邀請 */
  var invRole = UI.seg('#inv-role', { value: 'player', items: function () { return [{ value: 'player', html: '<span><b>' + t('inv.player') + '</b><br><small>' + t('inv.playerSub') + '</small></span>' }, { value: 'spectator', html: '<span><b>' + t('inv.spec') + '</b><br><small>' + t('inv.specSub') + '</small></span>' }]; } });
  var invTtl = UI.seg('#inv-ttl', { value: 30, items: function () { return [10, 30, 120].map(function (m) { return { value: m, label: m >= 60 ? (m / 60) + (I18N.lang === 'en' ? ' h' : ' 小時') : m + (I18N.lang === 'en' ? ' min' : ' 分鐘') }; }); } });
  function inviteUrl(token) { var u = w.GameConfig.inviteUrl(R.view.code, token); try { return w.GameBackend ? w.GameBackend.pinInvite(u) : u; } catch (e) { return u; } }
  function renderInvites() {
    var box = $('#inv-list'); box.innerHTML = '';
    var list = (R.view && R.view.invites) || [];
    if (!list.length) { box.appendChild(h('p', { class: 'muted small', text: t('inv.none') })); return; }
    list.forEach(function (i) {
      var url = inviteUrl(i.token), it = h('div', { class: 'inv-item' });
      it.appendChild(h('div', { text: t(i.role === 'spectator' ? 'inv.spec' : 'inv.player') + '・' + t('inv.expires', { t: new Date(i.expiresAt - (O.serverNow() - Date.now())).toLocaleTimeString(I18N.htmlLang, { hour: '2-digit', minute: '2-digit' }) }) }));
      it.appendChild(h('code', { text: url }));
      var row = h('div', { class: 'row' });
      var bc = btn(t('inv.copy'), 'small', function () {
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { UI.toast(t('inv.copied')); }).catch(function () { UI.toast(url, 5000); });
      });
      row.appendChild(bc);
      if (navigator.share) row.appendChild(btn(t('inv.share'), 'small', function () { navigator.share({ url: url, title: t('app.name') }).catch(function () { /* 取消 */ }); }));
      row.appendChild(btn(t('inv.revoke'), 'small ghost', function () { O.send('room:revokeInvite', { token: i.token }).then(function () { w.setTimeout(renderInvites, 150); }); }));
      it.appendChild(row);
      box.appendChild(it);
    });
  }
  function openInvite() {
    if (!isPlayer()) return;
    invRole.rebuild(); invTtl.rebuild();
    renderInvites();
    UI.openModal('#m-invite');
  }
  $('#b-inv-make').addEventListener('click', function () {
    O.send('room:invite', { role: invRole.value, ttl: invTtl.value }).then(function (r) {
      if (!r.ok) return UI.toast(errText(r.code));
      w.setTimeout(renderInvites, 200);
      var url = inviteUrl(r.token);
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { UI.toast(t('inv.copied')); }).catch(function () { /* 不支援 */ });
    });
  });
  O.on('room:sync', function () { if (!$('#m-invite').hidden) renderInvites(); });

  /* ------------------------------------------------------------ 大廳聊天室 */
  if (w.LobbyChat) {
    var LC = w.LobbyChat.create({
      game: 'dot-garden', mount: '#app', watch: '#s-lobby',
      lang: function () { return I18N.lang; },
      getName: function () { return nick(); },
      setName: function (n) { S.nick = n; $('#nick').value = n; },
      join: function (name) { O.fire('lobbychat:join', { name: name }); },
      leave: function () { O.fire('lobbychat:leave'); },
      send: function (text, name) { O.fire('lobbychat:send', { text: text, name: name }); },
      joinRoom: function (code) { joinRoom(code, 'player'); }
    });
    w.LobbyChatUI = LC;
    O.on('status', function (s) { LC.setConnected(s.status === 'connected'); });
    O.on('lobbychat:history', function (p) { LC.history(p.history, p.online); });
    O.on('lobbychat:msg', function (p) { LC.add(p.msg); });
    O.on('lobbychat:online', function (p) { LC.online(p.online); });
    O.on('lobbychat:error', function (p) { LC.error(p.code); });
    if (S.settings.lobbyChat === false) LC.setEnabled(false);
  }

  w.addEventListener('langchange', function () {
    newTier.rebuild(); paintLobbyTitle(); renderRooms(allRooms);
    if (R.view) { renderSummary(); if (R.view.phase === 'wait') showWait(); else if (R.view.phase === 'race') renderRaceWait(); else if (R.view.phase === 'over' && !$('#ov-result').hidden) showOver(); }
    var cs = $('#chat-log'); if (R.view) renderChatAll(R.view.chat); void cs;
  });

  /* 從玩法的模式頁進來時，開房預設選該玩法 */
  w.OnlineUI = { leaveRoom: function () { leaveRoom(false); }, presetType: setLobbyType };
}(window));
