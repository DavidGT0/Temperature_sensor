import { useCallback, useRef, useState } from 'react';
import Navbar from './components/Navbar';
import StatusCards from './components/StatusCards';
import FilterSelector from './components/FilterSelector';
import SensorChart from './components/SensorChart';
import Extremes from './components/Extremes';
import AlertBanner from './components/AlertBanner';
import AlertHistory from './components/AlertHistory';
import SettingsPanel from './components/SettingsPanel';
import Toasts from './components/Toasts';
import { useAuth, useHistory, useStatus, useAlertHistory } from './hooks';
import { api } from './api';
import { alertMessage, ALERT_LABEL } from './alertText';
import { showLocalNotification } from './push';
import './App.css';

function App() {
    const [filterType, setFilterType] = useState('day');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [toasts, setToasts] = useState([]);
    const { token, login, logout } = useAuth();

    // Alerts already shown on this page; on first load existing alerts go to the banner without a popup.
    const seenAlerts = useRef(null);
    const onStatus = useCallback((data) => {
        const ids = data.activeAlerts.map(a => a.id);
        if (seenAlerts.current !== null) {
            const fresh = data.activeAlerts.filter(a => !seenAlerts.current.has(a.id));
            if (fresh.length > 0) {
                setToasts(t => [...t, ...fresh.map(a => ({ id: a.id, title: ALERT_LABEL[a.type], text: alertMessage(a) }))]);
                for (const a of fresh) showLocalNotification(ALERT_LABEL[a.type], alertMessage(a), a.type);
            }
        }
        seenAlerts.current = new Set(ids);
    }, []);

    const status = useStatus(onStatus);
    const history = useHistory(filterType, startDate, endDate);
    const activeKey = (status.data?.activeAlerts || []).map(a => a.id).join(',');
    const alertLog = useAlertHistory(activeKey);

    const handleAuthError = useCallback((err) => {
        if (err.status === 401) logout();
        throw err;
    }, [logout]);

    const acknowledge = useCallback(async (id) => {
        await api(`/api/alerts/${id}/ack`, { method: 'POST', token }).catch(handleAuthError);
        status.reload();
        alertLog.reload();
    }, [token, handleAuthError, status, alertLog]);

    const saveSettings = useCallback(async (settings) => {
        await api('/api/settings', { method: 'PUT', body: settings, token }).catch(handleAuthError);
        status.reload();
    }, [token, handleAuthError, status]);

    const closeToast = useCallback((id) => setToasts(t => t.filter(x => x.id !== id)), []);
    const s = status.data;
    const firstLoad = status.loading && !s && !status.error;

    return (
        <>
            <Navbar activeCount={s?.activeAlerts.length || 0} loggedIn={Boolean(token)} />
            <Toasts toasts={toasts} onClose={closeToast} />

            <main className="dashboard-container">
                <header className="dashboard-header">
                    <h1>לוח בקרה חכם - IoT Temperature</h1>
                </header>

                {status.error && (
                    <div className="banner banner-error" role="alert">⚠️ {status.error.message}</div>
                )}

                {firstLoad && <div className="loading">מתחבר לשרת ושולף נתונים... ☁️</div>}

                {s && s.activeAlerts.length > 0 && (
                    <AlertBanner alerts={s.activeAlerts} canAck={Boolean(token)} onAck={acknowledge} />
                )}

                {s && (
                    <div id="status">
                        <StatusCards latest={s.latest} minutesAgo={s.minutesAgo} online={s.online} settings={s.settings} />
                    </div>
                )}

                <div id="filters">
                    <FilterSelector
                        filterType={filterType} setFilterType={setFilterType}
                        startDate={startDate} setStartDate={setStartDate}
                        endDate={endDate} setEndDate={setEndDate}
                    />
                </div>

                <div id="chart">
                    <SensorChart
                        history={history.data} loading={history.loading} error={history.error}
                        waitingForRange={history.query === null}
                        filterType={filterType} settings={s?.settings}
                    />
                </div>

                {history.data && history.data.stats.count > 0 && (
                    <div id="extremes"><Extremes stats={history.data.stats} filterType={filterType} /></div>
                )}

                <div id="alerts">
                    <AlertHistory alerts={alertLog.data} error={alertLog.error} />
                </div>

                <div id="settings">
                    <SettingsPanel
                        token={token} onLogin={login} onLogout={logout}
                        settings={s?.settings} pushEnabled={s?.pushEnabled} onSave={saveSettings}
                    />
                </div>
            </main>
        </>
    );
}

export default App;
