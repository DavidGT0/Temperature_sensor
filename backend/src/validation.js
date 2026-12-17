// Pure input validation. Every function returns { ok: true, value } or { ok: false, error } and never throws.

const LIMITS = {
    temperature: { min: -40, max: 80 },   // DHT22 measuring range
    humidity: { min: 0, max: 100 },
};

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const PRESETS = { '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY };
const MAX_RANGE_MS = 366 * DAY;

// A strict number: a finite JS number, or a string that is entirely a decimal number.
function toNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v)) return Number(v);
    return null;
}

function inRange(n, { min, max }) {
    return n !== null && n >= min && n <= max;
}

function parseReading(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { ok: false, error: 'Body must be a JSON object' };
    }
    const temperature = toNumber(body.temperature);
    const humidity = toNumber(body.humidity);
    if (!inRange(temperature, LIMITS.temperature)) return { ok: false, error: 'Invalid temperature' };
    if (!inRange(humidity, LIMITS.humidity)) return { ok: false, error: 'Invalid humidity' };
    return { ok: true, value: { temperature, humidity } };
}

function toDate(v) {
    if (typeof v !== 'string' || v.length > 40) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
}

// Returns { from, to } for /history.
function parseHistoryQuery(query = {}, now = new Date()) {
    const { range, start, end } = query;

    if (start !== undefined || end !== undefined) {
        const from = toDate(start);
        const to = toDate(end);
        if (!from || !to) return { ok: false, error: 'start and end must both be valid ISO dates' };
        if (from > to) return { ok: false, error: 'start must be before end' };
        if (to - from > MAX_RANGE_MS) return { ok: false, error: 'Range is limited to one year' };
        return { ok: true, value: { from, to } };
    }

    if (range !== undefined && (typeof range !== 'string' || !(range in PRESETS))) {
        return { ok: false, error: 'range must be one of 24h, 7d, 30d' };
    }
    const ms = PRESETS[range || '24h'];
    return { ok: true, value: { from: new Date(now.getTime() - ms), to: now } };
}

// Short ranges are returned raw; longer ones are averaged into buckets so a chart never gets more
// than about MAX_POINTS points (min/max per bucket are kept, so extremes stay exact).
const MAX_POINTS = 1500;
const MIN_BUCKET_MS = 10 * 60e3;
function bucketSizeMs(rangeMs) {
    if (rangeMs <= 3 * DAY) return 0;
    return Math.max(MIN_BUCKET_MS, Math.ceil(rangeMs / MAX_POINTS / 60e3) * 60e3);
}

function parseThreshold(v, limits) {
    if (v === null) return { ok: true, value: null };
    const n = toNumber(v);
    return inRange(n, limits) ? { ok: true, value: n } : { ok: false };
}

function parseSettings(body) {
    if (!body || typeof body !== 'object') return { ok: false, error: 'Body must be a JSON object' };
    const out = {};
    for (const [key, limits] of [
        ['tempMin', LIMITS.temperature], ['tempMax', LIMITS.temperature],
        ['humMin', LIMITS.humidity], ['humMax', LIMITS.humidity],
    ]) {
        const r = parseThreshold(body[key], limits);
        if (!r.ok) return { ok: false, error: `Invalid ${key}` };
        out[key] = r.value;
    }
    if (typeof body.alertsEnabled !== 'boolean') return { ok: false, error: 'alertsEnabled must be true or false' };
    out.alertsEnabled = body.alertsEnabled;

    if (out.tempMin !== null && out.tempMax !== null && out.tempMin >= out.tempMax) {
        return { ok: false, error: 'tempMin must be lower than tempMax' };
    }
    if (out.humMin !== null && out.humMax !== null && out.humMin >= out.humMax) {
        return { ok: false, error: 'humMin must be lower than humMax' };
    }
    return { ok: true, value: out };
}

module.exports = { parseReading, parseHistoryQuery, parseSettings, bucketSizeMs, LIMITS };
