// One place for talking to the backend. Throws ApiError on any non-2xx response or network failure.
export const API_URL = (import.meta.env.VITE_API_URL || 'https://temperature-sensor-rjj5.onrender.com').replace(/\/+$/, '');

export class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

export async function api(path, { method = 'GET', body, token, signal } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    let res;
    try {
        res = await fetch(`${API_URL}${path}`, {
            method, headers, signal,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch (err) {
        if (err.name === 'AbortError') throw err;
        throw new ApiError('אין חיבור לשרת. ייתכן שהוא מתעורר משינה, מנסה שוב...', 0);
    }

    let data = null;
    try { data = await res.json(); } catch { /* non-JSON body, e.g. a proxy error page */ }
    if (!res.ok) throw new ApiError(data?.error || `שגיאת שרת (${res.status})`, res.status);
    if (method === 'GET') reportConnection(res.headers.get(OFFLINE_HEADER));
    return data;
}

// Offline, the service worker answers GETs with the last saved copy and marks it with this header (see public/sw.js).
const OFFLINE_HEADER = 'X-Offline-Saved-At';
export const CONNECTION_EVENT = 'iot-connection';

function reportConnection(savedAt) {
    window.dispatchEvent(new CustomEvent(CONNECTION_EVENT, { detail: { offline: Boolean(savedAt), savedAt } }));
}

// Builds the /api/history query for a filter. Returns null when a custom range is incomplete or invalid.
export function historyQuery(filterType, startDate, endDate) {
    if (filterType === 'week') return '?range=7d';
    if (filterType === 'month') return '?range=30d';
    if (filterType === 'custom') {
        if (!startDate || !endDate || startDate > endDate) return null;
        // The dates the user picked are local (Israel) days, so convert local midnight to UTC.
        const from = new Date(`${startDate}T00:00:00`).toISOString();
        const to = new Date(`${endDate}T23:59:59.999`).toISOString();
        return `?start=${encodeURIComponent(from)}&end=${encodeURIComponent(to)}`;
    }
    return '?range=24h';
}
