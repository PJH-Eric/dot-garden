/*
 * server.js — 點點花園的線上伺服器（同題競速）
 *
 * Express 提供靜態前端與 /health；Socket.IO 負責大廳、房間、比賽與聊天。
 * 用戶端只送「我的答案」，對不對、用時多少都由伺服器重新驗證計算。
 *
 * 環境變數
 *   PORT                 監聽埠（Render 會自動注入），預設 3110
 *   HOST                 監聽介面，預設 0.0.0.0
 *   GAME_ALLOWED_ORIGIN  允許的前端來源，逗號分隔；* 為不限制
 *   COUNTDOWN_MS         開賽倒數（毫秒），預設 3000
 */
'use strict';
const http = require('http');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');
const { RoomStore, sanitizeName } = require('./lib/rooms.js');

const PORT = Number(process.env.PORT || 3110);
const HOST = process.env.HOST || '0.0.0.0';
const STARTED = Date.now();
const ALLOWED = String(process.env.GAME_ALLOWED_ORIGIN || '*').split(',').map(s => s.trim()).filter(Boolean);
const allowAll = ALLOWED.includes('*');
const originOk = (o) => allowAll || !o || ALLOWED.includes(o);

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  const o = req.headers.origin;
  if (o && originOk(o)) { res.setHeader('Access-Control-Allow-Origin', allowAll ? '*' : o); res.setHeader('Vary', 'Origin'); }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.static(path.join(__dirname, 'public'), { setHeaders(res) { res.setHeader('Cache-Control', 'no-cache'); } }));
app.get('/health', (_q, res) => res.json({ ok: true, service: 'dot-garden', uptimeSec: Math.round((Date.now() - STARTED) / 1000), rooms: store.size() }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin(o, cb) { cb(null, originOk(o)); }, methods: ['GET', 'POST'] },
  pingInterval: 20000, pingTimeout: 25000, maxHttpBufferSize: 2e5
});
const lobbyChat = require('./lib/lobby-chat.js').attachSocketIo(io);

const store = new RoomStore();
const roomSockets = new Map();
const lobbySockets = new Set();
const now = () => Date.now();
const setOf = (code) => { let s = roomSockets.get(code); if (!s) { s = new Set(); roomSockets.set(code, s); } return s; };

function syncRoom(room) {
  const t = now();
  for (const s of setOf(room.code)) s.emit('room:sync', room.viewFor(s.data.cid, t));
}
let lobbyTimer = 0;
function syncLobby() {
  if (lobbyTimer) return;
  lobbyTimer = setTimeout(() => {
    lobbyTimer = 0;
    const payload = { rooms: store.list() };
    for (const s of lobbySockets) s.emit('lobby:rooms', payload);
  }, 120);
}
function closeRoom(room, reasonCode) {
  room.close();
  for (const s of setOf(room.code)) { s.emit('room:closed', { code: reasonCode || 'empty' }); s.data.room = null; }
  roomSockets.delete(room.code);
  store.remove(room.code);
  syncLobby();
}
function attach(socket, code) {
  if (socket.data.room && socket.data.room !== code) leaveRoom(socket);
  socket.data.room = code;
  setOf(code).add(socket);
  lobbySockets.delete(socket);
}
function hasOther(room, socket) { return [...setOf(room.code)].some(s => s !== socket && s.connected && s.data.cid === socket.data.cid); }
function detach(socket) { const c = socket.data.room; if (!c) return; const s = roomSockets.get(c); if (s) s.delete(socket); socket.data.room = null; }
function leaveRoom(socket) {
  const room = store.get(socket.data.room);
  detach(socket);
  if (!room || hasOther(room, socket)) return;
  const r = room.leave(socket.data.cid, now());
  if (!r.ok) return;
  if (r.emptied) return closeRoom(room, 'empty');
  room.system({ k: 'left', n: r.name }, now());
  syncRoom(room); syncLobby();
}
const fail = (socket, code, ack) => { socket.emit('room:error', { code: code || 'invalid' }); if (typeof ack === 'function') ack({ ok: false, code: code || 'invalid' }); };

