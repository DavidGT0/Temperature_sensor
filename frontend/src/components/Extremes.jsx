const PERIOD = {
    day: 'ב-24 השעות האחרונות',
    week: 'בשבוע האחרון',
    month: 'בחודש האחרון',
    custom: 'בטווח המותאם אישית',
};

// Extremes come from the server over every reading in the range, so they stay exact even when the chart is averaged.
export default function Extremes({ stats, filterType }) {
    return (
        <section className="extremes-section">
            <h3 className="section-title">נקודות קיצון שנמדדו ({PERIOD[filterType] || ''})</h3>
            <div className="extremes-grid-2x2">
                <div className="card card-temp-hot">
                    <h4>טמפרטורה מקסימלית</h4>
                    <p className="mid-value" style={{ color: '#f87171' }}>{stats.tempMax}°C</p>
                </div>
                <div className="card card-hum-wet">
                    <h4>לחות מקסימלית</h4>
                    <p className="mid-value" style={{ color: '#38bdf8' }}>{stats.humMax}%</p>
                </div>
                <div className="card card-temp-cold">
                    <h4>טמפרטורה מינימלית</h4>
                    <p className="mid-value" style={{ color: '#2dd4bf' }}>{stats.tempMin}°C</p>
                </div>
                <div className="card card-hum-dry">
                    <h4>לחות מינימלית</h4>
                    <p className="mid-value" style={{ color: '#a78bfa' }}>{stats.humMin}%</p>
                </div>
            </div>
            <p className="muted center">מבוסס על {stats.count.toLocaleString('he-IL')} מדידות</p>
        </section>
    );
}
