const { test } = require('node:test');
const assert = require('node:assert/strict');
const { evaluateAlerts, HYSTERESIS } = require('../src/alerts');

const settings = { tempMin: 18, tempMax: 28, humMin: 30, humMax: 70, alertsEnabled: true };
const reading = (temperature, humidity = 50) => ({ temperature, humidity });

test('opens an alert when a threshold is crossed', () => {
    const r = evaluateAlerts(reading(29), settings, []);
    assert.deepEqual(r.open.map(a => [a.type, a.value, a.threshold]), [['temp_high', 29, 28]]);
    assert.deepEqual(r.resolve, []);
});

test('opens low temperature and both humidity alerts', () => {
    const r = evaluateAlerts({ temperature: 17, humidity: 20 }, settings, []);
    assert.deepEqual(r.open.map(a => a.type).sort(), ['hum_low', 'temp_low']);
    const r2 = evaluateAlerts({ temperature: 20, humidity: 80 }, settings, []);
    assert.deepEqual(r2.open.map(a => a.type), ['hum_high']);
});

test('does not open a duplicate of an alert that is already active', () => {
    const active = [{ id: 'a1', type: 'temp_high' }];
    const r = evaluateAlerts(reading(30), settings, active);
    assert.deepEqual(r.open, []);
    assert.deepEqual(r.resolve, []);
});

test('resolves only after the value is back past the hysteresis margin', () => {
    const active = [{ id: 'a1', type: 'temp_high' }];
    assert.deepEqual(evaluateAlerts(reading(28 - HYSTERESIS.temperature / 2), settings, active).resolve, []);
    assert.deepEqual(evaluateAlerts(reading(28 - HYSTERESIS.temperature), settings, active).resolve, ['a1']);
});

test('a disabled (null) threshold never opens and resolves its active alert', () => {
    const s = { ...settings, tempMax: null };
    const r = evaluateAlerts(reading(45), s, [{ id: 'a1', type: 'temp_high' }]);
    assert.deepEqual(r.open, []);
    assert.deepEqual(r.resolve, ['a1']);
});

test('alertsEnabled=false opens nothing and resolves every active alert', () => {
    const r = evaluateAlerts(reading(45), { ...settings, alertsEnabled: false }, [{ id: 'a1', type: 'temp_high' }]);
    assert.deepEqual(r.open, []);
    assert.deepEqual(r.resolve, ['a1']);
});

test('sensor_offline alerts are left alone by reading evaluation', () => {
    const r = evaluateAlerts(reading(20), settings, [{ id: 'o1', type: 'sensor_offline' }]);
    assert.deepEqual(r.resolve, []);
});
