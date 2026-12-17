// Highs and lows of the last 24 hours, from the server's exact stats.
export default function Almanac({ stats }) {
    const has = stats && stats.count > 0;
    return (
        <section className="almanac">
            <div className="section-head"><span className="label">לוח היממה</span></div>
            {has ? (
                <dl>
                    <div><dt>שיא חום</dt><dd>{stats.tempMax}°</dd></div>
                    <div><dt>לחות שיא</dt><dd>{stats.humMax}%</dd></div>
                    <div><dt>שפל</dt><dd>{stats.tempMin}°</dd></div>
                    <div><dt>לחות שפל</dt><dd>{stats.humMin}%</dd></div>
                </dl>
            ) : (
                <p className="small">אין מדידות ב־24 השעות האחרונות.</p>
            )}
        </section>
    );
}
