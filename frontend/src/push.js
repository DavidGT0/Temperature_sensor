// Web Push in the browser: register the service worker and subscribe this device to alerts.
import { api } from './api';

export const pushSupported = () =>
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(err => console.error('Service worker failed:', err));
    });
}

function base64UrlToUint8Array(base64Url) {
    const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
    const raw = atob((base64Url + padding).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
}

export async function currentSubscription() {
    if (!pushSupported()) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
}

export async function enablePush(token) {
    if (!pushSupported()) throw new Error('הדפדפן הזה לא תומך בהתראות. באייפון צריך קודם להוסיף את האתר למסך הבית.');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('לא ניתנה הרשאה להתראות. אפשר לשנות את זה בהגדרות הדפדפן.');

    const { publicKey } = await api('/api/push/public-key');
    if (!publicKey) throw new Error('התראות Push לא הוגדרו בשרת.');

    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription())
        || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToUint8Array(publicKey) });
    await api('/api/push/subscribe', { method: 'POST', body: sub.toJSON(), token });
}

export async function disablePush(token) {
    const sub = await currentSubscription();
    if (!sub) return;
    await api('/api/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint }, token });
    await sub.unsubscribe();
}

// Shows a system notification for an alert while the dashboard is open (the push service covers the closed case).
export async function showLocalNotification(title, body, tag) {
    if (!pushSupported() || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification(title, { body, tag, icon: '/icons/icon-192.png', badge: '/icons/badge-72.png', dir: 'rtl', lang: 'he' });
}
