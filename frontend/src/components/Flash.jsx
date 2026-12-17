import { alertMessage, ALERT_LABEL } from '../alertText';

// "Breaking news" strip under the masthead while alerts are active; opens the alerts page.
export default function Flash({ alerts }) {
    if (!alerts || alerts.length === 0) return null;
    return (
        <a href="#alerts" className="flash" role="alert">
            <span className="flash-label">מבזק</span>
            <ul>
                {alerts.map(a => <li key={a.id}><b>{ALERT_LABEL[a.type]}:</b> {alertMessage(a)}</li>)}
            </ul>
        </a>
    );
}
