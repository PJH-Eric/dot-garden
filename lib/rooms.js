/* lib/rooms.js — 線上同題競速的房間、席位、邀請與判定（與傳輸層無關，方便測試）
 *
 * 規則：
 *   - 每房最多 6 名玩家、20 名觀戰者；玩家席位滿了，用「下場」邀請進來的人改成觀戰
 *   - 房主選玩法與難度；全部玩家按「準備好了」，房主才能開始
 *   - 開始時伺服器產生種子與開賽時間點（3 秒後），所有人解同一題
 *   - 交卷由伺服器重新驗證答案（點點消消會整串重播），用時 = 交卷時間 − 開賽時間
 *   - 全部玩家完成或時限到就結算：完成者依用時排名，未完成者依進度排名
 *   - 房間以「入座的玩家」為準：主動離開立刻移除；斷線保留座位 30 秒；
 *     入座玩家數變成 0 就立刻關閉房間、撤銷邀請，關閉的房間不會因重新連線而復活
 */
'use strict';
const crypto = require('crypto');
const L = require('../public/js/rules/levels.js');
const DG = globalThis.DG;
const { censor } = require('./lobby-chat.js');

const MAX_PLAYERS = 6;
const MAX_SPECTATORS = 20;
const COUNTDOWN_MS = Number(process.env.COUNTDOWN_MS || 3000);
const LIMIT_MS = { flow: 300000, dots: 300000, line: 240000, pix: 300000 };
const GRACE_MS = 30000;
const TTL_CHOICES = [10, 30, 120];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function cleanText(s, max) {
  return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, '').replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}
function sanitizeName(s, fallback) { return censor(cleanText(s, 12)) || fallback || 'Player'; }

/** 驗證答案。回傳 true／false */
function verify(type, puzzle, sol) {
  try {
    if (type === 'flow') return DG.flow.check(puzzle, sol).ok === true;
    if (type === 'line') return DG.line.check(puzzle, sol).ok === true;
    if (type === 'pix') return DG.pix.check(puzzle, sol).ok === true;
    if (type === 'dots') {
      if (!Array.isArray(sol) || sol.length > 200) return false;
      const r = DG.dots.replay(puzzle.def, sol);
      return r.ok && r.st.won;
    }
  } catch (e) { /* 格式錯誤 */ }
  return false;
}

class Room {
  constructor(code, hostId, opts) {
    this.code = code;
    this.name = censor(cleanText(opts.roomName, 20));
    this.private = !!opts.private;
    this.hostId = hostId;
    this.type = L.TYPES.includes(opts.type) ? opts.type : 'flow';
    this.tier = [0, 1, 2, 3, 4].includes(+opts.tier) ? +opts.tier : 1;
    this.members = new Map();
    this.invites = new Map();
    this.phase = 'wait';
    this.seed = null; this.puzzle = null; this.startAt = 0; this.limitMs = 0; this.round = 0;
    this.results = new Map();
    this.rematch = new Set();
    this.chat = [];
    this.closed = false;
    this.createdAt = opts.now;
  }

  players() { return [...this.members.values()].filter(m => m.role === 'player'); }
  spectators() { return [...this.members.values()].filter(m => m.role === 'spectator'); }
  seatCount() { return this.players().length; }
  member(id) { return this.members.get(id) || null; }

  system(text, now) { this.pushChat({ sys: true, text, ts: now }); }
  pushChat(m) { this.chat.push(m); if (this.chat.length > 40) this.chat.shift(); return m; }

  add(id, name, role, now) {
    const m = { id, name, role, ready: false, connected: true, offAt: 0, joinedAt: now };
    this.members.set(id, m);
    if (!this.members.has(this.hostId) || this.member(this.hostId).role !== 'player') this.pickHost();
    return m;
  }

