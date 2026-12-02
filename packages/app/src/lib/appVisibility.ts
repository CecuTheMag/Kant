/**
 * Is the app really on screen?
 *
 * In a browser, `document.visibilityState` answers that. On Android it cannot:
 * Kant's connection lives in the page's JavaScript, and Chromium stops running a
 * hidden page's timers — with the screen off the page's heartbeat went silent
 * about a minute after the app stopped, a dropped relay link was never repaired,
 * and no notification could work. MainActivity therefore keeps telling the
 * WebView its window is visible, which keeps the page running, and as a result
 * the page reports itself "visible" even while the app is in the background.
 *
 * So on Android the real answer comes from the native lifecycle (Capacitor's
 * appStateChange: active between onStart and onStop). Everywhere else this
 * falls back to the document. Every "should I notify?" or "has the user seen
 * this?" decision must go through here, never straight to the document.
 */
import { Capacitor } from '@capacitor/core';

const nativeAndroid = (): boolean => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

/** Assume on screen until the native layer says otherwise: the app starts in front. */
let nativeActive = true;
let started = false;
const listeners = new Set<() => void>();

function start(): void {
  if (started) return;
  started = true;
  if (!nativeAndroid()) return;
  void (async () => {
    try {
      const { App } = await import('@capacitor/app');
      nativeActive = (await App.getState()).isActive;
      await App.addListener('appStateChange', ({ isActive }) => {
        nativeActive = isActive;
        for (const listener of [...listeners]) listener();
      });
    } catch {
      // Plugin unavailable: keep trusting the document.
      nativeActive = true;
    }
  })();
}

// Begin listening as soon as the module loads, so the first message that arrives
// already sees the true state.
start();

/** True when the person cannot currently see the app. */
export function isAppHidden(): boolean {
  start();
  if (nativeAndroid()) return !nativeActive;
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

/**
 * Call `handler` whenever the app moves between foreground and background (read
 * the new state with {@link isAppHidden}). Returns an unsubscribe function.
 */
export function onAppVisibilityChange(handler: () => void): () => void {
  start();
  listeners.add(handler);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', handler);
  return () => {
    listeners.delete(handler);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', handler);
  };
}
