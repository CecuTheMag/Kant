import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { probeRelay } from './index.js';

// probeRelay must accept ANY relay host that answers like a relay (there is no
// approved-host list) and say why when one can't be used.

let gatewayHits = 0;
const server = createServer((req, res) => {
  if (req.url === '/ok/relay-info') {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ peerId: '12D3KooWabc', multiaddr: '/dns4/example.test/tcp/9443/tls/ws/p2p/12D3KooWabc' }));
  } else if (req.url === '/flaky/relay-info') {
    // First request: relay still starting behind the proxy. Then fine.
    if (gatewayHits++ === 0) { res.statusCode = 502; res.end('bad gateway'); return; }
    res.end(JSON.stringify({ peerId: 'p', multiaddr: '/m' }));
  } else if (req.url === '/down/relay-info') {
    res.statusCode = 502; res.end('bad gateway');
  } else if (req.url === '/web/relay-info') {
    res.statusCode = 404; res.end('not found');
  } else if (req.url === '/html/relay-info') {
    res.end('<html>hello</html>');
  } else if (req.url === '/partial/relay-info') {
    res.end(JSON.stringify({ peerId: 'only-a-peer-id' }));
  } else if (req.url === '/hang/relay-info') {
    // never answers
  } else {
    res.statusCode = 404; res.end();
  }
});
await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
after(() => { server.closeAllConnections?.(); server.close(); });

test('a host that answers like a relay is accepted, whatever its name or port', async () => {
  const r = await probeRelay(`${base}/ok`);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.info.peerId, '12D3KooWabc');
});

test('a trailing slash on the address is fine', async () => {
  assert.equal((await probeRelay(`${base}/ok/`)).ok, true);
});

test('a gateway error is retried once, so a relay mid-restart still connects', async () => {
  gatewayHits = 0;
  assert.equal((await probeRelay(`${base}/flaky`)).ok, true);
});

test('a relay that stays down is reported as an HTTP error, not "unreachable"', async () => {
  const r = await probeRelay(`${base}/down`);
  assert.deepEqual(r, { ok: false, reason: 'http', status: 502 });
});

test('a web server that is not a relay says so', async () => {
  assert.deepEqual(await probeRelay(`${base}/web`), { ok: false, reason: 'http', status: 404 });
  assert.deepEqual(await probeRelay(`${base}/html`), { ok: false, reason: 'not-a-relay' });
  assert.deepEqual(await probeRelay(`${base}/partial`), { ok: false, reason: 'not-a-relay' });
});

test('a host that never answers times out instead of hanging', async () => {
  const t = Date.now();
  const r = await probeRelay(`${base}/hang`, { timeoutMs: 300, attempts: 2 });
  assert.deepEqual(r, { ok: false, reason: 'timeout' });
  assert.ok(Date.now() - t < 3000);
});

test('nothing listening reports no-answer', async () => {
  const r = await probeRelay('http://127.0.0.1:1', { timeoutMs: 1000 });
  assert.deepEqual(r, { ok: false, reason: 'no-answer' });
});
