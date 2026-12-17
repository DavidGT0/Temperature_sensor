import { alertMessage, ALERT_LABEL, formatDateTime } from '../alertText';

export default function AlertHistory({ alerts, error }) {
    return (
        <section className="panel">
            <h2 className="section-title">יומן התראות</h2>
            {error && !alerts && <p className="form-error">⚠️ {error.message}</p>}
            {alerts && alerts.length === 0 && <p className="muted center">עדיין לא היו התראות</p>}
            {alerts && alerts.length > 0 && (
                <ul className="alert-log">
                    {alerts.map(a => (
                        <li key={a.id} className={a.resolvedAt ? 'resolved' : 'active'}>
                            <span className="log-state">{a.resolvedAt ? '✅' : '🔴'}</span>
                            <div>
                                <strong>{ALERT_LABEL[a.type]}</strong> · {alertMessage(a)}
                                <div className="muted">
                                    {formatDateTime(a.startedAt)}
                                    {a.resolvedAt ? ` עד ${formatDateTime(a.resolvedAt)}` : ' · עדיין פעילה'}
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
