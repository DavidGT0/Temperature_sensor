// Web Push to the installed dashboard app (PWA). Disabled, without errors, when VAPID keys are not set.
const webpush = require('web-push');

function createPushNotifier({ publicKey, privateKey, subject, store }) {
    const enabled = Boolean(publicKey && privateKey && subject);
    if (enabled) webpush.setVapidDetails(subject, publicKey, privateKey);
    else console.warn('Web Push is disabled: set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT to enable it.');

    return {
        enabled,
        publicKey: enabled ? publicKey : null,

        // Sends to every subscribed device; drops subscriptions the browser reports as gone.
        async notify({ title, body, tag }) {
            if (!enabled) return;
            const payload = JSON.stringify({ title, body, tag });
            const subs = await store.listSubscriptions();
            await Promise.all(subs.map(async (sub) => {
                try {
                    await webpush.sendNotification(sub, payload, { TTL: 3600 });
                } catch (err) {
                    if (err.statusCode === 404 || err.statusCode === 410) await store.removeSubscription(sub.endpoint);
                    else console.error('Push failed:', err.statusCode || err.message);
                }
            }));
        },
    };
}

module.exports = { createPushNotifier };
