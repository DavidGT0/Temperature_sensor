// Pure helpers for the front page: trend, the lead sentence and threshold checks. No React here, so node:test can load it.

const round1 = (n) => Math.round(n * 10) / 10;

/** Change of the latest reading against the reading closest to `minutes` before it (null when there is none that close). */
export function trendFromReadings(readings, latest, minutes = 60, toleranceMin = 20) {
    const none = { temp: null, hum: null };
    if (!latest || !Array.isArray(readings) || readings.length === 0) return none;
    const target = Date.parse(latest.timestamp) - minutes * 60e3;
    let best = null;
    let bestGap = Infinity;
    for (const r of readings) {
        const gap = Math.abs(Date.parse(r.timestamp) - target);
        if (gap < bestGap) { best = r; bestGap = gap; }
    }
    if (!best || bestGap > toleranceMin * 60e3) return none;
    return { temp: round1(latest.temperature - best.temperature), hum: round1(latest.humidity - best.humidity) };
}

export const outOfRange = (value, min, max) =>
    typeof value === 'number' && ((min != null && value < min) || (max != null && value > max));

function tempClause(d) {
    if (d === null || d === undefined) return null;
    if (Math.abs(d) < 0.2) return 'הטמפרטורה יציבה בשעה האחרונה';
    return `${d > 0 ? 'חם' : 'קר'} יותר ב־${Math.abs(d).toFixed(1)} מעלות מאשר לפני שעה`;
}

// Where the temperature sits in the day range: [after a trend clause, on its own].
function tempPosition(t, stats) {
    if (!stats || stats.tempMax == null) return null;
    if (t >= stats.tempMax - 0.05) return ['בשיא של היממה', 'הטמפרטורה בשיא של היממה'];
    if (t <= stats.tempMin + 0.05) return ['בשפל של היממה', 'הטמפרטורה בשפל של היממה'];
    if (t >= stats.tempMax - 0.5) return ['קרוב לשיא של היממה', 'הטמפרטורה קרובה לשיא של היממה'];
    if (t <= stats.tempMin + 0.5) return ['קרוב לשפל של היממה', 'הטמפרטורה קרובה לשפל של היממה'];
    return null;
}

function humSentence(h, d, stats) {
    let s;
    if (d === null || d === undefined) s = `הלחות ${h}%`;
    else if (Math.abs(d) < 0.5) s = `הלחות יציבה על ${h}%`;
    else s = `הלחות ${d > 0 ? 'עלתה' : 'ירדה'} ל־${h}%`;
    if (stats && stats.humMin != null) {
        if (h <= stats.humMin + 0.05) s += ', הנמוכה ביותר ביממה';
        else if (h >= stats.humMax - 0.05) s += ', הגבוהה ביותר ביממה';
    }
    return `${s}.`;
}

/** One or two plain Hebrew sentences that say what the numbers mean. */
export function leadSentence({ latest, trend, stats, online }) {
    if (!latest) return null;
    if (!online) return 'החיישן לא שידר כבר זמן מה. אלה הערכים האחרונים שנמדדו.';

    const clause = tempClause(trend?.temp);
    const pos = tempPosition(latest.temperature, stats);
    let first = null;
    if (clause && pos) first = `${clause}, ו${pos[0]}`;
    else if (clause) first = clause;
    else if (pos) first = pos[1];

    const second = humSentence(latest.humidity, trend?.hum, stats);
    return first ? `${first}. ${second}` : second;
}
