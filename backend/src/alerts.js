// Decides which threshold alerts to open or resolve for a new reading. Pure: no DB, no I/O.

// An alert resolves only once the value is back inside the threshold by this margin,
// so a value hovering around the threshold does not open and close alerts every reading.
const HYSTERESIS = { temperature: 0.5, humidity: 2 };

const RULES = [
    { type: 'temp_high', field: 'temperature', key: 'tempMax', crossed: (v, t) => v > t, back: (v, t) => v <= t - HYSTERESIS.temperature },
    { type: 'temp_low', field: 'temperature', key: 'tempMin', crossed: (v, t) => v < t, back: (v, t) => v >= t + HYSTERESIS.temperature },
    { type: 'hum_high', field: 'humidity', key: 'humMax', crossed: (v, t) => v > t, back: (v, t) => v <= t - HYSTERESIS.humidity },
    { type: 'hum_low', field: 'humidity', key: 'humMin', crossed: (v, t) => v < t, back: (v, t) => v >= t + HYSTERESIS.humidity },
];

const ALERT_TEXT = {
    temp_high: (a) => `נמדדו ${a.value}°C, מעל הסף של ${a.threshold}°C`,
    temp_low: (a) => `נמדדו ${a.value}°C, מתחת לסף של ${a.threshold}°C`,
    hum_high: (a) => `נמדדה לחות ${a.value}%, מעל הסף של ${a.threshold}%`,
    hum_low: (a) => `נמדדה לחות ${a.value}%, מתחת לסף של ${a.threshold}%`,
    sensor_offline: () => 'החיישן הפסיק לשדר',
};

/**
 * @param reading       { temperature, humidity }
 * @param settings      { tempMin, tempMax, humMin, humMax, alertsEnabled } (a null threshold is off)
 * @param activeAlerts  [{ id, type }] alerts that are open now
 * @returns { open: [{ type, value, threshold }], resolve: [id] }
 */
function evaluateAlerts(reading, settings, activeAlerts) {
    const open = [];
    const resolve = [];

    for (const rule of RULES) {
        const active = activeAlerts.find(a => a.type === rule.type);
        const threshold = settings.alertsEnabled ? settings[rule.key] : null;
        const value = reading[rule.field];

        if (threshold === null || threshold === undefined) {
            if (active) resolve.push(active.id);
        } else if (active) {
            if (rule.back(value, threshold)) resolve.push(active.id);
        } else if (rule.crossed(value, threshold)) {
            open.push({ type: rule.type, value, threshold });
        }
    }
    return { open, resolve };
}

module.exports = { evaluateAlerts, HYSTERESIS, ALERT_TEXT };
