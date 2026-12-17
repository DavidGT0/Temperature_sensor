// In-memory test double with the same interface as src/store.js, for route tests that need no database.
const { bucketSizeMs } = require('../src/validation');

function createMemoryStore() {
    let readings = [];
    let settings = { tempMin: null, tempMax: null, humMin: null, humMax: null, alertsEnabled: false };
    let alerts = [];
    let subs = [];
    let nextId = 1;

    return {
        _insertReadings(list) { readings.push(...list.map(r => ({ ...r, timestamp: new Date(r.timestamp) }))); },

        async saveReading({ temperature, humidity }) {
            const r = { temperature, humidity, timestamp: new Date() };
            readings.push(r);
            return { ...r };
        },
        async latestReading() {
            if (readings.length === 0) return null;
            return { ...readings.reduce((a, b) => (b.timestamp >= a.timestamp ? b : a)) };
        },
        async history({ from, to }) {
            const inRange = readings.filter(r => r.timestamp >= from && r.timestamp <= to).sort((a, b) => a.timestamp - b.timestamp);
            const t = inRange.map(r => r.temperature);
            const h = inRange.map(r => r.humidity);
            const stats = inRange.length
                ? { count: inRange.length, tempMin: Math.min(...t), tempMax: Math.max(...t), humMin: Math.min(...h), humMax: Math.max(...h) }
                : { count: 0, tempMin: null, tempMax: null, humMin: null, humMax: null };
            const bucketMs = bucketSizeMs(to - from);
            if (bucketMs === 0) return { readings: inRange.map(r => ({ ...r })), stats, bucketMinutes: 0 };
            const buckets = new Map();
            for (const r of inRange) {
                const key = r.timestamp.getTime() - (r.timestamp.getTime() % bucketMs);
                if (!buckets.has(key)) buckets.set(key, []);
                buckets.get(key).push(r);
            }
            const avg = (arr, f) => Math.round((arr.reduce((s, x) => s + x[f], 0) / arr.length) * 10) / 10;
            const out = [...buckets.entries()].sort((a, b) => a[0] - b[0])
                .map(([k, arr]) => ({ temperature: avg(arr, 'temperature'), humidity: avg(arr, 'humidity'), timestamp: new Date(k) }));
            return { readings: out, stats, bucketMinutes: bucketMs / 60e3 };
        },
        async getSettings() { return { ...settings }; },
        async saveSettings(s) { settings = { ...s }; return { ...settings }; },
        async activeAlerts() { return alerts.filter(a => !a.resolvedAt).map(a => ({ ...a })); },
        async recentAlerts(limit = 50) { return [...alerts].reverse().slice(0, limit).map(a => ({ ...a })); },
        async openAlert({ type, value = null, threshold = null }) {
            const a = { id: String(nextId++), type, value, threshold, startedAt: new Date(), resolvedAt: null, acknowledged: false };
            alerts.push(a);
            return { ...a };
        },
        async resolveAlerts(ids, at = new Date()) {
            for (const a of alerts) if (ids.includes(a.id) && !a.resolvedAt) a.resolvedAt = at;
        },
        async acknowledgeAlert(id) {
            const a = alerts.find(x => x.id === id);
            if (!a) return null;
            a.acknowledged = true;
            return { ...a };
        },
        async addSubscription(sub) { subs = subs.filter(s => s.endpoint !== sub.endpoint).concat(sub); },
        async removeSubscription(endpoint) { subs = subs.filter(s => s.endpoint !== endpoint); },
        async listSubscriptions() { return subs.map(s => ({ ...s })); },
    };
}

module.exports = { createMemoryStore };
