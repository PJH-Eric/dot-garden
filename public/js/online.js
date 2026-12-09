/* online.js — Socket.IO 連線包裝
 * 連線位置只從 GameConfig 取得；只有進入線上大廳／房間才會連線，離開線上模式就斷開。
 * 首頁、單機、每日挑戰完全不碰網路。
 */
(function (w) {
  'use strict';
  var Config = w.GameConfig, socket = null, loading = null, listeners = {}, status = 'idle', offset = 0, gen = 0;
  var EVENTS = ['lobby:rooms', 'room:sync', 'room:chat', 'room:error', 'room:closed', 'room:left',
    'lobbychat:history', 'lobbychat:msg', 'lobbychat:online', 'lobbychat:error'];

  function emitLocal(evt, p) { (listeners[evt] || []).slice().forEach(function (f) { try { f(p); } catch (e) { console.error(e); } }); }
  function on(evt, f) { (listeners[evt] || (listeners[evt] = [])).push(f); }
  function setStatus(s) { status = s; if (w.ServerOutage) w.ServerOutage.state(s); emitLocal('status', { status: s }); }

  function loadScript(base) {
    if (w.io) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = base + '/socket.io/socket.io.js'; s.async = true;
      s.onload = res; s.onerror = function () { loading = null; s.remove(); rej(new Error('unreachable')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  function hello() {
    return new Promise(function (res) {
      var t0 = Date.now();
      socket.emit('hello', { clientId: w.Store.clientId, name: w.Store.nick }, function (r) {
        var t1 = Date.now();
        offset = r.serverNow - (t0 + t1) / 2;
        setStatus('connected');
        emitLocal('ready', r);
        res(r);
      });
    });
  }

  function connect() {
    if (!Config || !Config.isOnlineEnabled()) { setStatus('unset'); return Promise.reject(new Error('noServer')); }
    if (socket && socket.connected) return Promise.resolve();
    var my = ++gen;
    setStatus('loading');
    /* 主備後端（Render → Cloudflare）：只在 github.io 生效，其餘環境原樣回傳 Config.serverUrl */
    var picked = w.GameBackend ? w.GameBackend.select(Config.serverUrl) : Config.serverUrl;
    return Promise.resolve(picked).then(function (base) {
      if (my !== gen) throw new Error('cancelled');
      return loadScript(base).then(function () { return base; });
    }).then(function (base) {
      if (my !== gen) throw new Error('cancelled');
      if (socket) { socket.connect(); return; }
      setStatus('connecting');
      socket = w.io(base, { transports: ['websocket', 'polling'], reconnection: true, reconnectionDelay: 800, reconnectionDelayMax: 6000, timeout: 15000 });
      socket.on('connect', function () { hello(); });
      socket.on('disconnect', function () { if (status !== 'idle') setStatus('reconnecting'); });
      socket.on('connect_error', function () { setStatus('error'); });
      EVENTS.forEach(function (evt) { socket.on(evt, function (p) { emitLocal(evt, p); }); });
    }).catch(function (e) { if (e.message !== 'cancelled') setStatus('error'); throw e; });
  }

  function disconnect() {
    gen++;
    if (socket) { socket.disconnect(); }
    setStatus('idle');
  }

  function send(evt, payload, timeout) {
    return new Promise(function (res) {
      if (!socket || !socket.connected) return res({ ok: false, code: 'offline' });
      var done = false, timer = w.setTimeout(function () { if (!done) { done = true; res({ ok: false, code: 'timeout' }); } }, timeout || 10000);
      socket.emit(evt, payload || {}, function (r) { if (done) return; done = true; w.clearTimeout(timer); res(r || { ok: true }); });
    });
  }
  function fire(evt, payload) { if (socket && socket.connected) socket.emit(evt, payload || {}); }

  w.Online = {
    connect: connect, disconnect: disconnect, send: send, fire: fire, on: on,
    get status() { return status; },
    serverNow: function () { return Date.now() + offset; },
    toLocal: function (serverTs) { return serverTs - offset; }
  };
}(window));
