/**
 * When may the relay wake a sleeping device?
 *
 * A wake is a push notification that says "something is waiting for you". It is
 * only honest, and only tolerable, when something really is waiting. The relay
 * used to send one whenever anybody looked an offline identity up. Every online
 * client looks all of its contacts up every 20 seconds to keep its routes fresh,
 * so a single idle contact with Kant open made the phone buzz "New message"
 * roughly every 40 seconds, forever, with nothing to read. Dismissing the
 * notification only made the next one arrive.
 *
 * Now a wake is requested explicitly, by a sender holding an undelivered message
 * (`POST /push/wake`), and this gate decides whether to honour it:
 *
 *  - never when the device is reachable: the sender can simply deliver;
 *  - once per offline "episode": after a wake, further requests are ignored until
 *    the device has been seen again, because another buzz cannot bring it back
 *    sooner and the first notification is still there to be tapped;
 *  - but not forever: if the device stays away, one more wake is allowed after
 *    `repeatMs`, in case the first never arrived;
 *  - never faster than `cooldownMs`, whatever else says yes;
 *  - and no single sender may spend more than `senderLimit` wakes per
 *    `senderWindowMs`, so an identity cannot be used to pester other people.
 *
 * Pure logic, no I/O: the relay feeds it the facts and it answers yes or no.
 */

export type WakeVerdict =
  | { allow: true }
  | { allow: false; reason: 'reachable' | 'cooldown' | 'episode' | 'sender_limit' };

/**
 * What actually happened to a wake request, as reported back to the sender.
 * `woke: true` only when the push really left for the device: the gate saying
 * yes is not enough, since the wake can still fail (no push subscription, push
 * proxy down, push service refusing it).
 */
export type WakeOutcome = { woke: true } | { woke: false; reason: string };

export function wakeOutcome(verdict: WakeVerdict, delivered: boolean): WakeOutcome {
  if (!verdict.allow) return { woke: false, reason: verdict.reason };
  return delivered ? { woke: true } : { woke: false, reason: 'not_delivered' };
}

export interface WakeGateOptions {
  /** Hard floor between two wakes for one device. */
  cooldownMs?: number;
  /** While the device stays away, how long before one more wake is allowed. */
  repeatMs?: number;
  /** Wakes one sender may trigger per window, across all recipients. */
  senderLimit?: number;
  senderWindowMs?: number;
}

export const WAKE_DEFAULTS = {
  cooldownMs: 30_000,
  repeatMs: 15 * 60_000,
  senderLimit: 30,
  senderWindowMs: 60 * 60_000,
} as const;

export class WakeGate {
  private readonly cooldownMs: number;
  private readonly repeatMs: number;
  private readonly senderLimit: number;
  private readonly senderWindowMs: number;

  /** target identity -> when it was last woken */
  private readonly lastWake = new Map<string, number>();
  /** target identity -> when it was last known to be connected */
  private readonly lastSeen = new Map<string, number>();
  /** sender identity -> times of wakes it caused inside the window */
  private readonly senderWakes = new Map<string, number[]>();

  constructor(options: WakeGateOptions = {}) {
    this.cooldownMs = options.cooldownMs ?? WAKE_DEFAULTS.cooldownMs;
    this.repeatMs = options.repeatMs ?? WAKE_DEFAULTS.repeatMs;
    this.senderLimit = options.senderLimit ?? WAKE_DEFAULTS.senderLimit;
    this.senderWindowMs = options.senderWindowMs ?? WAKE_DEFAULTS.senderWindowMs;
  }

  /** The device holds a live connection or has just registered: it is not asleep. */
  noteSeen(target: string, now: number): void {
    this.lastSeen.set(target, now);
  }

  /** Forget a device, e.g. when it removes its push subscription. */
  forget(target: string): void {
    this.lastWake.delete(target);
    this.lastSeen.delete(target);
  }

  /**
   * May `sender` wake `target` now? A yes is recorded: the caller must then
   * really send the wake (or the device would be silently skipped next time).
   * `sender` is null for the legacy lookup-triggered path, which has no
   * identity to rate limit.
   */
  decide(target: string, sender: string | null, now: number, reachable: boolean): WakeVerdict {
    if (reachable) {
      this.noteSeen(target, now);
      return { allow: false, reason: 'reachable' };
    }

    const last = this.lastWake.get(target);
    if (last !== undefined) {
      if (now - last < this.cooldownMs) return { allow: false, reason: 'cooldown' };
      const seenSince = (this.lastSeen.get(target) ?? -Infinity) > last;
      if (!seenSince && now - last < this.repeatMs) return { allow: false, reason: 'episode' };
    }

    if (sender !== null) {
      const recent = (this.senderWakes.get(sender) ?? []).filter(t => now - t < this.senderWindowMs);
      if (recent.length >= this.senderLimit) {
        this.senderWakes.set(sender, recent);
        return { allow: false, reason: 'sender_limit' };
      }
      recent.push(now);
      this.senderWakes.set(sender, recent);
    }

    this.lastWake.set(target, now);
    return { allow: true };
  }

  /**
   * The wake the gate just allowed (at `at`) was never delivered. Take it back:
   * the device heard nothing, so it must not be held off for the rest of the
   * episode, and the sender must not be charged for it.
   */
  rollback(target: string, sender: string | null, at: number): void {
    if (this.lastWake.get(target) === at) this.lastWake.delete(target);
    if (sender === null) return;
    const times = this.senderWakes.get(sender);
    if (!times) return;
    const i = times.lastIndexOf(at);
    if (i >= 0) times.splice(i, 1);
    if (!times.length) this.senderWakes.delete(sender);
  }

  /** Drop records that can no longer change a decision. */
  prune(now: number): void {
    // Older than repeatMs, a wake can no longer trigger the cooldown or the
    // episode rule, so it cannot change any decision.
    for (const [target, at] of this.lastWake) {
      if (now - at > this.repeatMs) this.lastWake.delete(target);
    }
    for (const [target, at] of this.lastSeen) {
      if (now - at > this.repeatMs * 2 && !this.lastWake.has(target)) this.lastSeen.delete(target);
    }
    for (const [sender, times] of this.senderWakes) {
      const recent = times.filter(t => now - t < this.senderWindowMs);
      if (recent.length) this.senderWakes.set(sender, recent);
      else this.senderWakes.delete(sender);
    }
  }
}
