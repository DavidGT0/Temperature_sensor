import { useCallback, useMemo, useRef, useState } from 'react';
import Masthead from './components/Masthead';
import Flash from './components/Flash';
import Lead from './components/Lead';
import Almanac from './components/Almanac';
import SensorChart from './components/SensorChart';
import Period from './components/Period';
import Keys from './components/Keys';
import AlertsPage from './components/AlertsPage';
import SettingsPage from './components/SettingsPage';
import { useAuth, useHistory, useStatus, useAlertHistory, useTheme, useRoute, useConnection } from './hooks';
import { api, historyQuery } from './api';
import { alertMessage, ALERT_LABEL, formatClock } from './alertText';
import { showLocalNotification } from './push';
import { leadSentence, trendFromReadings } from './report';
import { PALETTE } from './theme';
import './App.css';

// When the offline copy was saved: the time, with the date once it is more than a day old.
function savedTime(savedAt) {
    return formatClock(savedAt, Date.now() - Date.parse(savedAt) > 24 * 60 * 60e3);
}

function App() {
    const [filterType, setFilterType] = useState('day');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const { token, login, logout } = useAuth();
    const { choice, theme, setChoice } = useTheme();
    const { route, goHome } = useRoute();
    const connection = useConnection();

    // Alerts that start while the page is open get a system notification; the flash strip shows them all.
    const seenAlerts = useRef(null);
    const onStatus = useCallback((data) => {
        if (seenAlerts.current !== null) {
            for (const a of data.activeAlerts) {
                if (!seenAlerts.current.has(a.id)) showLocalNotification(ALERT_LABEL[a.type], alertMessage(a), a.type);
            }
        }
        seenAlerts.current = new Set(data.activeAlerts.map(a => a.id));
    }, []);

    const status = useStatus(onStatus);
    // The last 24 hours always load: they feed the almanac and the trend, and the chart when "יממה" is chosen.
    const day = useHistory('day', '', '');
    const other = useHistory(filterType, startDate, endDate, filterType !== 'day');
    const chart = filterType === 'day' ? day : other;
    const waitingForRange = historyQuery(filterType, startDate, endDate) === null;

    const s = status.data;
    const activeKey = (s?.activeAlerts || []).map(a => a.id).join(',');
    const alertLog = useAlertHistory(activeKey);

    const trend = useMemo(() => trendFromReadings(day.data?.readings, s?.latest), [day.data, s?.latest]);
    // Offline, the readings on screen are the saved copy: never call them "now", and say nothing about the sensor,
    // which may well be fine (the notice above explains it is this device that has no connection).
    const live = Boolean(s?.online) && !connection.offline;
    const sentence = connection.offline ? null : leadSentence({ latest: s?.latest, trend, stats: day.data?.stats, online: s?.online });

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

    const toggleTheme = useCallback(() => setChoice(theme === 'night' ? 'day' : 'night'), [theme, setChoice]);
    const firstLoad = status.loading && !s && !status.error;

    return (
        <div className={`paper${route === 'home' && !firstLoad ? ' has-keys' : ''}`}>
            <Masthead latest={s?.latest} online={s?.online} theme={theme} onToggleTheme={toggleTheme} compact={route !== 'home'} />
            {connection.offline && (
                <p className="notice" role="status">
                    אין חיבור לאינטרנט. מוצגים הנתונים שנשמרו ב־{savedTime(connection.savedAt)}.
                </p>
            )}
            {status.error && <p className="notice" role="alert">הודעת מערכת: {status.error.message}</p>}
            {route !== 'alerts' && <Flash alerts={s?.activeAlerts} />}

            {route === 'home' && (firstLoad ? <p className="printing">המהדורה בדפוס…</p> : (
                <main className="front">
                    <div className="col col-now">
                        {s && <Lead latest={s.latest} online={live} sentence={sentence} settings={s.settings} />}
                        <Almanac stats={day.data?.stats} />
                    </div>
                    <div className="col col-chart">
                        <SensorChart
                            history={chart.data} loading={chart.loading} error={chart.error}
                            waitingForRange={waitingForRange} filterType={filterType}
                            settings={s?.settings} palette={PALETTE[theme]}
                        />
                        <Period
                            filterType={filterType} setFilterType={setFilterType}
                            startDate={startDate} setStartDate={setStartDate}
                            endDate={endDate} setEndDate={setEndDate}
                        />
                    </div>
                    <Keys alertCount={s?.activeAlerts.length || 0} settings={s?.settings} />
                </main>
            ))}

            {route === 'alerts' && (
                <AlertsPage active={s?.activeAlerts} log={alertLog.data} logError={alertLog.error}
                    canAck={Boolean(token)} onAck={acknowledge} onBack={goHome} />
            )}

            {route === 'settings' && (
                <SettingsPage
                    token={token} onLogin={login} onLogout={logout}
                    settings={s?.settings} pushEnabled={s?.pushEnabled} onSave={saveSettings}
                    themeChoice={choice} onThemeChoice={setChoice} onBack={goHome}
                />
            )}
        </div>
    );
}

export default App;
