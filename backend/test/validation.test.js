const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseReading, parseHistoryQuery, parseSettings, bucketSizeMs } = require('../src/validation');

const NOW = new Date('2026-12-17T12:00:00Z');

test('parseReading accepts numbers and numeric strings', () => {
    assert.deepEqual(parseReading({ temperature: 24.5, humidity: 40 }), { ok: true, value: { temperature: 24.5, humidity: 40 } });
    assert.deepEqual(parseReading({ temperature: '24.5', humidity: '40' }), { ok: true, value: { temperature: 24.5, humidity: 40 } });
});

test('parseReading rejects partial, non-finite, array and out-of-range values', () => {
    for (const body of [
        { temperature: '25abc', humidity: 40 },
        { temperature: [25], humidity: 40 },
        { temperature: 'Infinity', humidity: 40 },
        { temperature: 200, humidity: 40 },
        { temperature: 20, humidity: 101 },
        { temperature: '', humidity: 40 },
        { humidity: 40 },
        null,
        'text',
    ]) {
        assert.equal(parseReading(body).ok, false, JSON.stringify(body));
    }
});

test('parseHistoryQuery: presets', () => {
    const day = parseHistoryQuery({}, NOW);
    assert.equal(day.ok, true);
    assert.equal(day.value.to.getTime(), NOW.getTime());
    assert.equal(NOW - day.value.from, 24 * 3600e3);
    assert.equal(NOW - parseHistoryQuery({ range: '7d' }, NOW).value.from, 7 * 24 * 3600e3);
    assert.equal(NOW - parseHistoryQuery({ range: '30d' }, NOW).value.from, 30 * 24 * 3600e3);
});

test('parseHistoryQuery: custom range', () => {
    const r = parseHistoryQuery({ start: '2026-12-01T00:00:00.000Z', end: '2026-12-02T00:00:00.000Z' }, NOW);
    assert.equal(r.ok, true);
    assert.equal(r.value.from.toISOString(), '2026-12-01T00:00:00.000Z');
    assert.equal(r.value.to.toISOString(), '2026-12-02T00:00:00.000Z');
});

test('parseHistoryQuery rejects bad input with an error, never throws', () => {
    for (const q of [
        { start: 'garbage', end: '2026-12-02' },
        { start: ['2026-12-01', '2026-12-02'], end: '2026-12-03' },
        { start: '2026-12-05', end: '2026-12-01' },
        { start: '2026-12-01' },
        { range: '999d' },
        { range: ['7d', '30d'] },
    ]) {
        const r = parseHistoryQuery(q, NOW);
        assert.equal(r.ok, false, JSON.stringify(q));
        assert.equal(typeof r.error, 'string');
    }
});

test('parseSettings validates thresholds and ordering', () => {
    const ok = parseSettings({ tempMin: 18, tempMax: 28, humMin: 30, humMax: 70, alertsEnabled: true });
    assert.equal(ok.ok, true);
    assert.deepEqual(ok.value, { tempMin: 18, tempMax: 28, humMin: 30, humMax: 70, alertsEnabled: true });

    const nulls = parseSettings({ tempMin: null, tempMax: 30, humMin: null, humMax: null, alertsEnabled: false });
    assert.equal(nulls.ok, true, 'null disables a single threshold');

    assert.equal(parseSettings({ tempMin: 30, tempMax: 20, humMin: null, humMax: null, alertsEnabled: true }).ok, false);
    assert.equal(parseSettings({ tempMin: 'x', tempMax: 20, humMin: null, humMax: null, alertsEnabled: true }).ok, false);
    assert.equal(parseSettings({ tempMin: 10, tempMax: 20, humMin: null, humMax: 120, alertsEnabled: true }).ok, false);
    assert.equal(parseSettings({ tempMin: 10, tempMax: 20, humMin: null, humMax: null, alertsEnabled: 'yes' }).ok, false);
});

test('bucketSizeMs keeps short ranges raw and caps long ones to ~1500 points', () => {
    assert.equal(bucketSizeMs(24 * 3600e3), 0);
    assert.equal(bucketSizeMs(3 * 24 * 3600e3), 0);
    const month = 30 * 24 * 3600e3;
    const b = bucketSizeMs(month);
    assert.ok(b >= 10 * 60e3);
    assert.ok(month / b <= 1500);
});