  /** 加入（含重新連線）。opts: { name, role, token, now } */
  join(id, opts) {
    if (this.closed) return { ok: false, code: 'gone' };
    const now = opts.now;
    const old = this.member(id);
    if (old) {
      old.connected = true; old.offAt = 0;
      if (opts.name) old.name = sanitizeName(opts.name, old.name);
      return { ok: true, member: old, reconnected: true };
    }
    if (opts.type && opts.type !== this.type && !opts.token) return { ok: false, code: 'wrongType' };
    let want = opts.role === 'spectator' ? 'spectator' : 'player';
    if (this.private || opts.token) {
      const inv = this.checkInvite(opts.token, now);
      if (!inv.ok) {
        if (this.private) return inv;
      } else {
        if (inv.invite.role === 'spectator') want = 'spectator';
        inv.invite.uses++;
      }
    }
    let downgraded = false;
    if (want === 'player' && (this.seatCount() >= MAX_PLAYERS || this.phase !== 'wait' && this.phase !== 'over')) {
      want = 'spectator'; downgraded = true;
    }
    if (want === 'spectator' && this.spectators().length >= MAX_SPECTATORS) return { ok: false, code: 'full' };
    const m = this.add(id, sanitizeName(opts.name), want, now);
    return { ok: true, member: m, downgraded };
  }

  /** 主動離開：立刻移除。回傳 { ok, emptied } */
  leave(id, now) {
    const m = this.member(id);
    if (!m) return { ok: false };
    this.members.delete(id);
    this.rematch.delete(id);
    if (this.phase === 'race' && m.role === 'player') {
      const r = this.results.get(id);
      if (r && !r.finished) r.left = true;
    }
    if (this.seatCount() === 0) { this.close(); return { ok: true, emptied: true, name: m.name }; }
    if (id === this.hostId) this.pickHost();
    this.checkRaceEnd(now);
    this.maybeRematch(now);
    return { ok: true, name: m.name };
  }

  disconnect(id, now) {
    const m = this.member(id);
    if (!m) return;
    if (m.role === 'spectator') { this.members.delete(id); return; }
    m.connected = false; m.offAt = now; m.ready = false;
  }

  pickHost() {
    const ps = this.players().filter(p => p.connected);
    const next = ps[0] || this.players()[0];
    if (next) this.hostId = next.id;
  }

  close() {
    this.closed = true;
    this.phase = 'closed';
    for (const inv of this.invites.values()) inv.revoked = true;
  }

  /* ----------------------------------------------------------- 邀請 */
  createInvite(id, opts) {
    const m = this.member(id);
    if (!m || m.role !== 'player') return { ok: false, code: 'notHost' };
    const ttl = TTL_CHOICES.includes(+opts.ttl) ? +opts.ttl : 30;
    const token = crypto.randomBytes(12).toString('hex');
    const inv = { token, role: opts.role === 'spectator' ? 'spectator' : 'player', expiresAt: opts.now + ttl * 60000, revoked: false, uses: 0, by: id };
    this.invites.set(token, inv);
    /* 清掉過期的 */
    for (const [k, v] of this.invites) if (v.revoked || v.expiresAt < opts.now) if (k !== token) this.invites.delete(k);
    return { ok: true, invite: inv };
  }
  revokeInvite(id, token) {
    const inv = this.invites.get(token);
    if (!inv) return { ok: false, code: 'invalid' };
    if (id !== this.hostId && id !== inv.by) return { ok: false, code: 'notHost' };
    inv.revoked = true;
    this.invites.delete(token);
    return { ok: true };
  }
  checkInvite(token, now) {
    if (this.closed) return { ok: false, code: 'gone' };
    const inv = this.invites.get(String(token || ''));
    if (!inv) return { ok: false, code: 'revoked' };
    if (inv.revoked) return { ok: false, code: 'revoked' };
    if (inv.expiresAt < now) return { ok: false, code: 'expired' };
    return { ok: true, invite: inv };
  }

