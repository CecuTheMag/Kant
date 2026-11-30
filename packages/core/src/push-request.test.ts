import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSodium } from './sodium.js';
import { signPushRequest } from './index.js';

// The relay verifies these exact strings (packages/relay/src/pushAuth.ts).
test('push requests are signed by the identity over the relay\'s domain-separated strings', async () => {
  const sodium = await getSodium();
  const kp = sodium.crypto_sign_keypair();
  const identity = { publicKeyHex: sodium.to_hex(kp.publicKey), privateKey: kp.privateKey };
  const verify = (sig: string, message: string) =>
    sodium.crypto_sign_verify_detached(sodium.from_hex(sig), new TextEncoder().encode(message), kp.publicKey);

  const sub = await signPushRequest(identity, { type: 'fcm', token: 't0k3n' }) as any;
  assert.equal(sub.identityKeyHex, identity.publicKeyHex);
  assert.equal(sub.type, 'fcm');
  assert.equal(sub.token, 't0k3n');
  assert.match(sub.nonce, /^[0-9a-f]{32}$/);
  assert.ok(Math.abs(Date.now() - sub.timestamp) < 5000);
  assert.equal(verify(sub.sig, `kant-push-subscribe|${sub.timestamp}|${sub.nonce}|fcm|t0k3n`), true);

  const unsub = await signPushRequest(identity) as any;
  assert.equal(unsub.token, undefined);
  assert.notEqual(unsub.nonce, sub.nonce);
  assert.equal(verify(unsub.sig, `kant-push-unsubscribe|${unsub.timestamp}|${unsub.nonce}`), true);
});

// A wake request must be signed over a string that names the target, so it
// cannot be replayed to wake anyone else (packages/relay/src/pushAuth.ts).
test('a wake request is signed by the sender over a string that names the target', async () => {
  const sodium = await getSodium();
  const kp = sodium.crypto_sign_keypair();
  const identity = { publicKeyHex: sodium.to_hex(kp.publicKey), privateKey: kp.privateKey };
  const target = 'cd'.repeat(32);
  let sent: any;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: any, init: any) => {
    sent = { url: String(_url), body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ ok: true, woke: false, reason: 'episode' }), { status: 200 });
  }) as typeof fetch;
  try {
    const { requestWake } = await import('./index.js');
    const answer = await requestWake(0, target, 'https://relay.example', identity);
    assert.deepEqual(answer, { woke: false, reason: 'episode' });
    assert.equal(sent.url, 'https://relay.example/push/wake');
    assert.equal(sent.body.identityKeyHex, identity.publicKeyHex);
    assert.equal(sent.body.target, target);
    const message = `kant-push-wake|${sent.body.timestamp}|${sent.body.nonce}|${target}`;
    assert.equal(sodium.crypto_sign_verify_detached(sodium.from_hex(sent.body.sig), new TextEncoder().encode(message), kp.publicKey), true);
    // the signature does not carry over to a different target
    const other = `kant-push-wake|${sent.body.timestamp}|${sent.body.nonce}|${'ef'.repeat(32)}`;
    assert.equal(sodium.crypto_sign_verify_detached(sodium.from_hex(sent.body.sig), new TextEncoder().encode(other), kp.publicKey), false);

    // an unreachable relay yields null, never an exception
    globalThis.fetch = (async () => { throw new Error('offline'); }) as typeof fetch;
    assert.equal(await requestWake(0, target, 'https://relay.example', identity), null);
  } finally {
    globalThis.fetch = realFetch;
  }
});
