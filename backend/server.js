require('dotenv').config();
const mongoose = require('mongoose');
const store = require('./src/store');
const { createApp, parseOrigins } = require('./src/app');
const { createPushNotifier } = require('./src/push');

for (const name of ['MONGO_URI', 'SECRET_API_KEY']) {
    if (!process.env[name]) {
        console.error(`FATAL: ${name} is not defined. Exiting.`);
        process.exit(1);
    }
}

// Owner login (settings, alerts, push) is optional: without these the dashboard stays read-only.
const loginReady = Boolean(process.env.ADMIN_PASSWORD) && (process.env.JWT_SECRET || '').length >= 32;
if (!loginReady) {
    console.warn('Owner login is disabled: set ADMIN_PASSWORD and JWT_SECRET (32+ characters) to enable it.');
}

const port = process.env.PORT || 3000;
const notifier = createPushNotifier({
    publicKey: process.env.VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY,
    subject: process.env.VAPID_SUBJECT,
    store,
});

const app = createApp({
    store,
    notifier,
    config: {
        apiKey: process.env.SECRET_API_KEY,
        adminPassword: loginReady ? process.env.ADMIN_PASSWORD : null,
        jwtSecret: loginReady ? process.env.JWT_SECRET : null,
        allowedOrigins: parseOrigins(process.env.ALLOWED_ORIGINS),
        trustProxy: process.env.NODE_ENV === 'production',
    },
});

async function main() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    const server = app.listen(port, () => console.log(`Sensor API listening on port ${port}`));
    const offlineTimer = setInterval(() => app.locals.checkOffline().catch(console.error), 2 * 60e3);

    const shutdown = async (signal) => {
        console.log(`${signal} received, shutting down`);
        clearInterval(offlineTimer);
        server.close();
        await mongoose.disconnect();
        process.exit(0);
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
}

main().catch((err) => {
    console.error('Startup failed:', err);
    process.exit(1);
});
