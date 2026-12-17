// Route tests: the real Express app with an in-memory data layer (no database needed).
// src/store.js itself is tested against MongoDB in store.mongo.test.js.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { createMemoryStore } = require('./memoryStore');
const { createApp, parseOrigins } = require('../src/app');

const API_KEY = 'test-api-key';
const PASSWORD = 'test-password';
const sent = [];
const notifier = { enabled: true, publicKey: 'pk', notify: async (n) => { sent.push(n); } };

let app;
let store;

beforeEach(() => {
    sent.length = 0;
    store = createMemoryStore();
    app = createApp({
        store,
        notifier,
        config: {
            apiKey: API_KEY, adminPassword: PASSWORD, jwtSecret: 'x'.repeat(32),
            allowedOrigins: ['https://dash.example'], rateLimits: { general: 10000, sensor: 10000, login: 10000 },
        },
    });
});

const post = (body) => request(app).post('/update-sensor').set('X-API-KEY', API_KEY).send(body);
const login = async () => (await request(app).post('/api/login').send({ password: PASSWORD })).body.token;
const settings = (over = {}) => ({ tempMin: 18, tempMax: 28, humMin: null, humMax: null, alertsEnabled: true, ...over });

test('POST /update-sensor requires the API key', async () => {
    await request(app).post('/update-sensor').send({ temperature: 20, humidity: 50 }).expect(401);
    await request(app).post('/update-sensor').set('X-API-KEY', 'wrong').send({ temperature: 20, humidity: 50 }).expect(401);
});

test('POST /update-sensor saves a valid reading', async () => {
    await post({ temperature: 21.5, humidity: 44 }).expect(201);
    const status = await request(app).get('/api/status').expect(200);
    assert.equal(status.body.latest.temperature, 21.5);
    assert.equal(status.body.online, true);
});

test('malformed JSON (what the ESP32 sends for NaN) returns 400 JSON, not an HTML stack trace', async () => {
    const res = await request(app).post('/update-sensor').set('X-API-KEY', API_KEY)
        .set('Content-Type', 'application/json').send('{"temperature":nan,"humidity":nan}');
    assert.equal(res.status, 400);
    assert.match(res.headers['content-type'], /json/);
    assert.equal(res.text.includes('node_modules'), false);
});

test('out of range or partial values return 400, not 500', async () => {
    await post({ temperature: 200, humidity: 50 }).expect(400);
    await post({ temperature: '25abc', humidity: 50 }).expect(400);
});

test('GET /api/history rejects bad dates with 400', async () => {
    await request(app).get('/api/history?start=garbage&end=2026-01-01').expect(400);
    await request(app).get('/api/history?start=2026-01-01&start=2026-02-01&end=2026-03-01').expect(400);
    await request(app).get('/api/history?start=2026-02-01&end=2026-01-01').expect(400);
});

test('GET /api/history returns readings oldest first with exact stats', async () => {
    for (const t of [20, 25, 22]) await post({ temperature: t, humidity: 50 });
    const res = await request(app).get('/api/history?range=24h').expect(200);
    assert.deepEqual(res.body.readings.map(r => r.temperature), [20, 25, 22]);
    assert.equal(res.body.stats.tempMax, 25);
    assert.equal(res.body.stats.tempMin, 20);
    assert.equal(res.body.bucketMinutes, 0);
});

