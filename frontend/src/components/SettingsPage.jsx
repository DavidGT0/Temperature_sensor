import { useEffect, useState } from 'react';
import { currentSubscription, disablePush, enablePush, pushSupported } from '../push';
import PageHead from './PageHead';
import SlideSwitch from './SlideSwitch';

const THEME_OPTIONS = [
    { value: 'auto', label: 'אוטומטי' },
    { value: 'day', label: 'יום' },
    { value: 'night', label: 'לילה' },
];

function LoginForm({ onLogin }) {
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try { await onLogin(password); } catch (err) { setError(err.message); } finally { setBusy(false); }
    };

    return (
        <form className="form" onSubmit={submit}>
            <p className="hint">כדי לקבוע ספי התראה ולקבל התראות למכשיר הזה, התחבר עם סיסמת המנהל.</p>
            <label>
                סיסמה
                <input className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="actions"><button type="submit" className="btn btn-primary" disabled={busy || !password}>{busy ? 'מתחבר…' : 'התחברות'}</button></div>
        </form>
    );
}

const toField = (v) => (v === null || v === undefined ? '' : String(v));
const fromField = (v) => (v.trim() === '' ? null : Number(v));

function ThresholdForm({ settings, onSave }) {
    const [form, setForm] = useState({
        tempMin: toField(settings.tempMin), tempMax: toField(settings.tempMax),
        humMin: toField(settings.humMin), humMax: toField(settings.humMax),
        alertsEnabled: settings.alertsEnabled,
    });
    const [msg, setMsg] = useState(null);
    const [busy, setBusy] = useState(false);
    const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        try {
            await onSave({
                tempMin: fromField(form.tempMin), tempMax: fromField(form.tempMax),
                humMin: fromField(form.humMin), humMax: fromField(form.humMax),
                alertsEnabled: form.alertsEnabled,
            });
            setMsg({ ok: true, text: 'ההגדרות נשמרו.' });
        } catch (err) {
            setMsg({ ok: false, text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const num = (key, label, min, max) => (
        <label>
            {label}
            <input className="field" type="number" inputMode="decimal" step="0.5" min={min} max={max} value={form[key]} onChange={set(key)} placeholder="ללא" />
        </label>
    );

    return (
        <form className="form" onSubmit={submit}>
            <label className="check">
                <input type="checkbox" checked={form.alertsEnabled} onChange={set('alertsEnabled')} />
                הפעל התראות
            </label>
            <fieldset disabled={!form.alertsEnabled}>
                <legend>טמפרטורה (°C)</legend>
                <div className="row">{num('tempMin', 'התרע מתחת ל־', -40, 80)}{num('tempMax', 'התרע מעל', -40, 80)}</div>
            </fieldset>
            <fieldset disabled={!form.alertsEnabled}>
                <legend>לחות (%)</legend>
                <div className="row">{num('humMin', 'התרע מתחת ל־', 0, 100)}{num('humMax', 'התרע מעל', 0, 100)}</div>
            </fieldset>
            <p className="hint">שדה ריק פירושו שאין התראה לסף הזה. התראה נסגרת רק כשהערך חוזר חצי מעלה (או 2% לחות) אל תוך הטווח, כדי שלא תגיע הצפה של התראות.</p>
            {msg && <p className={msg.ok ? 'ok' : 'form-error'} role="status">{msg.text}</p>}
            <div className="actions"><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'שומר…' : 'שמירת הגדרות'}</button></div>
        </form>
    );
}

function PushControl({ token, pushEnabled }) {
    const [subscribed, setSubscribed] = useState(null);
    const [msg, setMsg] = useState(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let cancelled = false;
        currentSubscription().then(sub => { if (!cancelled) setSubscribed(Boolean(sub)); }).catch(() => {});
        return () => { cancelled = true; };
    }, []);

    if (!pushEnabled) return <p className="hint">התראות למכשיר עדיין לא הוגדרו בשרת (חסרים מפתחות VAPID).</p>;
    if (!pushSupported()) {
        return <p className="hint">הדפדפן הזה לא תומך בהתראות. באייפון: שתף ← "הוסף למסך הבית", ואז פתח את האפליקציה משם.</p>;
    }

    const toggle = async () => {
        setBusy(true);
        setMsg(null);
        try {
            if (subscribed) { await disablePush(token); setSubscribed(false); }
            else { await enablePush(token); setSubscribed(true); setMsg('המכשיר הזה יקבל התראות.'); }
        } catch (err) {
            setMsg(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="form">
            <p className="hint">{subscribed ? 'המכשיר הזה מקבל התראות גם כשהאפליקציה סגורה.' : 'קבל התראה לטלפון כשערך חוצה סף, גם כשהאפליקציה סגורה.'}</p>
            <div className="actions">
                <button type="button" className="btn" onClick={toggle} disabled={busy || subscribed === null}>
                    {subscribed ? 'הפסקת התראות במכשיר הזה' : 'קבלת התראות במכשיר הזה'}
                </button>
            </div>
            {msg && <p className="hint" role="status">{msg}</p>}
        </div>
    );
}

function InstallButton() {
    const [prompt, setPrompt] = useState(null);
    useEffect(() => {
        const onPrompt = (e) => { e.preventDefault(); setPrompt(e); };
        window.addEventListener('beforeinstallprompt', onPrompt);
        return () => window.removeEventListener('beforeinstallprompt', onPrompt);
    }, []);
    if (!prompt) return null;
    return (
        <button type="button" className="btn" onClick={async () => { await prompt.prompt(); setPrompt(null); }}>
            התקנה כאפליקציה
        </button>
    );
}

export default function SettingsPage({ token, onLogin, onLogout, settings, pushEnabled, onSave, themeChoice, onThemeChoice, onBack }) {
    return (
        <main className="page">
            <PageHead title="הגדרות וספים" onBack={onBack} />

            <section>
                <div className="section-head"><span className="label">מצב תצוגה</span></div>
                <p className="hint">אוטומטי עובר ללילה לפי הגדרות הטלפון.</p>
                <SlideSwitch label="מצב תצוגה" options={THEME_OPTIONS} value={themeChoice} onChange={onThemeChoice} />
            </section>

            <section>
                <div className="section-head"><span className="label">{token ? 'ספי התראה' : 'התחברות'}</span></div>
                {!token && <LoginForm onLogin={onLogin} />}
                {token && settings && <ThresholdForm settings={settings} onSave={onSave} />}
            </section>

            {token && (
                <section>
                    <div className="section-head"><span className="label">התראות למכשיר</span></div>
                    <PushControl token={token} pushEnabled={pushEnabled} />
                </section>
            )}

            <div className="actions">
                <InstallButton />
                {token && <button type="button" className="btn btn-link" onClick={onLogout}>התנתקות</button>}
            </div>
        </main>
    );
}
