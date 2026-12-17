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

// The chart box is LTR (time runs left to right). A right-to-left embedding keeps Hebrew word order
// without flipping SVG text-anchor (direction: rtl would, pushing edge labels out of the box).
const rtl = (text) => `\u202B${text}\u202C`;

// Which way a note opens: near the left edge it runs right, near the right edge it runs left, so it stays inside the plot.
const edgeOf = (index, count) => (index < count * 0.15 ? 'left' : index > count * 0.85 ? 'right' : 'middle');
const ANCHOR = { left: 'start', middle: 'middle', right: 'end' };

// A word on the line, above or below its point. Recharts passes the point's box as viewBox.
function Note({ viewBox, text, below, edge, color }) {
    if (!viewBox) return null;
    const x = viewBox.x + (viewBox.width || 0) / 2;
    const y = viewBox.y + (viewBox.height || 0) / 2;
    return (
        <text x={x} y={below ? y + 17 : y - 9} textAnchor={ANCHOR[edge]} fill={color} fontSize={12} fontFamily="Frank Ruhl Libre">
            {rtl(text)}
        </text>
    );
}

// Points worth a word on the line: the temperature high, low and the latest reading.
function marks(data) {
    let hi = 0;
    let lo = 0;
    data.forEach((d, i) => {
        if (d.temperature > data[hi].temperature) hi = i;
        if (d.temperature < data[lo].temperature) lo = i;
    });
    const last = data.length - 1;
    const at = (i) => ({ ...data[i], edge: edgeOf(i, data.length) });
    return {
        hi: hi === last ? null : at(hi),
        lo: lo === last || lo === hi ? null : at(lo),
        // Put the latest value on the side the line does not come from, so the words don't sit on the line.
        last: { ...data[last], edge: 'right', below: last > 0 && data[last - 1].temperature > data[last].temperature },
    };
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
        // Threshold labels sit in the left margin, outside the plot, so they never collide with the notes on the line.
        // extendDomain keeps a threshold visible even when the readings stay well away from it.
        const hasThresholds = [lines.tempMax, lines.tempMin, lines.humMax, lines.humMin].some(v => v != null);
        const threshold = (y, axis, text) => (
            <ReferenceLine y={y} yAxisId={axis} stroke={palette.spot} strokeDasharray="5 4" strokeWidth={1} ifOverflow="extendDomain"
                label={{ value: rtl(text), position: 'left', offset: 6, fill: palette.spot, fontSize: 11, fontFamily: 'Heebo' }} />
        );

        body = (
            <div className="chart-box" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 230 }}>
                    <LineChart data={data} margin={{ top: 22, right: 16, bottom: 0, left: hasThresholds ? 48 : 16 }}>
                        <CartesianGrid vertical={false} stroke={palette.rule} strokeDasharray="1 3" />
                        <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']}
                            tickFormatter={(t) => formatClock(t, withDate)} tick={tick} stroke={palette.rule} tickLine={false} minTickGap={36} />
                        {/* Bottom padding leaves room for the "low" note above the time axis, even when the low sits on a threshold. */}
                        <YAxis yAxisId="t" hide domain={['dataMin - 1', 'dataMax + 1']} padding={{ bottom: 20 }} />
                        <YAxis yAxisId="h" hide domain={['dataMin - 4', 'dataMax + 4']} />
                        <Tooltip content={<Tip withDate={withDate} />} cursor={{ stroke: palette.muted, strokeDasharray: '2 3' }} />
                        <Line yAxisId="h" type="monotone" dataKey="humidity" stroke={palette.ink} strokeWidth={1.5} strokeDasharray="2 3" dot={false} isAnimationActive={false} />
                        <Line yAxisId="t" type="monotone" dataKey="temperature" stroke={palette.ink} strokeWidth={2.2} dot={false} isAnimationActive={false} />
                        {lines.tempMax != null && threshold(lines.tempMax, 't', `סף ${lines.tempMax}°`)}
                        {lines.tempMin != null && threshold(lines.tempMin, 't', `סף ${lines.tempMin}°`)}
                        {lines.humMax != null && threshold(lines.humMax, 'h', `סף ${lines.humMax}%`)}
                        {lines.humMin != null && threshold(lines.humMin, 'h', `סף ${lines.humMin}%`)}
                        {hi && <ReferenceDot yAxisId="t" x={hi.t} y={hi.temperature} r={2.5} fill={palette.ink} stroke="none" label={<Note text={`שיא ${hi.temperature}°`} edge={hi.edge} color={palette.ink} />} />}
                        {lo && <ReferenceDot yAxisId="t" x={lo.t} y={lo.temperature} r={2.5} fill={palette.ink} stroke="none" label={<Note text={`שפל ${lo.temperature}°`} edge={lo.edge} below color={palette.ink} />} />}
                        <ReferenceDot yAxisId="t" x={last.t} y={last.temperature} r={3.5} fill={palette.spot} stroke="none" label={<Note text={`${last.temperature}°`} edge={last.edge} below={last.below} color={palette.spot} />} />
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
