import { useCallback, useEffect, useRef, useState } from 'react';
import { api, historyQuery, CONNECTION_EVENT } from './api';
import { PALETTE, resolveTheme, THEME_CHOICES, THEME_STORAGE_KEY } from './theme';
import { parseRoute } from './route';

const STATUS_POLL_MS = 60e3;
const HISTORY_POLL_MS = 5 * 60e3;

/**
 * Runs `load(signal)` now, whenever `key` changes, and every `intervalMs`.
 * The previous request is aborted when a new one starts, so a slow old response can never
 * overwrite a newer one, and `data` is returned only if it was loaded for the current key.
 * A null key means "nothing to load".
 */
function usePolling(load, intervalMs, key, onData) {
    const [state, setState] = useState({ data: null, dataKey: undefined, error: null, loading: key !== null });
    const loadRef = useRef(load);
    const onDataRef = useRef(onData);
    useEffect(() => { loadRef.current = load; onDataRef.current = onData; });

    const [tick, setTick] = useState(0);
    const reload = useCallback(() => setTick(t => t + 1), []);

    useEffect(() => {
        if (key === null) return undefined;
        let controller = null;
        const run = async () => {
            controller?.abort();
            controller = new AbortController();
            const { signal } = controller;
            setState(s => ({ ...s, loading: true }));
            try {
                const data = await loadRef.current(signal);
                if (signal.aborted) return;
                setState({ data, dataKey: key, error: null, loading: false });
                onDataRef.current?.(data);
            } catch (err) {
                if (!signal.aborted) setState(s => ({ ...s, error: err, loading: false }));
            }
        };
        run();
        const id = setInterval(run, intervalMs);
        // On the very first visit the offline worker takes over only after this page has loaded its data,
        // so load once more through it: that copy is what the app shows when opened without internet.
        const sw = navigator.serviceWorker;
        sw?.addEventListener('controllerchange', run);
        return () => { clearInterval(id); sw?.removeEventListener('controllerchange', run); controller?.abort(); };
    }, [intervalMs, key, tick]);

    const current = state.dataKey === key;
    return { data: current ? state.data : null, error: state.error, loading: state.loading || (key !== null && !current), reload };
}

// Latest reading, online state, thresholds and active alerts. Independent of the chart filter.
export function useStatus(onData) {
    return usePolling((signal) => api('/api/status', { signal }), STATUS_POLL_MS, 'status', onData);
}

// Alert log; reloads at once when the set of active alerts changes.
export function useAlertHistory(activeKey) {
    return usePolling((signal) => api('/api/alerts', { signal }), STATUS_POLL_MS, `alerts:${activeKey}`);
}

// History for a filter. With enabled=false nothing is loaded (the front page reuses the 24h history instead).
export function useHistory(filterType, startDate, endDate, enabled = true) {
    const query = historyQuery(filterType, startDate, endDate);
    const key = enabled ? query : null;
    return { ...usePolling((signal) => api(`/api/history${query}`, { signal }), HISTORY_POLL_MS, key), query };
}

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)');

function readChoice() {
    try {
        const v = localStorage.getItem(THEME_STORAGE_KEY);
        return THEME_CHOICES.includes(v) ? v : 'auto';
    } catch {
        return 'auto';
    }
}

// Day/night edition: the user's choice ('auto' follows the device, live) and the theme in effect.
export function useTheme() {
    const [choice, setChoiceState] = useState(readChoice);
    const [prefersDark, setPrefersDark] = useState(() => Boolean(darkQuery()?.matches));

    useEffect(() => {
        const mq = darkQuery();
        if (!mq) return undefined;
        const onChange = (e) => setPrefersDark(e.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    const theme = resolveTheme(choice, prefersDark);
    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PALETTE[theme].paper);
    }, [theme]);

    const setChoice = useCallback((value) => {
        try { localStorage.setItem(THEME_STORAGE_KEY, value); } catch { /* storage blocked: keep it for this visit */ }
        setChoiceState(value);
    }, []);
    return { choice, theme, setChoice };
}

// Which page is open: 'home', 'alerts' or 'settings', from the URL hash.
// goHome() steps back in history when the page was opened from the front page, so the back gesture stays in step.
export function useRoute() {
    const [route, setRoute] = useState(() => parseRoute(window.location.hash));
    const openedFromHome = useRef(false);
    useEffect(() => {
        let current = parseRoute(window.location.hash);
        const onHash = () => {
            const next = parseRoute(window.location.hash);
            openedFromHome.current = current === 'home' && next !== 'home';
            current = next;
            setRoute(next);
            window.scrollTo(0, 0);
        };
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, []);
    const goHome = useCallback(() => {
        if (openedFromHome.current) window.history.back();
        else window.location.hash = '';
    }, []);
    return { route, goHome };
}

// Whether the data on screen is live or the copy saved for offline use (and when it was saved).
export function useConnection() {
    const [state, setState] = useState({ offline: false, savedAt: null });
    useEffect(() => {
        const onReport = (e) => setState(s => (s.offline === e.detail.offline && s.savedAt === e.detail.savedAt ? s : e.detail));
        window.addEventListener(CONNECTION_EVENT, onReport);
        return () => window.removeEventListener(CONNECTION_EVENT, onReport);
    }, []);
    return state;
}

// Owner login token, kept on this device.
export function useAuth() {
    const [token, setToken] = useState(() => localStorage.getItem('iot-token'));
    const login = useCallback(async (password) => {
        const { token: t } = await api('/api/login', { method: 'POST', body: { password } });
        localStorage.setItem('iot-token', t);
        setToken(t);
    }, []);
    const logout = useCallback(() => {
        localStorage.removeItem('iot-token');
        setToken(null);
    }, []);
    return { token, login, logout };
}
