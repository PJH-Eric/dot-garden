/* cloudflare/smoke.cjs — 對 Cloudflare 備援後端（wrangler dev 或已部署的 workers.dev）跑一場完整線上對局
 * 用法：node cloudflare/smoke.cjs [https://dot-garden-backup.eric-games.workers.dev]
 * 預設連 http://127.0.0.1:8787（先 npx wrangler dev --port 8787）。只用 WebSocket，與前端備援連線方式相同。
 */
'use strict';
const assert = require('assert');
const { io: ioc } = require('socket.io-client');
const L = require('../public/js/rules/levels.js');
const URL = (process.argv[2] || process.env.CF_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000) { const t0 = Date.now(); while (!fn()) { if (Date.now() - t0 > ms) throw new Error('timeout'); await wait(50); } }

function client(id, name) {
  const s = ioc(URL, { transports: ['websocket'], forceNew: true, timeout: 15000 });
  s.last = null;
  s.on('room:sync', v => { s.last = v; });
  s.call = (evt, p) => new Promise(r => s.emit(evt, p || {}, r));
  s.ready = new Promise((res, rej) => { s.on('connect', () => s.emit('hello', { clientId: id, name }, res)); s.on('connect_error', rej); });
  return s;
}

(async () => {
  const health = await fetch(URL + '/health').then(r => r.json());
  assert.strictEqual(health.ok, true);
  const a = client('smokeaaaaaaaaaaaaaaaa', 'Alice'), b = client('smokebbbbbbbbbbbbbbbb', 'Bob');
  await Promise.all([a.ready, b.ready]);
  const cr = await a.call('room:create', { name: 'Alice', type: 'line', tier: 0, roomName: 'CF 備援' });
  assert(cr.ok, '建房');
  assert((await b.call('room:join', { code: cr.code, name: 'Bob' })).role === 'player', '加入');
  b.emit('room:ready', { ready: true });
  await until(() => a.last && a.last.members.length === 2 && a.last.members.find(m => m.name === 'Bob').ready);
  assert((await a.call('room:start')).ok, '開賽');
  await until(() => b.last.phase === 'race');
  const p = L.custom(b.last.type, b.last.tier, b.last.seed);
  await wait(3300);
  assert((await b.call('room:submit', { solution: p.solution })).ok, 'Bob 交卷');
  assert((await a.call('room:submit', { solution: p.solution })).ok, 'Alice 交卷');
  await until(() => a.last.phase === 'over');
  assert.strictEqual(a.last.standings[0].name, 'Bob');
  a.close(); b.close();
  console.log('Cloudflare 備援後端實測通過：', URL);
  process.exit(0);
})().catch(e => { console.error('失敗：', e.message); process.exit(1); });
