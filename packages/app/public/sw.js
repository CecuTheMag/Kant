/* Kant service worker — handles Web Push notifications when the tab is closed. */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  if (!e.data) return;
  let payload;
  try { payload = e.data.json(); } catch { payload = { title: 'Kant', body: e.data.text() }; }

  e.waitUntil((async () => {
    // The relay's wake is only "something is waiting". If a Kant window is on
    // screen it already holds its own relay connection and shows the message
    // itself, so a notification now would be a duplicate on top of the app.
    // (Browsers only allow a silent push while a window is visible, which is
    // exactly this case.)
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (windows.some((w) => w.visibilityState === 'visible')) return;

    const title = payload.title ?? 'Kant';
    await self.registration.showNotification(title, {
      body: payload.body ?? 'New message',
      icon: '/favicon.png',
      badge: '/favicon.png',
      // One generic notification, replaced in place by the next wake. The page
      // closes it as soon as it is connected (localNotify.clearWakeNotification).
      tag: payload.tag ?? 'kant-wake',
      renotify: false,
      data: payload.data ?? {},
      silent: false,
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow('/');
    })
  );
});
