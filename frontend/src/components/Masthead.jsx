import { formatClock } from '../alertText';

const DAY_MS = 24 * 60 * 60e3;

function editionText(latest, online) {
    if (!latest) return 'אין עדיין מדידות';
    const old = Date.now() - Date.parse(latest.timestamp) > DAY_MS;
    const time = formatClock(latest.timestamp, old);
    return online ? `מהדורת ${time}` : `החיישן לא משדר מאז ${time}`;
}

function MoonIcon() {
    return <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>;
}
function SunIcon() {
    return <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
}

export default function Masthead({ latest, online, theme, onToggleTheme, compact }) {
    const today = new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const night = theme === 'night';
    return (
        <header className={`masthead${compact ? ' compact' : ''}`}>
            <div className="meta">
                <span>{today}</span>
                <span className="meta-end">
                    <span className={latest && !online ? 'offline' : undefined}>{editionText(latest, online)}</span>
                    <button type="button" className="theme-toggle" onClick={onToggleTheme} aria-label={night ? 'מעבר למצב יום' : 'מעבר למצב לילה'}>
                        {night ? <SunIcon /> : <MoonIcon />}{night ? 'יום' : 'לילה'}
                    </button>
                </span>
            </div>
            <h1><a href="#">מזג האוויר בחדר</a></h1>
            <div className="double-rule" />
        </header>
    );
}