  /* ----------------------------------------------------------- 準備與設定 */
  setReady(id, ready) {
    const m = this.member(id);
    if (!m || m.role !== 'player' || (this.phase !== 'wait' && this.phase !== 'over')) return { ok: false, code: 'invalid' };
    m.ready = !!ready;
    return { ok: true };
  }
  setOptions(id, opts) {
    if (id !== this.hostId) return { ok: false, code: 'notHost' };
    if (this.phase !== 'wait' && this.phase !== 'over') return { ok: false, code: 'invalid' };
    /* 玩法在開房時就固定，房內不能切換 */
    if (opts.tier != null && [0, 1, 2, 3, 4].includes(+opts.tier)) this.tier = +opts.tier;
    return { ok: true };
  }
  becomePlayer(id) {
    const m = this.member(id);
    if (!m || m.role === 'player') return { ok: false, code: 'invalid' };
    if (this.phase === 'race' || this.phase === 'countdown') return { ok: false, code: 'invalid' };
    if (this.seatCount() >= MAX_PLAYERS) return { ok: false, code: 'full' };
    m.role = 'player'; m.ready = false;
    return { ok: true, member: m };
  }
  becomeSpectator(id) {
    const m = this.member(id);
    if (!m || m.role !== 'player') return { ok: false, code: 'invalid' };
    if (this.phase === 'race' || this.phase === 'countdown') return { ok: false, code: 'invalid' };
    if (this.spectators().length >= MAX_SPECTATORS) return { ok: false, code: 'full' };
    m.role = 'spectator'; m.ready = false;
    this.rematch.delete(id);
    if (this.seatCount() === 0) { this.close(); return { ok: true, emptied: true }; }
    if (id === this.hostId) this.pickHost();
    return { ok: true, member: m };
  }

  /* ----------------------------------------------------------- 比賽 */
  start(id, now) {
    if (id !== this.hostId) return { ok: false, code: 'notHost' };
    if (this.phase !== 'wait' && this.phase !== 'over') return { ok: false, code: 'invalid' };
    const ps = this.players().filter(p => p.connected);
    if (!ps.length || !ps.every(p => p.ready || p.id === id)) return { ok: false, code: 'needReady' };
    this.launch(now);
    return { ok: true };
  }
  launch(now) {
    this.round++;
    this.seed = this.code + '-' + this.round + '-' + crypto.randomBytes(4).toString('hex');
    this.puzzle = L.custom(this.type, this.tier, this.seed);
    this.startAt = now + COUNTDOWN_MS;
    this.limitMs = LIMIT_MS[this.type];
    this.phase = 'race';
    this.results = new Map();
    this.finishSeq = 0;
    this.rematch.clear();
    for (const p of this.players()) { p.ready = false; this.results.set(p.id, { finished: false, ms: 0, progress: 0, fails: 0 }); }
  }
  progress(id, p, now) {
    const r = this.results.get(id);
    if (!r || this.phase !== 'race' || r.finished || now < this.startAt) return { ok: false };
    r.progress = Math.max(0, Math.min(0.99, Number(p) || 0));
    return { ok: true };
  }
  fail(id) {
    const r = this.results.get(id);
    if (!r || this.phase !== 'race' || r.finished) return { ok: false };
    r.fails++;
    r.progress = 0;
    return { ok: true };
  }
  submit(id, sol, now) {
    const r = this.results.get(id);
    if (!r || this.phase !== 'race') return { ok: false, code: 'invalid' };
    if (r.finished) return { ok: true, already: true };
    if (now < this.startAt) return { ok: false, code: 'invalid' };
    if (!verify(this.type, this.puzzle, sol)) return { ok: false, code: 'badSolution' };
    r.finished = true; r.ms = now - this.startAt; r.progress = 1; r.seq = ++this.finishSeq;
    this.checkRaceEnd(now);
    return { ok: true, ms: r.ms };
  }
  checkRaceEnd(now) {
    if (this.phase !== 'race') return false;
    const seated = this.players().map(p => p.id);
    const all = seated.length > 0 && seated.every(pid => { const r = this.results.get(pid); return !r || r.finished; });
    if (all || now >= this.startAt + this.limitMs) { this.phase = 'over'; this.endedAt = now; return true; }
    return false;
  }
  standings() {
    const rows = [];
    for (const [id, r] of this.results) {
      const m = this.member(id);
      rows.push({ id, name: m ? m.name : '—', finished: r.finished, ms: r.ms, seq: r.seq || 0, progress: r.progress, left: !m });
    }
    rows.sort((a, b) => (b.finished - a.finished) || (a.finished ? (a.ms - b.ms) || (a.seq - b.seq) : b.progress - a.progress));
    /* 完成者依先後各自一個名次；未完成者進度相同就同名次 */
    let rank = 0, prev = null;
    rows.forEach((r, i) => { const key = r.finished ? 'f' + r.seq : 'p' + r.progress; if (key !== prev) rank = i + 1; prev = key; r.rank = rank; });
    return rows;
  }
  voteRematch(id, now) {
    const m = this.member(id);
    if (!m || m.role !== 'player' || this.phase !== 'over') return { ok: false, code: 'invalid' };
    this.rematch.add(id);
    return { ok: true, started: this.maybeRematch(now) };
  }
  maybeRematch(now) {
    if (this.phase !== 'over') return false;
    const ps = this.players().filter(p => p.connected);
    if (ps.length && ps.every(p => this.rematch.has(p.id))) { this.launch(now); return true; }
    return false;
  }
  backToWait(id) {
    if (id !== this.hostId || this.phase !== 'over') return { ok: false, code: 'notHost' };
    this.phase = 'wait'; this.rematch.clear();
    for (const p of this.players()) p.ready = false;
    return { ok: true };
  }

