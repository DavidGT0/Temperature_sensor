// Service worker: lets the dashboard open without internet, and shows push alerts while it is closed.
//
// Offline strategy:
//  - page   (the app's HTML): network first, so a new deploy shows at once; the saved copy when offline.
//  - asset  (hashed JS/CSS/fonts, icons): cache first; a file name changes whenever its content does.
//  - api    (readings, alerts, settings): network first; offline, the last saved answer, marked with
//           an X-Offline-Saved-At header so the page can say the data is not live.
const VERSION = 'v1';
const SHELL_CACHE = `shell-${VERSION}`;
const DATA_CACHE = `data-${VERSION}`;
const MAX_ASSETS = 80;
const MAX_DATA = 30;
const SAVED_AT = 'X-Offline-Saved-At';

function routeFor(url, origin, method, mode) {
    if (method !== 'GET') return null;
    const u = new URL(url);
    if (u.origin === origin) {
        if (mode === 'navigate') return 'page';
        if (u.pathname.startsWith('/assets/') || u.pathname.startsWith('/icons/') || u.pathname === '/manifest.webmanifest') return 'asset';
        return null;
    }
    if (/^\/api\/(status|history|alerts|settings)$/.test(u.pathname)) return 'api';
    return null;
}

function assetUrlsFromHtml(html) {
    return [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]);
}

function fontUrlsFromCss(css) {
    return [...css.matchAll(/url\((\/assets\/[^)]+\.woff2)\)/g)].map(m => m[1]);
}

// Drops the oldest entries (old builds' files) past `max`; the saved page itself is always kept.
async function trim(cacheName, max) {
    const cache = await caches.open(cacheName);
    const keys = (await cache.keys()).filter(k => new URL(k.url).pathname !== '/');
    for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}

// Saves the page, its scripts, styles and fonts, so the very first offline open already works.
async function precache() {
    const cache = await caches.open(SHELL_CACHE);
    const page = await fetch('/', { cache: 'no-store' });
    if (!page.ok) return;
    const html = await page.clone().text();
    await cache.put('/', page);
    const assets = assetUrlsFromHtml(html);
    const fonts = [];
    for (const href of assets.filter(a => a.endsWith('.css'))) {
        const css = await fetch(href).then(r => r.text());
        fonts.push(...fontUrlsFromCss(css));
    }
    await cache.addAll([...new Set([...assets, ...fonts, '/manifest.webmanifest', '/icons/icon-192.png'])]);
}

self.addEventListener('install', (event) => {
    // A failed precache (offline during install) must not block the worker: pages get cached as they are used.
    event.waitUntil(precache().catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keep = [SHELL_CACHE, DATA_CACHE];
        for (const name of await caches.keys()) if (!keep.includes(name)) await caches.delete(name);
        await self.clients.claim();
    })());
});

async function pageResponse(request) {
    const cache = await caches.open(SHELL_CACHE);
    try {
        const fresh = await fetch(request);
        if (fresh.ok) await cache.put('/', fresh.clone());
        return fresh;
    } catch {
        return (await cache.match('/', { ignoreVary: true })) || Response.error();
    }
}

async function assetResponse(request) {
    const cache = await caches.open(SHELL_CACHE);
    const saved = await cache.match(request, { ignoreVary: true });
    if (saved) return saved;
    const fresh = await fetch(request);
    if (fresh.ok) {
        await cache.put(request, fresh.clone());
        trim(SHELL_CACHE, MAX_ASSETS);
    }
    return fresh;
}

async function apiResponse(request) {
    const cache = await caches.open(DATA_CACHE);
    try {
        const fresh = await fetch(request);
        if (fresh.ok) {
            const headers = new Headers(fresh.headers);
            headers.set(SAVED_AT, new Date().toISOString());
            await cache.put(request, new Response(await fresh.clone().blob(), { status: fresh.status, headers }));
            trim(DATA_CACHE, MAX_DATA);
        }
        return fresh;
    } catch (err) {
        const saved = await cache.match(request, { ignoreVary: true });
        if (!saved) throw err;
        // The saved header is only visible to the page on answers that came from here, so it marks offline data.
        const headers = new Headers(saved.headers);
        headers.set('Access-Control-Expose-Headers', SAVED_AT);
        return new Response(await saved.blob(), { status: saved.status, headers });
    }
}

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const route = routeFor(request.url, self.location.origin, request.method, request.mode);
    if (route === 'page') event.respondWith(pageResponse(request));
    else if (route === 'asset') event.respondWith(assetResponse(request));
    else if (route === 'api') event.respondWith(apiResponse(request));
});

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
