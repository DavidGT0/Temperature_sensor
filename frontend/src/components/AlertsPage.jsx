import { useState } from 'react';
import { alertMessage, ALERT_LABEL, formatDateTime } from '../alertText';
import PageHead from './PageHead';

function ActiveAlerts({ alerts, canAck, onAck }) {
    const [busy, setBusy] = useState(null);
    const ack = async (id) => {
        setBusy(id);
        try { await onAck(id); } catch { /* stays listed; the next poll shows the real state */ } finally { setBusy(null); }
    };

    if (alerts.length === 0) return <p className="hint">אין התראות פעילות כרגע.</p>;
    return (
        <>
            <ul className="entries">
                {alerts.map(a => (
                    <li key={a.id}>
                        <div>
                            <strong className="live">{ALERT_LABEL[a.type]}</strong> · {alertMessage(a)}
                            <div className="when">מאז {formatDateTime(a.startedAt)}{a.acknowledged ? ' · סומנה כנראתה' : ''}</div>
                        </div>
                        {canAck && !a.acknowledged && (
                            <button type="button" className="btn" disabled={busy === a.id} onClick={() => ack(a.id)}>ראיתי</button>
                        )}
                    </li>
                ))}
            </ul>
            {!canAck && <p className="hint">כדי לסמן התראה כנראתה, התחבר בעמוד ההגדרות.</p>}
        </>
    );
}

function AlertLog({ alerts, error }) {
    if (error && !alerts) return <p className="form-error">{error.message}</p>;
    if (!alerts) return <p className="hint">טוען…</p>;
    if (alerts.length === 0) return <p className="hint">עדיין לא היו התראות.</p>;
    return (
        <ul className="entries">
            {alerts.map(a => (
                <li key={a.id}>
                    <div>
                        <strong>{ALERT_LABEL[a.type]}</strong> · {alertMessage(a)}
                        <div className="when">
                            {formatDateTime(a.startedAt)}
                            {a.resolvedAt ? ` עד ${formatDateTime(a.resolvedAt)}` : <span className="live"> · עדיין פעילה</span>}
                        </div>
                    </div>
                </li>
            ))}
        </ul>
    );
}

export default function AlertsPage({ active, log, logError, canAck, onAck, onBack }) {
    return (
        <main className="page">
            <PageHead title="התראות" onBack={onBack} />
            <section>
                <div className="section-head"><span className="label">פעילות עכשיו</span></div>
                <ActiveAlerts alerts={active || []} canAck={canAck} onAck={onAck} />
            </section>
            <section>
                <div className="section-head"><span className="label">יומן</span></div>
                <AlertLog alerts={log} error={logError} />
            </section>
        </main>
    );
}
