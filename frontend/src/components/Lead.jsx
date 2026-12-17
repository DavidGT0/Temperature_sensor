import { outOfRange } from '../report';

export default function Lead({ latest, online, sentence, settings }) {
    if (!latest) {
        return <section className="lead"><p className="lead-text">אין עדיין מדידות מהחיישן.</p></section>;
    }
    const on = settings?.alertsEnabled;
    const tempAlarm = on && outOfRange(latest.temperature, settings.tempMin, settings.tempMax);
    const humAlarm = on && outOfRange(latest.humidity, settings.humMin, settings.humMax);

    return (
        <section className={`lead${online ? '' : ' stale'}`} aria-label="המצב בחדר">
            <div className="kicker">{online ? 'עכשיו' : 'מדידה אחרונה'}</div>
            <div className="lead-figures">
                <span className={`big-temp${tempAlarm ? ' alarm' : ''}`} aria-label={`טמפרטורה ${latest.temperature} מעלות`}>
                    {latest.temperature}°
                </span>
                <span className={`hum-figure${humAlarm ? ' alarm' : ''}`}>
                    לחות<b>{latest.humidity}%</b>
                </span>
            </div>
            {sentence && <p className="lead-text">{sentence}</p>}
        </section>
    );
}
