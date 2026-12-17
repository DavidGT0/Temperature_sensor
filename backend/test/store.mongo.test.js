// Tests src/store.js against a throwaway MongoDB (mongodb-memory-server), never the real database.
// Skipped when that MongoDB cannot start on this machine (for example when Windows blocks the binary);
// it runs in CI on Linux.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { spawnSync } = require('node:child_process');
const { MongoMemoryServer, MongoBinary } = require('mongodb-memory-server');
const store = require('../src/store');

let mongod;
let skip = false;

before(async () => {
    try {
        // Probe first: if the OS refuses to run mongod, skip instead of waiting for a launch timeout.
        const probe = spawnSync(await MongoBinary.getPath(), ['--version'], { timeout: 15000 });
        if (probe.error) throw probe.error;
        mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 20000 } });
        await mongoose.connect(mongod.getUri());
    } catch (err) {
        skip = `MongoDB could not start here (${err.message.split('\n')[0]})`;
    }
});

after(async () => {
    if (mongod) {
        await mongoose.disconnect();
        await mongod.stop();
    }
});

beforeEach(async () => {
    if (skip) return;
    await mongoose.connection.db.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map(m => m.syncIndexes()));
});

test('saveReading / latestReading', async (t) => {
    if (skip) return t.skip(skip);
    assert.equal(await store.latestReading(), null);
    await store.saveReading({ temperature: 20, humidity: 40 });
    await store.saveReading({ temperature: 21, humidity: 41 });
    assert.equal((await store.latestReading()).temperature, 21);
});

test('history: raw for short ranges, oldest first, exact stats', async (t) => {
    if (skip) return t.skip(skip);
    const now = Date.now();
    await mongoose.model('Reading').insertMany([
        { temperature: 22, humidity: 50, timestamp: new Date(now - 1 * 3600e3) },
        { temperature: 20, humidity: 55, timestamp: new Date(now - 3 * 3600e3) },
        { temperature: 30, humidity: 45, timestamp: new Date(now - 48 * 3600e3) },  // outside 24h
    ]);
    const r = await store.history({ from: new Date(now - 24 * 3600e3), to: new Date(now) });
    assert.deepEqual(r.readings.map(x => x.temperature), [20, 22]);
    assert.deepEqual(r.stats, { count: 2, tempMin: 20, tempMax: 22, humMin: 50, humMax: 55 });
    assert.equal(r.bucketMinutes, 0);
});

test('history: buckets 30 days into <= 1500 points, extremes stay exact', async (t) => {
    if (skip) return t.skip(skip);
    const now = Date.now();
    const docs = [];
    for (let i = 0; i < 30 * 144; i++) docs.push({ temperature: 20 + (i % 5), humidity: 50, timestamp: new Date(now - i * 10 * 60e3) });
    docs[500].temperature = -5;
    await mongoose.model('Reading').insertMany(docs);

    const r = await store.history({ from: new Date(now - 30 * 24 * 3600e3), to: new Date(now) });
    assert.ok(r.bucketMinutes >= 10);
    assert.ok(r.readings.length <= 1500 && r.readings.length > 100, `${r.readings.length} points`);
    assert.equal(r.stats.tempMin, -5);
    assert.equal(r.stats.count, docs.length);
    const times = r.readings.map(x => x.timestamp.getTime());
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('settings default, save and read back', async (t) => {
    if (skip) return t.skip(skip);
    assert.equal((await store.getSettings()).alertsEnabled, false);
    const s = { tempMin: 18, tempMax: 28, humMin: null, humMax: 70, alertsEnabled: true };
    assert.deepEqual(await store.saveSettings(s), s);
    assert.deepEqual(await store.getSettings(), s);
});

test('alerts: open, resolve, acknowledge', async (t) => {
    if (skip) return t.skip(skip);
    const a = await store.openAlert({ type: 'temp_high', value: 30, threshold: 28 });
    assert.equal((await store.activeAlerts()).length, 1);
    assert.equal((await store.acknowledgeAlert(a.id)).acknowledged, true);
    assert.equal(await store.acknowledgeAlert('bad-id'), null);
    await store.resolveAlerts([a.id]);
    assert.equal((await store.activeAlerts()).length, 0);
    assert.ok((await store.recentAlerts())[0].resolvedAt);
});

test('push subscriptions are unique by endpoint', async (t) => {
    if (skip) return t.skip(skip);
    const sub = { endpoint: 'https://push.example/1', keys: { p256dh: 'k', auth: 'a' } };
    await store.addSubscription(sub);
    await store.addSubscription(sub);
    assert.equal((await store.listSubscriptions()).length, 1);
    await store.removeSubscription(sub.endpoint);
    assert.equal((await store.listSubscriptions()).length, 0);
});