  say(id, text, now) {
    const m = this.member(id);
    if (!m) return { ok: false };
    const body = censor(cleanText(text, 80));
    if (!body) return { ok: false, code: 'empty' };
    if (m.lastSay && now - m.lastSay < 600) return { ok: false, code: 'slow' };
    m.lastSay = now;
    return { ok: true, message: this.pushChat({ name: m.name, text: body, ts: now, role: m.role, id: m.id }) };
  }

  /** 每秒呼叫：時限、斷線逾時 */
  step(now) {
    let changed = false;
    for (const m of [...this.members.values()]) {
      if (!m.connected && m.offAt && now - m.offAt > GRACE_MS) {
        this.members.delete(m.id);
        this.rematch.delete(m.id);
        changed = true;
        if (this.seatCount() === 0) { this.close(); return { changed: true, closed: true }; }
        if (m.id === this.hostId) this.pickHost();
      }
    }
    if (this.checkRaceEnd(now)) changed = true;
    if (this.maybeRematch(now)) changed = true;
    return { changed, closed: false };
  }

  brief() {
    return { code: this.code, name: this.name, type: this.type, tier: this.tier, players: this.seatCount(), max: MAX_PLAYERS, spectators: this.spectators().length, phase: this.phase };
  }

  viewFor(id, now) {
    const me = this.member(id);
    return {
      code: this.code, name: this.name, private: this.private, type: this.type, tier: this.tier,
      phase: this.phase, round: this.round, seed: this.phase === 'race' || this.phase === 'over' ? this.seed : null,
      startAt: this.startAt, limitMs: this.limitMs, serverNow: now, hostId: this.hostId,
      you: me ? { id: me.id, role: me.role, host: me.id === this.hostId } : null,
      members: [...this.members.values()].map(m => ({
        id: m.id, name: m.name, role: m.role, ready: m.ready, connected: m.connected, host: m.id === this.hostId,
        result: this.results.get(m.id) ? { finished: this.results.get(m.id).finished, ms: this.results.get(m.id).ms, progress: this.results.get(m.id).progress, fails: this.results.get(m.id).fails } : null
      })),
      standings: this.phase === 'over' ? this.standings() : null,
      rematch: [...this.rematch],
      invites: me && me.role === 'player' ? [...this.invites.values()].filter(i => !i.revoked && i.expiresAt > now && (i.by === id || id === this.hostId)).map(i => ({ token: i.token, role: i.role, expiresAt: i.expiresAt })) : [],
      chat: this.chat.slice(-30).map(c => ({ sys: !!c.sys, name: c.name, text: c.text, ts: c.ts, mine: c.id === id }))
    };
  }
}

class RoomStore {
  constructor() { this.rooms = new Map(); }
  code() {
    for (;;) {
      let c = '';
      for (let i = 0; i < 5; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
      if (!this.rooms.has(c)) return c;
    }
  }
  create(hostId, opts) {
    const room = new Room(this.code(), hostId, opts);
    room.add(hostId, sanitizeName(opts.name), 'player', opts.now);
    room.hostId = hostId;
    this.rooms.set(room.code, room);
    return room;
  }
  get(code) { const r = this.rooms.get(String(code || '').toUpperCase()); return r && !r.closed ? r : null; }
  remove(code) { this.rooms.delete(code); }
  list() { return [...this.rooms.values()].filter(r => !r.private && !r.closed).map(r => r.brief()); }
  size() { return this.rooms.size; }
  all() { return [...this.rooms.values()]; }
}

module.exports = { Room, RoomStore, verify, sanitizeName, MAX_PLAYERS, MAX_SPECTATORS, GRACE_MS, LIMIT_MS, TTL_CHOICES };
