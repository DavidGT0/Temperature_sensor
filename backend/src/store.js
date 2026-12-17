// All database access goes through this module, so routes stay simple and testable.
const mongoose = require('mongoose');
const { bucketSizeMs } = require('./validation');

const readingSchema = new mongoose.Schema({
    temperature: { type: Number, required: true, min: -40, max: 80 },
    humidity: { type: Number, required: true, min: 0, max: 100 },
    timestamp: { type: Date, default: Date.now, index: true },
});

const settingsSchema = new mongoose.Schema({
    _id: { type: String, default: 'global' },
    tempMin: { type: Number, default: null },
    tempMax: { type: Number, default: null },
    humMin: { type: Number, default: null },
    humMax: { type: Number, default: null },
    alertsEnabled: { type: Boolean, default: false },
}, { versionKey: false });

const alertSchema = new mongoose.Schema({
    type: { type: String, required: true, enum: ['temp_high', 'temp_low', 'hum_high', 'hum_low', 'sensor_offline'] },
    value: { type: Number, default: null },
    threshold: { type: Number, default: null },
    startedAt: { type: Date, default: Date.now, index: true },
    resolvedAt: { type: Date, default: null, index: true },
    acknowledged: { type: Boolean, default: false },
}, { versionKey: false });

const subscriptionSchema = new mongoose.Schema({
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    createdAt: { type: Date, default: Date.now },
}, { versionKey: false });

// The collection name 'readings' matches the existing production data.
const Reading = mongoose.model('Reading', readingSchema);
const Settings = mongoose.model('Settings', settingsSchema);
const Alert = mongoose.model('Alert', alertSchema);
const PushSubscription = mongoose.model('PushSubscription', subscriptionSchema);

const DEFAULT_SETTINGS = { tempMin: null, tempMax: null, humMin: null, humMax: null, alertsEnabled: false };

const toAlert = (doc) => ({
    id: String(doc._id), type: doc.type, value: doc.value, threshold: doc.threshold,
    startedAt: doc.startedAt, resolvedAt: doc.resolvedAt, acknowledged: doc.acknowledged,
});
const toReading = (doc) => ({ temperature: doc.temperature, humidity: doc.humidity, timestamp: doc.timestamp });
const round1 = (n) => (n === null || n === undefined ? n : Math.round(n * 10) / 10);

module.exports = {
    async saveReading({ temperature, humidity }) {
        return toReading(await Reading.create({ temperature, humidity }));
    },

    async latestReading() {
        const doc = await Reading.findOne().sort({ timestamp: -1 }).lean();
        return doc ? toReading(doc) : null;
    },

    // Readings in [from, to], oldest first, plus exact extremes over the whole range.
    async history({ from, to }) {
        const match = { timestamp: { $gte: from, $lte: to } };
        const bucketMs = bucketSizeMs(to - from);

        const [statsDoc] = await Reading.aggregate([
            { $match: match },
            { $group: {
                _id: null, count: { $sum: 1 },
                tempMin: { $min: '$temperature' }, tempMax: { $max: '$temperature' },
                humMin: { $min: '$humidity' }, humMax: { $max: '$humidity' },
            } },
        ]);
        const stats = statsDoc
            ? { count: statsDoc.count, tempMin: statsDoc.tempMin, tempMax: statsDoc.tempMax, humMin: statsDoc.humMin, humMax: statsDoc.humMax }
            : { count: 0, tempMin: null, tempMax: null, humMin: null, humMax: null };

        let readings;
        if (bucketMs === 0) {
            readings = (await Reading.find(match).sort({ timestamp: 1 }).lean()).map(toReading);
        } else {
            const ts = { $toLong: '$timestamp' };
            const rows = await Reading.aggregate([
                { $match: match },
                { $group: {
                    _id: { $subtract: [ts, { $mod: [ts, bucketMs] }] },
                    temperature: { $avg: '$temperature' }, humidity: { $avg: '$humidity' },
                } },
                { $sort: { _id: 1 } },
            ]);
            readings = rows.map(r => ({
                temperature: round1(r.temperature), humidity: round1(r.humidity), timestamp: new Date(r._id),
            }));
        }
        return { readings, stats, bucketMinutes: bucketMs / 60e3 };
    },

    async getSettings() {
        const doc = await Settings.findById('global').lean();
        if (!doc) return { ...DEFAULT_SETTINGS };
        const { _id, ...rest } = doc;
        return { ...DEFAULT_SETTINGS, ...rest };
    },

    async saveSettings(settings) {
        const doc = await Settings.findByIdAndUpdate('global', settings, { upsert: true, returnDocument: 'after', lean: true });
        const { _id, ...rest } = doc;
        return rest;
    },

    async activeAlerts() {
        return (await Alert.find({ resolvedAt: null }).sort({ startedAt: -1 }).lean()).map(toAlert);
    },

    async recentAlerts(limit = 50) {
        return (await Alert.find().sort({ startedAt: -1 }).limit(limit).lean()).map(toAlert);
    },

    async openAlert({ type, value = null, threshold = null }) {
        return toAlert(await Alert.create({ type, value, threshold }));
    },

    async resolveAlerts(ids, at = new Date()) {
        if (ids.length === 0) return;
        await Alert.updateMany({ _id: { $in: ids }, resolvedAt: null }, { resolvedAt: at });
    },

    async acknowledgeAlert(id) {
        if (!mongoose.isValidObjectId(id)) return null;
        const doc = await Alert.findByIdAndUpdate(id, { acknowledged: true }, { returnDocument: 'after', lean: true });
        return doc ? toAlert(doc) : null;
    },

    async addSubscription({ endpoint, keys }) {
        await PushSubscription.updateOne({ endpoint }, { endpoint, keys }, { upsert: true });
    },

    async removeSubscription(endpoint) {
        await PushSubscription.deleteOne({ endpoint });
    },

    async listSubscriptions() {
        return (await PushSubscription.find().lean()).map(s => ({ endpoint: s.endpoint, keys: s.keys }));
    },
};
