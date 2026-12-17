const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const TOKEN_TTL = '30d';

// Constant-time comparison of two strings of any length.
function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const ha = crypto.createHash('sha256').update(a).digest();
    const hb = crypto.createHash('sha256').update(b).digest();
    return crypto.timingSafeEqual(ha, hb);
}

// For the ESP32: a shared key in the X-API-KEY header.
function requireApiKey(apiKey) {
    return (req, res, next) => {
        if (!safeEqual(req.header('X-API-KEY'), apiKey)) return res.status(401).json({ error: 'Unauthorized' });
        next();
    };
}

// For the dashboard owner: a password exchanged for a signed token (Authorization: Bearer <token>).
function createLoginHandler({ adminPassword, jwtSecret }) {
    return (req, res) => {
        if (!adminPassword || !jwtSecret) return res.status(503).json({ error: 'ההתחברות לא הוגדרה בשרת' });
        const password = req.body && req.body.password;
        if (!safeEqual(password, adminPassword)) return res.status(401).json({ error: 'סיסמה שגויה' });
        const token = jwt.sign({ role: 'admin' }, jwtSecret, { expiresIn: TOKEN_TTL });
        res.json({ token });
    };
}

function requireAdmin(jwtSecret) {
    return (req, res, next) => {
        const header = req.header('Authorization') || '';
        const token = header.startsWith('Bearer ') ? header.slice(7) : null;
        if (!jwtSecret || !token) return res.status(401).json({ error: 'נדרשת התחברות' });
        try {
            const payload = jwt.verify(token, jwtSecret);
            if (payload.role !== 'admin') throw new Error('role');
            next();
        } catch {
            res.status(401).json({ error: 'נדרשת התחברות' });
        }
    };
}

module.exports = { safeEqual, requireApiKey, createLoginHandler, requireAdmin };
