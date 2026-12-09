'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const { runInNewContext } = require('node:vm');
const { createBackendRouter } = require('./backend-router.js');
const { join } = require('node:path');

const cloudflare = { id: 'cloudflare', url: 'https://test.workers.dev' };
const render = { id: 'render', url: 'https://test.onrender.com' };

test('consults the preferred endpoint first in either direction', async () => {
  for (const [primary, standby] of [[cloudflare, render], [render, cloudflare]]) {
    const seen = [];
    const route = createBackendRouter({
      primary,
      standby,
      probe: async endpoint => { seen.push(endpoint.id); return true; }
    });
    assert.equal(await route.select(), primary.url);
    assert.deepEqual(seen, [primary.id]);
  }
});

test('simultaneous opens share one decision and the selected standby is sticky', async () => {
  const seen = [];
  const route = createBackendRouter({
    primary: render,
    standby: cloudflare,
    probe: async endpoint => { seen.push(endpoint.id); return endpoint === cloudflare; }
  });
  assert.deepEqual(await Promise.all([route.select(), route.select()]), [cloudflare.url, cloudflare.url]);
  assert.equal(await route.select(), cloudflare.url);
  assert.deepEqual(seen, ['render', 'cloudflare']);
  assert.equal(route.pinInvite(new URL('https://example.org/?room=ABCD')).search,
    '?room=ABCD&backend=cloudflare');
});

test('an invitation stays on its configured backend even if it differs from the preferred provider', async () => {
  const route = createBackendRouter({
    primary: cloudflare,
    standby: render,
    pin: 'render',
    probe: async () => assert.fail('Pinned invitations should use their assigned backend directly')
  });
  assert.equal(await route.select(), render.url);
});

test('a failed attempt can be retried without changing room routing', async () => {
  let available = false;
  const route = createBackendRouter({
    primary: cloudflare,
    standby: render,
    pin: 'unknown',
    probe: async endpoint => available && endpoint === render
  });
  assert.equal(await route.select(), null);
  available = true;
  assert.equal(await route.select(), render.url);
});

/* 前端 public/js/backend-routing.js：點點花園只用 Render 與 Cloudflare，兩者都走 Socket.IO 的 WebSocket */
const siteSource = readFileSync(join(__dirname, '..', 'public', 'js', 'backend-routing.js'), 'utf8');

function siteEndpoints(location, extra = {}) {
  let options;
  const store = new Map();
  const window = {
    location: new URL(location),
    sessionStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    WebSocket: class {},
    createBackendRouter(o) { options = o; return { select: async () => o.endpoints[0].url, pinInvite: u => u }; },
    ...extra
  };
  runInNewContext(siteSource, { window, URL, URLSearchParams, EventTarget, MessageEvent: class {}, CloseEvent: class {}, Event: class {} });
  return { options, window };
}

test('點點花園：Render 優先，Cloudflare 備援，皆為 Socket.IO WebSocket 路徑', () => {
  const { options } = siteEndpoints('https://pjh-eric.github.io/dot-garden/');
  assert.deepEqual(JSON.parse(JSON.stringify(options.endpoints.map(e => e.id))), ['render', 'cloudflare']);
  assert.equal(options.endpoints[0].url, 'https://dot-garden.onrender.com');
  assert.equal(options.endpoints[1].url, 'https://dot-garden-backup.eric-games.workers.dev');
  assert.ok(options.endpoints.every(e => e.websocketPath === '/socket.io/?EIO=4&transport=websocket'));
  assert.equal(options.endpoints[0].timeoutMs, 60000);
});

test('本機、?server= 與其他網域不啟用主備切換', () => {
  for (const url of ['http://localhost:3110/', 'https://pjh-eric.github.io/dot-garden/?server=https://x.test', 'https://example.com/dot-garden/']) {
    assert.equal(siteEndpoints(url).options, undefined, url);
  }
});

test('GameBackend：託管網址走所選後端、其他網址原樣回傳', async () => {
  const { window } = siteEndpoints('https://pjh-eric.github.io/dot-garden/');
  assert.equal(await window.GameBackend.select('https://dot-garden.onrender.com'), 'https://dot-garden.onrender.com');
  assert.equal(await window.GameBackend.select('https://other.example'), 'https://other.example');
});
