import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WakeGate, WAKE_DEFAULTS, wakeOutcome } from './wakeGate.js';

const A = 'a'.repeat(64);   // the device that is asleep
const S1 = '1'.repeat(64);  // senders
const S2 = '2'.repeat(64);
const MIN = 60_000;

test('the first request for a sleeping device wakes it', () => {
  const gate = new WakeGate();
  assert.deepEqual(gate.decide(A, S1, 0, false), { allow: true });
});

test('a reachable device is never woken: the sender can deliver directly', () => {
  const gate = new WakeGate();
  assert.deepEqual(gate.decide(A, S1, 0, true), { allow: false, reason: 'reachable' });
});

test('the reported bug: repeated requests while the device stays away wake it once, not every 40 seconds', () => {
  const gate = new WakeGate();
  let wakes = 0;
  // A contact asks every 40 s for ten minutes while the phone sleeps.
  for (let t = 0; t <= 10 * MIN; t += 40_000) {
    if (gate.decide(A, S1, t, false).allow) wakes++;
  }
  assert.equal(wakes, 1);
});

test('a device that stays away is woken once more after the repeat window, in case the first wake was lost', () => {
  const gate = new WakeGate();
  assert.equal(gate.decide(A, S1, 0, false).allow, true);
  assert.deepEqual(gate.decide(A, S1, WAKE_DEFAULTS.repeatMs - 1, false), { allow: false, reason: 'episode' });
  assert.equal(gate.decide(A, S1, WAKE_DEFAULTS.repeatMs, false).allow, true);
});

test('once the device has been seen again, the next absence is a new episode and wakes it again', () => {
  const gate = new WakeGate();
  assert.equal(gate.decide(A, S1, 0, false).allow, true);
  gate.noteSeen(A, 2 * MIN);                       // it reconnected…
  assert.equal(gate.decide(A, S1, 3 * MIN, false).allow, true); // …then dropped off again
});

test('being seen before the wake does not reopen the episode', () => {
  const gate = new WakeGate();
  gate.noteSeen(A, 0);
  assert.equal(gate.decide(A, S1, MIN, false).allow, true);
  assert.deepEqual(gate.decide(A, S1, 2 * MIN, false), { allow: false, reason: 'episode' });
});

test('even a new episode respects the cooldown', () => {
  const gate = new WakeGate({ cooldownMs: 30_000 });
  assert.equal(gate.decide(A, S1, 0, false).allow, true);
  gate.noteSeen(A, 1_000);
  assert.deepEqual(gate.decide(A, S1, 10_000, false), { allow: false, reason: 'cooldown' });
  assert.equal(gate.decide(A, S1, 31_000, false).allow, true);
});

test('a reachable check counts as seeing the device', () => {
  const gate = new WakeGate();
  assert.equal(gate.decide(A, S1, 0, false).allow, true);
  gate.decide(A, S1, 2 * MIN, true);               // sender found it online
  assert.equal(gate.decide(A, S1, 3 * MIN, false).allow, true);
});

test('one sender cannot use wakes to pester other people', () => {
  const gate = new WakeGate({ senderLimit: 3, senderWindowMs: 60 * MIN });
  const victims = ['b', 'c', 'd', 'e'].map(c => c.repeat(64));
  const results = victims.map((v, i) => gate.decide(v, S1, i * MIN, false));
  assert.deepEqual(results.map(r => r.allow), [true, true, true, false]);
  assert.deepEqual(results[3], { allow: false, reason: 'sender_limit' });
  // another sender is unaffected, and the window slides
  assert.equal(gate.decide('f'.repeat(64), S2, 4 * MIN, false).allow, true);
  assert.equal(gate.decide('9'.repeat(64), S1, 61 * MIN, false).allow, true);
});

test('a refused request does not use up the sender\'s allowance or restart the device\'s clocks', () => {
  const gate = new WakeGate({ senderLimit: 3 });
  assert.equal(gate.decide(A, S1, 0, false).allow, true);
  for (let i = 1; i <= 5; i++) assert.equal(gate.decide(A, S1, i * 1000, false).allow, false);
  // only one wake was spent, so a second recipient still fits…
  assert.equal(gate.decide('b'.repeat(64), S1, 10_000, false).allow, true);
  // …and so does a re-wake of the first device later: five refusals cost nothing.
  // and the repeat window is measured from the real wake, not from the refused asks
  assert.equal(gate.decide(A, S1, WAKE_DEFAULTS.repeatMs, false).allow, true);
});

test('the legacy lookup path has no sender to rate limit but obeys every other rule', () => {
  const gate = new WakeGate();
  assert.equal(gate.decide(A, null, 0, false).allow, true);
  assert.equal(gate.decide(A, null, 5 * MIN, false).allow, false);
});

test('a wake that could not be delivered is taken back, so the next request may try again', () => {
  const gate = new WakeGate({ senderLimit: 1 });
  assert.equal(gate.decide(A, S1, 0, false).allow, true);
  gate.rollback(A, S1, 0);
  // not held off by the episode rule, and the sender was not charged for it
  assert.equal(gate.decide(A, S1, 31_000, false).allow, true);
});

test('rollback only undoes the wake it was asked about', () => {
  const gate = new WakeGate();
  assert.equal(gate.decide(A, S1, 0, false).allow, true);
  gate.rollback(A, S1, 12345);                     // some other wake
  assert.deepEqual(gate.decide(A, S1, 31_000, false), { allow: false, reason: 'episode' });
});

test('forgetting a device clears its history', () => {
  const gate = new WakeGate();
  assert.equal(gate.decide(A, S1, 0, false).allow, true);
  gate.forget(A);
  assert.equal(gate.decide(A, S1, 1_000, false).allow, true);
});

test('prune drops stale records without changing decisions', () => {
  const gate = new WakeGate();
  gate.decide(A, S1, 0, false);
  gate.prune(WAKE_DEFAULTS.repeatMs + 1);
  assert.equal(gate.decide(A, S1, WAKE_DEFAULTS.repeatMs + 2, false).allow, true);
});

test('a wake is reported as sent only when it really left, not merely when the gate allowed it', () => {
  assert.deepEqual(wakeOutcome({ allow: true }, true), { woke: true });
  // allowed, but no push subscription / proxy down / push service refused it
  assert.deepEqual(wakeOutcome({ allow: true }, false), { woke: false, reason: 'not_delivered' });
  // refused by the gate: its reason is passed through, whatever the delivery flag says
  assert.deepEqual(wakeOutcome({ allow: false, reason: 'episode' }, false), { woke: false, reason: 'episode' });
  assert.deepEqual(wakeOutcome({ allow: false, reason: 'reachable' }, true), { woke: false, reason: 'reachable' });
});
