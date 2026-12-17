const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const { parseReading, parseHistoryQuery, parseSettings } = require('./validation');
const { evaluateAlerts, ALERT_TEXT } = require('./alerts');
const { requireApiKey, createLoginHandler, requireAdmin } = require('./auth');

const OFFLINE_AFTER_MIN = 25; // the ESP32 reports every 10 minutes

function parseOrigins(raw) {
    return (raw || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);
}

/**
 * @param config   { apiKey, adminPassword, jwtSecret, allowedOrigins, trustProxy, rateLimits }
 * @param store    the data layer (src/store.js)
 * @param notifier { enabled, publicKey, notify({ title, body, tag }) }
 */
function createApp({ config, store, notifier }) {
    const app = express();
    const limits = { general: 300, sensor: 20, login: 10, ...config.rateLimits };

    if (config.trustProxy) app.set('trust proxy', 1); // Render puts one proxy in front of the app
    app.use(helmet());
    app.use(cors({
        origin: config.allowedOrigins.length > 0 ? config.allowedOrigins : false,
        methods: ['GET', 'POST', 'PUT'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    }));
    app.use(rateLimit({ windowMs: 15 * 60e3, limit: limits.general, standardHeaders: 'draft-8', legacyHeaders: false }));
    app.use(express.json({ limit: '10kb' }));

    const adminOnly = requireAdmin(config.jwtSecret);
    const sendAlert = (alert) => notifier.notify({
        title: alert.type === 'sensor_offline' ? '⚠️ החיישן לא משדר' : '🌡️ התראת טמפרטורה',
        body: ALERT_TEXT[alert.type](alert),
        tag: alert.type,
    }).catch(err => console.error('Notify failed:', err));

    async function applyAlerts(reading) {
        const settings = await store.getSettings();
        const active = await store.activeAlerts();
        const { open, resolve } = evaluateAlerts(reading, settings, active);
        await store.resolveAlerts(resolve);
        for (const a of open) sendAlert(await store.openAlert(a));
    }

    // Opens a sensor_offline alert when no reading arrived for OFFLINE_AFTER_MIN. Called on a timer.
    app.locals.checkOffline = async (now = new Date()) => {
        const [latest, settings, active] = await Promise.all([store.latestReading(), store.getSettings(), store.activeAlerts()]);
        if (!latest || !settings.alertsEnabled) return;
        const silentMin = (now - new Date(latest.timestamp)) / 60e3;
        if (silentMin > OFFLINE_AFTER_MIN && !active.some(a => a.type === 'sensor_offline')) {
            sendAlert(await store.openAlert({ type: 'sensor_offline' }));
        }
    };

    app.get('/health', (req, res) => res.json({ ok: true }));

    // ---- ESP32 ----
    app.post('/update-sensor',
        rateLimit({ windowMs: 60e3, limit: limits.sensor, standardHeaders: 'draft-8', legacyHeaders: false }),
        requireApiKey(config.apiKey),
        async (req, res) => {
            const parsed = parseReading(req.body);
            if (!parsed.ok) return res.status(400).json({ error: parsed.error });

            const reading = await store.saveReading(parsed.value);
            const offline = (await store.activeAlerts()).filter(a => a.type === 'sensor_offline').map(a => a.id);
            await store.resolveAlerts(offline);
            await applyAlerts(reading);
            res.status(201).json({ message: 'Data saved successfully!' });
        });

    // ---- Dashboard (read: public) ----
    app.get('/api/status', async (req, res) => {
        const [latest, settings, activeAlerts] = await Promise.all([store.latestReading(), store.getSettings(), store.activeAlerts()]);
        const minutesAgo = latest ? Math.floor((Date.now() - new Date(latest.timestamp)) / 60e3) : null;
        res.json({
            latest, minutesAgo,
            online: minutesAgo !== null && minutesAgo <= OFFLINE_AFTER_MIN,
            settings, activeAlerts,
            pushEnabled: notifier.enabled,
        });
    });

    app.get('/api/history', async (req, res) => {
        const q = parseHistoryQuery(req.query);
        if (!q.ok) return res.status(400).json({ error: q.error });
        res.json(await store.history(q.value));
    });

    // Kept so the previous frontend version keeps working until it is redeployed.
    app.get('/sensor-history', async (req, res) => {
        const q = parseHistoryQuery(req.query);
        if (!q.ok) return res.status(400).json({ error: q.error });
        res.json((await store.history(q.value)).readings);
    });

    app.get('/api/alerts', async (req, res) => res.json(await store.recentAlerts(50)));
    app.get('/api/settings', async (req, res) => res.json(await store.getSettings()));
    app.get('/api/push/public-key', (req, res) => res.json({ publicKey: notifier.publicKey }));

    // ---- Dashboard (write: owner only) ----
    app.post('/api/login',
        rateLimit({ windowMs: 15 * 60e3, limit: limits.login, standardHeaders: 'draft-8', legacyHeaders: false }),
        createLoginHandler(config));

    app.put('/api/settings', adminOnly, async (req, res) => {
        const parsed = parseSettings(req.body);
        if (!parsed.ok) return res.status(400).json({ error: parsed.error });
        const saved = await store.saveSettings(parsed.value);
        const latest = await store.latestReading();
        if (latest) await applyAlerts(latest);
        res.json(saved);
    });

    app.post('/api/alerts/:id/ack', adminOnly, async (req, res) => {
        const alert = await store.acknowledgeAlert(req.params.id);
        if (!alert) return res.status(404).json({ error: 'Alert not found' });
        res.json(alert);
    });

    app.post('/api/push/subscribe', adminOnly, async (req, res) => {
        const sub = req.body;
        const valid = sub && typeof sub.endpoint === 'string' && sub.endpoint.startsWith('https://')
            && sub.keys && typeof sub.keys.p256dh === 'string' && typeof sub.keys.auth === 'string';
        if (!valid) return res.status(400).json({ error: 'Invalid push subscription' });
        await store.addSubscription({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
        res.status(201).json({ ok: true });
    });

    app.post('/api/push/unsubscribe', adminOnly, async (req, res) => {
        if (typeof req.body?.endpoint !== 'string') return res.status(400).json({ error: 'endpoint is required' });
        await store.removeSubscription(req.body.endpoint);
        res.json({ ok: true });
    });

    app.use((req, res) => res.status(404).json({ error: 'Not found' }));

    // Always JSON, never an HTML stack trace.
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
        if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Body too large' });
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    });

    return app;
}

module.exports = { createApp, parseOrigins, OFFLINE_AFTER_MIN };
