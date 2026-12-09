/* tests/online.js — 開真的伺服器，用兩到三個用戶端跑完整線上流程 */
'use strict';
process.env.PORT = process.env.PORT || '3199';
process.env.COUNTDOWN_MS = '200';
const assert = require('assert');
const { io: ioc } = require('socket.io-client');
const L = require('../public/js/rules/levels.js');
const { server } = require('../server.js');
const URL = 'http://localhost:' + process.env.PORT;
const wait = (ms) => new Promise(r => setTimeout(r, ms));

function client(id, name) {
  const s = ioc(URL, { transports: ['websocket'], forceNew: true });
  s.last = null; s.closed = null;
  s.on('room:sync', v => { s.last = v; });
  s.on('room:closed', p => { s.closed = p; });
  s.call = (evt, p) => new Promise(r => s.emit(evt, p || {}, r));
  s.ready = new Promise(r => s.on('connect', () => s.emit('hello', { clientId: id, name }, r)));
  return s;
}
async function until(fn, ms = 3000) { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error('timeout'); await wait(20); } }

(async () => {
  await new Promise(r => server.listen(process.env.PORT, r));
  const a = client('aaaaaaaaaaaaaaaaaaaa', 'Alice'), b = client('bbbbbbbbbbbbbbbbbbbb', 'Bob'), c = client('cccccccccccccccccccc', 'Cat');
  await Promise.all([a.ready, b.ready, c.ready]);

  /* 開房、加入、觀戰 */
  const cr = await a.call('room:create', { name: 'Alice', type: 'line', tier: 1, roomName: '測試房' });
  assert(cr.ok);
  const code = cr.code;
  assert((await b.call('room:join', { code, name: 'Bob' })).role === 'player');
  assert((await c.call('room:join', { code, name: 'Cat', role: 'spectator' })).role === 'spectator');
  await until(() => a.last && a.last.members.length === 3);

  /* 還沒準備不能開始 */
  assert.strictEqual((await a.call('room:start')).code, 'needReady');
  b.emit('room:ready', { ready: true });
  await until(() => a.last.members.find(m => m.name === 'Bob').ready);
  assert((await a.call('room:start')).ok);
  await until(() => b.last.phase === 'race');
  const v = b.last;
  const p = L.custom(v.type, v.tier, v.seed);

  /* 開賽前交卷無效、錯的答案無效 */
  assert.strictEqual((await b.call('room:submit', { solution: p.solution })).code, 'invalid');
  await wait(260);
  assert.strictEqual((await b.call('room:submit', { solution: p.solution.slice(0, 2) })).code, 'badSolution');
  /* 觀戰者不能交卷 */
  assert(!(await c.call('room:submit', { solution: p.solution })).ok);
  assert((await b.call('room:submit', { solution: p.solution })).ok);
  assert((await a.call('room:submit', { solution: p.solution })).ok);
  await until(() => c.last.phase === 'over');
  assert.strictEqual(c.last.standings[0].name, 'Bob');

  /* 再來一局：全員同意自動開賽，題目換新 */
  a.emit('room:rematch'); b.emit('room:rematch');
  await until(() => a.last.phase === 'race' && a.last.round === 2);
  assert.notStrictEqual(a.last.seed, v.seed);

  /* 點點消消：伺服器重播驗證 */
  a.emit('room:leave'); await until(() => b.last.members.length === 2);
  assert(b.last.you.host, '房主離開後換人');
  await wait(260);
  b.emit('room:submit', { solution: L.custom(b.last.type, b.last.tier, b.last.seed).solution });
  await until(() => b.last.phase === 'over');
  b.emit('room:reset'); await until(() => b.last.phase === 'wait');
  /* 房內不能改玩法，只能改難度 */
  b.emit('room:options', { type: 'dots', tier: 0 }); await until(() => b.last.tier === 0);
  assert.strictEqual(b.last.type, 'line', '房內不能改玩法');
  /* 用房號加入別種玩法的房間會被擋 */
  c.emit('room:leave'); await until(() => !b.last.members.find(m => m.name === 'Cat'));
  assert.strictEqual((await c.call('room:join', { code: b.last.code, name: 'Cat', type: 'flow' })).code, 'wrongType');
  assert((await c.call('room:join', { code: b.last.code, name: 'Cat', type: 'line', role: 'spectator' })).ok, '同玩法可以加入');
  c.emit('room:leave'); await wait(60);
  b.emit('room:leave'); await wait(80);
  const dr = await b.call('room:create', { name: 'Bob', type: 'dots', tier: 0 });
  assert(dr.ok);
  assert((await b.call('room:start')).ok);
  await until(() => b.last.phase === 'race'); await wait(260);
  const DG = globalThis.DG, pz = L.custom('dots', 0, b.last.seed), st = DG.dots.create(pz.def), moves = [];
  while (!st.over) { const m = DG.dots.bestMove(st); moves.push(m); DG.dots.apply(st, m); }
  const sr = await b.call('room:submit', { solution: moves });
  assert.strictEqual(sr.ok, st.won, 'dots replay');

  /* 邀請：私人房一定要有效邀請；撤銷後失效；觀戰邀請只能觀戰 */
  const pr = await b.call('room:create', { name: 'Bob', private: true, type: 'pix', tier: 0 });
  const pcode = pr.code;
  assert.strictEqual((await c.call('room:join', { code: pcode, name: 'Cat' })).code, 'revoked');
  const inv = await b.call('room:invite', { role: 'spectator', ttl: 10 });
  assert((await c.call('invite:check', { code: pcode, token: inv.token })).ok);
  assert.strictEqual((await c.call('room:join', { code: pcode, token: inv.token, name: 'Cat2', role: 'player' })).role, 'spectator');
  c.emit('room:leave'); await wait(80);
  await b.call('room:revokeInvite', { token: inv.token });
  assert.strictEqual((await c.call('invite:check', { code: pcode, token: inv.token })).code, 'revoked');

  /* 只剩觀戰者時房間立刻關閉，邀請失效，重新連線不會復活 */
  const inv2 = await b.call('room:invite', { role: 'spectator', ttl: 10 });
  await c.call('room:join', { code: pcode, token: inv2.token, name: 'Cat' });
  b.emit('room:leave');
  await until(() => c.closed);
  assert.strictEqual((await c.call('invite:check', { code: pcode, token: inv2.token })).code, 'gone');
  assert.strictEqual((await b.call('room:join', { code: pcode, name: 'Bob' })).code, 'gone');

  /* 斷線保留座位：重新連上回到原位 */
  const r3 = await a.call('room:create', { name: 'Alice', type: 'flow', tier: 0 });
  a.disconnect();
  await wait(100);
  const a2 = client('aaaaaaaaaaaaaaaaaaaa', 'Alice'); await a2.ready;
  const back = await a2.call('room:join', { code: r3.code, name: 'Alice' });
  assert(back.ok && back.role === 'player');
  await until(() => a2.last && a2.last.you.host);

  [a2, b, c].forEach(s => s.disconnect());
  server.close();
  console.log('線上流程測試全部通過');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
