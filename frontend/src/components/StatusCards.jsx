import { minutesAgoText } from '../alertText';

const outOfRange = (value, min, max) =>
    value !== undefined && ((min !== null && min !== undefined && value < min) || (max !== null && max !== undefined && value > max));

export default function StatusCards({ latest, minutesAgo, online, settings }) {
    const temp = latest?.temperature;
    const hum = latest?.humidity;
    const tempAlarm = settings?.alertsEnabled && outOfRange(temp, settings.tempMin, settings.tempMax);
    const humAlarm = settings?.alertsEnabled && outOfRange(hum, settings.humMin, settings.humMax);

    return (
        <section className="status-cards-container">
            <h2 className="section-title">מצב נוכחי</h2>
            <p className={`freshness ${online ? 'online' : 'offline'}`}>
                <span className="dot" aria-hidden="true" />
                {online ? minutesAgoText(minutesAgo) : `החיישן לא משדר · ${minutesAgoText(minutesAgo)}`}
            </p>
            <div className="status-cards">
                <div className={`card card-temp-hot ${tempAlarm ? 'card-alarm' : ''}`}>
                    <h3>טמפרטורה</h3>
                    <p className="big-value temp-color">{temp ?? '--'}°C</p>
                    {tempAlarm && <p className="alarm-text">מחוץ לטווח</p>}
                </div>
                <div className={`card card-hum-wet ${humAlarm ? 'card-alarm' : ''}`}>
                    <h3>לחות</h3>
                    <p className="big-value hum-color">{hum ?? '--'}%</p>
                    {humAlarm && <p className="alarm-text">מחוץ לטווח</p>}
                </div>
            </div>
        </section>
    );
}
