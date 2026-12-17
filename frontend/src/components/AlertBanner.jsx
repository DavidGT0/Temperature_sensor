import { useState } from 'react';
import { alertMessage, ALERT_LABEL, formatDateTime } from '../alertText';

export default function AlertBanner({ alerts, canAck, onAck }) {
    const [busy, setBusy] = useState(null);
    const ack = async (id) => {
        setBusy(id);
        try { await onAck(id); } catch { /* the banner stays; the error shows on the next poll */ } finally { setBusy(null); }
    };

    return (
        <section className="alert-banner" role="alert" aria-live="assertive">
            <h2>🚨 התראות פעילות ({alerts.length})</h2>
            <ul>
                {alerts.map(a => (
                    <li key={a.id} className={a.acknowledged ? 'acknowledged' : ''}>
                        <div>
                            <strong>{ALERT_LABEL[a.type]}</strong> · {alertMessage(a)}
                            <div className="muted">מאז {formatDateTime(a.startedAt)}{a.acknowledged ? ' · אושרה' : ''}</div>
                        </div>
                        {canAck && !a.acknowledged && (
                            <button type="button" className="btn btn-small" disabled={busy === a.id} onClick={() => ack(a.id)}>
                                ראיתי
                            </button>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