io.on('connection', (socket) => {
  socket.data.cid = null; socket.data.name = 'Player'; socket.data.room = null;

  socket.on('hello', (p, ack) => {
    let id = String((p && p.clientId) || '');
    if (!/^[a-z0-9]{16,40}$/.test(id)) id = crypto.randomBytes(12).toString('hex');
    /* 不直接用用戶端字串當房內代號：雜湊後才是公開 id，避免冒用他人身分 */
    socket.data.cid = crypto.createHash('sha256').update('dg|' + id).digest('hex').slice(0, 20);
    socket.data.name = sanitizeName(p && p.name);
    if (typeof ack === 'function') ack({ ok: true, id: socket.data.cid, serverNow: now() });
  });
  socket.on('time', (_p, ack) => { if (typeof ack === 'function') ack(now()); });
  socket.on('lobby:subscribe', () => { leaveRoom(socket); lobbySockets.add(socket); socket.emit('lobby:rooms', { rooms: store.list() }); });
  socket.on('lobby:unsubscribe', () => lobbySockets.delete(socket));

  socket.on('room:create', (p, ack) => {
    if (!socket.data.cid) return fail(socket, 'invalid', ack);
    p = p || {};
    socket.data.name = sanitizeName(p.name, socket.data.name);
    const room = store.create(socket.data.cid, { name: socket.data.name, roomName: p.roomName, private: !!p.private, type: p.type, tier: p.tier, now: now() });
    attach(socket, room.code);
    room.system({ k: 'created', n: socket.data.name }, now());
    syncRoom(room); syncLobby();
    lobbyChat.roomOpened({ code: room.code, roomName: room.name, host: socket.data.name, isPrivate: room.private });
    if (typeof ack === 'function') ack({ ok: true, code: room.code });
  });

  socket.on('invite:check', (p, ack) => {
    const room = store.get(p && p.code);
    if (typeof ack !== 'function') return;
    if (!room) return ack({ ok: false, code: 'gone' });
    const r = room.checkInvite(p.token, now());
    ack(r.ok ? { ok: true, role: r.invite.role, room: room.brief() } : r);
  });

  socket.on('room:join', (p, ack) => {
    if (!socket.data.cid) return fail(socket, 'invalid', ack);
    p = p || {};
    const room = store.get(p.code);
    if (!room) return fail(socket, 'gone', ack);
    socket.data.name = sanitizeName(p.name, socket.data.name);
    const r = room.join(socket.data.cid, { name: socket.data.name, role: p.role, token: p.token, type: typeof p.type === 'string' ? p.type : null, now: now() });
    if (!r.ok) return fail(socket, r.code, ack);
    attach(socket, room.code);
    if (!r.reconnected) room.system({ k: 'joined', n: r.member.name, r: r.member.role }, now());
    syncRoom(room); syncLobby();
    if (typeof ack === 'function') ack({ ok: true, code: room.code, role: r.member.role, downgraded: !!r.downgraded });
  });

  function inRoom(fn) {
    return (p, ack) => {
      const room = store.get(socket.data.room);
      if (!room) return fail(socket, 'gone', ack);
      fn(room, p || {}, ack);
    };
  }
  const simple = (method) => inRoom((room, p, ack) => {
    const r = method(room, p);
    if (!r || !r.ok) return fail(socket, r && r.code, ack);
    if (r.emptied) return closeRoom(room, 'empty');
    syncRoom(room); syncLobby();
    if (typeof ack === 'function') ack({ ok: true });
  });

  socket.on('room:ready', simple((room, p) => room.setReady(socket.data.cid, p.ready)));
  socket.on('room:options', simple((room, p) => room.setOptions(socket.data.cid, p)));
  socket.on('room:sit', simple((room) => room.becomePlayer(socket.data.cid)));
  socket.on('room:stand', simple((room) => room.becomeSpectator(socket.data.cid)));
  socket.on('room:start', simple((room) => room.start(socket.data.cid, now())));
  socket.on('room:rematch', simple((room) => room.voteRematch(socket.data.cid, now())));
  socket.on('room:reset', simple((room) => room.backToWait(socket.data.cid)));
  socket.on('room:fail', simple((room) => room.fail(socket.data.cid)));

  socket.on('room:progress', inRoom((room, p) => {
    const t = now();
    if (!room.progress(socket.data.cid, p.p, t).ok) return;
    /* 進度只送精簡版本，節流 400ms */
    if (!room._pTimer) room._pTimer = setTimeout(() => { room._pTimer = 0; if (!room.closed) syncRoom(room); }, 400);
  }));
  socket.on('room:submit', inRoom((room, p, ack) => {
    const r = room.submit(socket.data.cid, p.solution, now());
    if (!r.ok) return fail(socket, r.code, ack);
    syncRoom(room); syncLobby();
    if (typeof ack === 'function') ack({ ok: true, ms: r.ms });
  }));
  socket.on('room:chat', inRoom((room, p) => {
    const r = room.say(socket.data.cid, p.text, now());
    if (!r.ok) return;
    for (const s of setOf(room.code)) s.emit('room:chat', { message: Object.assign({}, r.message, { id: undefined, mine: s.data.cid === socket.data.cid }) });
  }));
  socket.on('room:invite', inRoom((room, p, ack) => {
    const r = room.createInvite(socket.data.cid, { role: p.role, ttl: p.ttl, now: now() });
    if (!r.ok) return fail(socket, r.code, ack);
    syncRoom(room);
    if (typeof ack === 'function') ack({ ok: true, token: r.invite.token, role: r.invite.role, expiresAt: r.invite.expiresAt });
  }));
  socket.on('room:revokeInvite', simple((room, p) => room.revokeInvite(socket.data.cid, String(p.token || ''))));
  socket.on('room:leave', () => { leaveRoom(socket); socket.emit('room:left', { ok: true }); });

  socket.on('disconnect', () => {
    lobbySockets.delete(socket);
    const room = store.get(socket.data.room);
    detach(socket);
    if (!room || hasOther(room, socket)) return;
    const m = room.member(socket.data.cid);
    if (!m) return;
    room.disconnect(socket.data.cid, now());
    if (room.seatCount() === 0) return closeRoom(room, 'empty');
    if (m.role === 'player') room.system({ k: 'offline', n: m.name }, now());
    syncRoom(room); syncLobby();
  });
});

/* 每秒推進：時限、斷線逾時、自動再來一局 */
setInterval(() => {
  const t = now();
  for (const room of store.all()) {
    const before = room.phase;
    const r = room.step(t);
    if (r.closed) { closeRoom(room, 'empty'); continue; }
    if (r.changed || room.phase !== before) { syncRoom(room); syncLobby(); }
  }
}, 1000);

function lan() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const n of list || []) if (n.family === 'IPv4' && !n.internal) out.push(n.address);
  return out;
}
function shutdown() { io.close(() => server.close(() => process.exit(0))); setTimeout(() => process.exit(0), 2500).unref(); }
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log('==========================================');
    console.log('  點點花園 伺服器已啟動');
    console.log('==========================================');
    console.log('  這台電腦：  http://localhost:' + PORT);
    for (const ip of lan()) console.log('  同網段：    http://' + ip + ':' + PORT + '   <- 同一個 Wi-Fi 的裝置用這個');
    console.log('  健康檢查：  http://localhost:' + PORT + '/health');
    console.log('  允許來源：  ' + (allowAll ? '不限制（正式環境請設定 GAME_ALLOWED_ORIGIN）' : ALLOWED.join(', ')));
  });
}
module.exports = { app, server, io, store };
