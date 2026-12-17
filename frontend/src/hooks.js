import { useCallback, useEffect, useRef, useState } from 'react';
import { api, historyQuery } from './api';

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
        return () => { clearInterval(id); controller?.abort(); };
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

export function useHistory(filterType, startDate, endDate) {
    const query = historyQuery(filterType, startDate, endDate);
    return { ...usePolling((signal) => api(`/api/history${query}`, { signal }), HISTORY_POLL_MS, query), query };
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
