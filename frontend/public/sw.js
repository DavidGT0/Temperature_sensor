// Service worker: makes the dashboard installable and shows push alerts while it is closed.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
    let data;
    try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data && event.data.text() }; }
    event.waitUntil(self.registration.showNotification(data.title || 'IoT Monitor', {
        body: data.body || '',
        tag: data.tag,
        renotify: Boolean(data.tag),
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-72.png',
        dir: 'rtl',
        lang: 'he',
    }));
});

// Tapping a notification focuses the open dashboard, or opens it.
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil((async () => {
        const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const existing = all.find(c => new URL(c.url).origin === self.location.origin);
        if (existing) return existing.focus();
        return self.clients.openWindow('/#alerts');
    })());
});