test('GET /api/history buckets long ranges but keeps exact extremes', async () => {
    const now = Date.now();
    const docs = [];
    for (let i = 0; i < 30 * 144; i++) {        // 30 days, one reading every 10 minutes
        docs.push({ temperature: 20 + (i % 7), humidity: 50, timestamp: new Date(now - i * 10 * 60e3) });
    }
    docs[100].temperature = 35;
    store._insertReadings(docs);

    const res = await request(app).get('/api/history?range=30d').expect(200);
    assert.ok(res.body.bucketMinutes >= 10);
    assert.ok(res.body.readings.length <= 1500, `got ${res.body.readings.length} points`);
    assert.equal(res.body.stats.tempMax, 35);
    assert.equal(res.body.stats.count, docs.length);
    const times = res.body.readings.map(r => new Date(r.timestamp).getTime());
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('legacy /sensor-history still returns a plain array', async () => {
    await post({ temperature: 20, humidity: 50 });
    const res = await request(app).get('/sensor-history?range=7d').expect(200);
    assert.ok(Array.isArray(res.body));
    assert.equal(res.body.length, 1);
});

test('settings: readable by all, writable only after login', async () => {
    await request(app).put('/api/settings').send(settings()).expect(401);
    await request(app).post('/api/login').send({ password: 'nope' }).expect(401);
    const token = await login();
    await request(app).put('/api/settings').set('Authorization', `Bearer ${token}`).send(settings()).expect(200);
    await request(app).put('/api/settings').set('Authorization', `Bearer ${token}`).send(settings({ tempMin: 30 })).expect(400);
    const res = await request(app).get('/api/settings').expect(200);
    assert.equal(res.body.tempMax, 28);
});

test('crossing a threshold opens one alert and pushes once; recovery resolves it', async () => {
    const token = await login();
    await request(app).put('/api/settings').set('Authorization', `Bearer ${token}`).send(settings());

    await post({ temperature: 29, humidity: 50 });
    await post({ temperature: 30, humidity: 50 });
    let status = (await request(app).get('/api/status')).body;
    assert.deepEqual(status.activeAlerts.map(a => a.type), ['temp_high']);
    assert.equal(sent.length, 1);
    assert.match(sent[0].body, /29/);

    await post({ temperature: 27, humidity: 50 });
    status = (await request(app).get('/api/status')).body;
    assert.deepEqual(status.activeAlerts, []);
    const history = (await request(app).get('/api/alerts')).body;
    assert.equal(history.length, 1);
    assert.ok(history[0].resolvedAt);
});

test('acknowledging an alert requires login', async () => {
    const token = await login();
    await request(app).put('/api/settings').set('Authorization', `Bearer ${token}`).send(settings());
    await post({ temperature: 10, humidity: 50 });
    const [alert] = (await request(app).get('/api/status')).body.activeAlerts;
    await request(app).post(`/api/alerts/${alert.id}/ack`).expect(401);
    const res = await request(app).post(`/api/alerts/${alert.id}/ack`).set('Authorization', `Bearer ${token}`).expect(200);
    assert.equal(res.body.acknowledged, true);
    await request(app).post('/api/alerts/not-an-id/ack').set('Authorization', `Bearer ${token}`).expect(404);
});

test('offline check opens a sensor_offline alert once, and the next reading resolves it', async () => {
    const token = await login();
    await request(app).put('/api/settings').set('Authorization', `Bearer ${token}`).send(settings());
    await post({ temperature: 20, humidity: 50 });

    const later = new Date(Date.now() + 30 * 60e3);
    await app.locals.checkOffline(later);
    await app.locals.checkOffline(later);
    let active = (await request(app).get('/api/status')).body.activeAlerts;
    assert.deepEqual(active.map(a => a.type), ['sensor_offline']);
    assert.equal(sent.length, 1);

    await post({ temperature: 20, humidity: 50 });
    active = (await request(app).get('/api/status')).body.activeAlerts;
    assert.deepEqual(active, []);
});

test('push subscribe validates input and needs login', async () => {
    const sub = { endpoint: 'https://push.example/abc', keys: { p256dh: 'k', auth: 'a' } };
    await request(app).post('/api/push/subscribe').send(sub).expect(401);
    const token = await login();
    await request(app).post('/api/push/subscribe').set('Authorization', `Bearer ${token}`).send({ endpoint: 'http://x' }).expect(400);
    await request(app).post('/api/push/subscribe').set('Authorization', `Bearer ${token}`).send(sub).expect(201);
    assert.equal((await store.listSubscriptions()).length, 1);
});

test('CORS origins are trimmed', () => {
    assert.deepEqual(parseOrigins('https://a.app, https://b.app/ ,'), ['https://a.app', 'https://b.app']);
});

test('unknown routes return JSON 404', async () => {
    const res = await request(app).get('/nope').expect(404);
    assert.equal(res.body.error, 'Not found');
});
