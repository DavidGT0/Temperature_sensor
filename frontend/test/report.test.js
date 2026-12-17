import test from 'node:test';
import assert from 'node:assert/strict';
import { trendFromReadings, leadSentence, outOfRange } from '../src/report.js';

const T0 = Date.parse('2026-12-17T20:49:00Z');
const at = (minutesBefore, temperature, humidity) =>
    ({ timestamp: new Date(T0 - minutesBefore * 60e3).toISOString(), temperature, humidity });

const stats = { tempMax: 24.7, tempMin: 20.9, humMax: 52, humMin: 41.3, count: 29 };

test('trend compares the latest reading with the one closest to an hour before', () => {
    const readings = [at(80, 23.0, 43), at(70, 23.4, 42.8), at(60, 23.6, 42.5), at(50, 23.9, 42), at(0, 24.5, 41.3)];
    assert.deepEqual(trendFromReadings(readings, readings.at(-1)), { temp: 0.9, hum: -1.2 });
});

test('trend is empty when no reading is near an hour before', () => {
    const readings = [at(200, 22, 40), at(5, 24, 41), at(0, 24.5, 41.3)];
    assert.deepEqual(trendFromReadings(readings, readings.at(-1)), { temp: null, hum: null });
});

test('trend is empty without readings or latest', () => {
    assert.deepEqual(trendFromReadings([], null), { temp: null, hum: null });
    assert.deepEqual(trendFromReadings(null, at(0, 24, 40)), { temp: null, hum: null });
});

test('sentence: warmer, near the day high, humidity at the day low', () => {
    const s = leadSentence({ latest: at(0, 24.5, 41.3), trend: { temp: 0.9, hum: -1.2 }, stats, online: true });
    assert.equal(s, 'חם יותר ב־0.9 מעלות מאשר לפני שעה, וקרוב לשיא של היממה. הלחות ירדה ל־41.3%, הנמוכה ביותר ביממה.');
});

test('sentence without a trend still places the reading in the day range', () => {
    const s = leadSentence({ latest: at(0, 24.7, 41.3), trend: { temp: null, hum: null }, stats, online: true });
    assert.equal(s, 'הטמפרטורה בשיא של היממה. הלחות 41.3%, הנמוכה ביותר ביממה.');
});

test('sentence: steady temperature, colder, rising humidity', () => {
    assert.equal(
        leadSentence({ latest: at(0, 22.5, 47), trend: { temp: 0.1, hum: 2 }, stats, online: true }),
        'הטמפרטורה יציבה בשעה האחרונה. הלחות עלתה ל־47%.',
    );
    assert.equal(
        leadSentence({ latest: at(0, 21.0, 47), trend: { temp: -1.5, hum: 0.2 }, stats, online: true }),
        'קר יותר ב־1.5 מעלות מאשר לפני שעה, וקרוב לשפל של היממה. הלחות יציבה על 47%.',
    );
});

test('sentence works without stats', () => {
    assert.equal(
        leadSentence({ latest: at(0, 22.5, 47), trend: { temp: null, hum: null }, stats: null, online: true }),
        'הלחות 47%.',
    );
});

test('sentence for an offline sensor says the values are old', () => {
    const s = leadSentence({ latest: at(0, 22.5, 47), trend: { temp: 0.9, hum: -1 }, stats, online: false });
    assert.equal(s, 'החיישן לא שידר כבר זמן מה. אלה הערכים האחרונים שנמדדו.');
});

test('no sentence without a reading', () => {
    assert.equal(leadSentence({ latest: null, trend: { temp: null, hum: null }, stats, online: false }), null);
});

test('outOfRange respects missing thresholds', () => {
    assert.equal(outOfRange(27, null, 26), true);
    assert.equal(outOfRange(19, 20, null), true);
    assert.equal(outOfRange(22, 20, 26), false);
    assert.equal(outOfRange(22, null, null), false);
    assert.equal(outOfRange(undefined, 20, 26), false);
});
