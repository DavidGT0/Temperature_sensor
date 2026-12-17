import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Brush, ReferenceLine, Legend } from 'recharts';

const TITLES = {
    day: 'מגמה ביממה האחרונה 📊',
    week: 'מגמה בשבוע האחרון 📊',
    month: 'מגמה בחודש האחרון 📊',
    custom: 'מגמה בטווח הנבחר 📊',
};

function formatTime(ts, withDate) {
    const d = new Date(ts);
    const time = d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    return withDate ? `${d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' })} ${time}` : time;
}

function Message({ children }) {
    return <div className="chart-message">{children}</div>;
}

export default function SensorChart({ history, loading, error, waitingForRange, filterType, settings }) {
    let body;
    if (waitingForRange) body = <Message>בחר תאריך התחלה ותאריך סיום כדי להציג את הגרף</Message>;
    else if (error && !history) body = <Message>⚠️ {error.message}</Message>;
    else if (!history) body = <Message>{loading ? 'טוען נתונים...' : ''}</Message>;
    else if (history.readings.length === 0) body = <Message>אין מדידות בטווח הזה</Message>;
    else {
        const withDate = filterType !== 'day';
        const data = history.readings.map(r => ({ ...r, time: formatTime(r.timestamp, withDate) }));
        const lines = settings?.alertsEnabled ? settings : {};
        body = (
            <div className="chart-box" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 10, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid stroke="#333a4d" strokeDasharray="5 5" />
                        <XAxis dataKey="time" stroke="#a0aec0" minTickGap={24} />
                        <YAxis stroke="#a0aec0" domain={['dataMin - 2', 'dataMax + 2']} />
                        <Tooltip contentStyle={{ backgroundColor: '#1a202c', borderColor: '#4a5568', color: '#fff', direction: 'rtl' }} />
                        <Legend />
                        <Line type="monotone" dataKey="temperature" stroke="#ff4757" strokeWidth={3} dot={data.length < 150 ? { r: 2 } : false} name="טמפרטורה (°C)" />
                        <Line type="monotone" dataKey="humidity" stroke="#2ed573" strokeWidth={3} dot={data.length < 150 ? { r: 2 } : false} name="לחות (%)" />
                        {lines.tempMax != null && <ReferenceLine y={lines.tempMax} stroke="#ff4757" strokeDasharray="6 4" label={{ value: `מקס' ${lines.tempMax}°`, fill: '#ff4757', position: 'insideTopLeft' }} />}
                        {lines.tempMin != null && <ReferenceLine y={lines.tempMin} stroke="#ff4757" strokeDasharray="2 4" label={{ value: `מינ' ${lines.tempMin}°`, fill: '#ff4757', position: 'insideBottomLeft' }} />}
                        {lines.humMax != null && <ReferenceLine y={lines.humMax} stroke="#2ed573" strokeDasharray="6 4" label={{ value: `מקס' ${lines.humMax}%`, fill: '#2ed573', position: 'insideTopRight' }} />}
                        {lines.humMin != null && <ReferenceLine y={lines.humMin} stroke="#2ed573" strokeDasharray="2 4" label={{ value: `מינ' ${lines.humMin}%`, fill: '#2ed573', position: 'insideBottomRight' }} />}
                        {data.length > 20 && (
                            <Brush dataKey="time" height={30} stroke="#38bdf8" fill="#0f172a" tickFormatter={() => ''} />
                        )}
                    </LineChart>
                </ResponsiveContainer>
            </div>
        );
    }

    return (
        <section className="chart-section">
            <h2 className="section-title">{TITLES[filterType] || 'מגמה כללית 📊'}</h2>
            {history?.bucketMinutes > 0 && (
                <p className="muted center">כל נקודה היא ממוצע של {history.bucketMinutes} דקות</p>
            )}
            {body}
        </section>
    );
}
