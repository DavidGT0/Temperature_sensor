import { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, ReferenceDot } from 'recharts';
import { formatClock } from '../alertText';

const TITLES = {
    day: 'ב־24 השעות האחרונות',
    week: 'בשבוע האחרון',
    month: 'בחודש האחרון',
    custom: 'בטווח שנבחר',
};

function Tip({ active, payload, withDate }) {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    return (
        <div className="chart-tip">
            <div className="small">{formatClock(p.t, withDate)}</div>
            <div>חום <b>{p.temperature}°</b></div>
            <div>לחות <b>{p.humidity}%</b></div>
        </div>
    );
}

// Points worth a word on the line: the temperature high, low and the latest reading.
function marks(data) {
    let hi = data[0];
    let lo = data[0];
    for (const d of data) {
        if (d.temperature > hi.temperature) hi = d;
        if (d.temperature < lo.temperature) lo = d;
    }
    const last = data.at(-1);
    return { hi: hi === last ? null : hi, lo: lo === last || lo === hi ? null : lo, last };
}

export default function SensorChart({ history, loading, error, waitingForRange, filterType, settings, palette }) {
    const withDate = filterType !== 'day';
    const data = useMemo(
        () => (history?.readings || []).map(r => ({ t: Date.parse(r.timestamp), temperature: r.temperature, humidity: r.humidity })),
        [history],
    );

    let body;
    if (waitingForRange) body = <p className="chart-message">בחר תאריך התחלה ותאריך סיום כדי להציג את הגרף.</p>;
    else if (error && !history) body = <p className="chart-message">{error.message}</p>;
    else if (!history) body = <p className="chart-message">{loading ? 'טוען נתונים…' : ''}</p>;
    else if (data.length === 0) body = <p className="chart-message">אין מדידות בטווח הזה.</p>;
    else {
        const { hi, lo, last } = marks(data);
        const lines = settings?.alertsEnabled ? settings : {};
        const tick = { fill: palette.muted, fontSize: 11, fontFamily: 'Heebo' };
        // The chart box is LTR (time runs left to right). Wrapping Hebrew notes in a right-to-left embedding keeps their word order
        // without flipping SVG text-anchor (which direction: rtl would do, pushing edge labels out of the box).
        const rtl = (text) => `\u202B${text}\u202C`;
        const note = (value, position, color = palette.ink) => ({ value: rtl(value), position, fill: color, fontSize: 12, fontFamily: 'Frank Ruhl Libre' });
        const threshold = (y, axis, text) => (
            <ReferenceLine y={y} yAxisId={axis} stroke={palette.spot} strokeDasharray="5 4" strokeWidth={1}
                label={{ value: rtl(text), position: 'insideTopLeft', fill: palette.spot, fontSize: 11, fontFamily: 'Heebo' }} />
        );

        body = (
            <div className="chart-box" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 230 }}>
                    <LineChart data={data} margin={{ top: 22, right: 16, bottom: 0, left: 16 }}>
                        <CartesianGrid vertical={false} stroke={palette.rule} strokeDasharray="1 3" />
                        <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']}
                            tickFormatter={(t) => formatClock(t, withDate)} tick={tick} stroke={palette.rule} tickLine={false} minTickGap={36} />
                        <YAxis yAxisId="t" hide domain={['dataMin - 1', 'dataMax + 1']} />
                        <YAxis yAxisId="h" hide domain={['dataMin - 4', 'dataMax + 4']} />
                        <Tooltip content={<Tip withDate={withDate} />} cursor={{ stroke: palette.muted, strokeDasharray: '2 3' }} />
                        <Line yAxisId="h" type="monotone" dataKey="humidity" stroke={palette.ink} strokeWidth={1.5} strokeDasharray="2 3" dot={false} isAnimationActive={false} />
                        <Line yAxisId="t" type="monotone" dataKey="temperature" stroke={palette.ink} strokeWidth={2.2} dot={false} isAnimationActive={false} />
                        {lines.tempMax != null && threshold(lines.tempMax, 't', `סף ${lines.tempMax}°`)}
                        {lines.tempMin != null && threshold(lines.tempMin, 't', `סף ${lines.tempMin}°`)}
                        {lines.humMax != null && threshold(lines.humMax, 'h', `סף ${lines.humMax}%`)}
                        {lines.humMin != null && threshold(lines.humMin, 'h', `סף ${lines.humMin}%`)}
                        {hi && <ReferenceDot yAxisId="t" x={hi.t} y={hi.temperature} r={2.5} fill={palette.ink} stroke="none" label={note(`שיא ${hi.temperature}°`, 'top')} />}
                        {lo && <ReferenceDot yAxisId="t" x={lo.t} y={lo.temperature} r={2.5} fill={palette.ink} stroke="none" label={note(`שפל ${lo.temperature}°`, 'bottom')} />}
                        <ReferenceDot yAxisId="t" x={last.t} y={last.temperature} r={3.5} fill={palette.spot} stroke="none" label={note(`${last.temperature}°`, 'left', palette.spot)} />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        );
    }

    const stats = history?.stats;
    return (
        <section className="chart" aria-label="גרף">
            <div className="section-head">
                <h2>{TITLES[filterType] || 'בטווח שנבחר'}</h2>
                {stats?.count > 0 && (
                    <span className="small">
                        {stats.count.toLocaleString('he-IL')} מדידות{history.bucketMinutes > 0 ? ` · ממוצע לכל ${history.bucketMinutes} דק'` : ''}
                    </span>
                )}
            </div>
            <div className="legend" aria-hidden="true"><span><i />חום</span><span><i className="dotted" />לחות</span></div>
            {body}
        </section>
    );
}
