import { useEffect, useState } from 'react';
import { currentSubscription, disablePush, enablePush, pushSupported } from '../push';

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
        <form className="settings-form" onSubmit={submit}>
            <p className="muted">כדי לקבוע ספי התראה ולקבל התראות למכשיר הזה, התחבר עם סיסמת המנהל.</p>
            <label>
                סיסמה
                <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn" disabled={busy || !password}>{busy ? 'מתחבר...' : 'התחברות'}</button>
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
            setMsg({ ok: true, text: 'נשמר ✓' });
        } catch (err) {
            setMsg({ ok: false, text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const num = (key, label, min, max) => (
        <label>
            {label}
            <input type="number" inputMode="decimal" step="0.5" min={min} max={max} value={form[key]} onChange={set(key)} placeholder="כבוי" />
        </label>
    );

    return (
        <form className="settings-form" onSubmit={submit}>
            <label className="checkbox">
                <input type="checkbox" checked={form.alertsEnabled} onChange={set('alertsEnabled')} />
                הפעל התראות
            </label>
            <fieldset disabled={!form.alertsEnabled}>
                <legend>טמפרטורה (°C)</legend>
                <div className="field-row">{num('tempMin', 'התרע מתחת ל-', -40, 80)}{num('tempMax', 'התרע מעל', -40, 80)}</div>
            </fieldset>
            <fieldset disabled={!form.alertsEnabled}>
                <legend>לחות (%)</legend>
                <div className="field-row">{num('humMin', 'התרע מתחת ל-', 0, 100)}{num('humMax', 'התרע מעל', 0, 100)}</div>
            </fieldset>
            <p className="muted">שדה ריק = אין התראה לסף הזה. התראה נסגרת רק כשהערך חוזר חצי מעלה (או 2% לחות) אל תוך הטווח, כדי שלא תקבל הצפה של התראות.</p>
            {msg && <p className={msg.ok ? 'form-ok' : 'form-error'} role="status">{msg.text}</p>}
            <button type="submit" className="btn" disabled={busy}>{busy ? 'שומר...' : 'שמור הגדרות'}</button>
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

    if (!pushEnabled) return <p className="muted">התראות למכשיר עדיין לא הוגדרו בשרת (חסרים מפתחות VAPID).</p>;
    if (!pushSupported()) {
        return <p className="muted">הדפדפן הזה לא תומך בהתראות. באייפון: שתף ← "הוסף למסך הבית", ואז פתח את האפליקציה משם.</p>;
    }

    const toggle = async () => {
        setBusy(true);
        setMsg(null);
        try {
            if (subscribed) { await disablePush(token); setSubscribed(false); }
            else { await enablePush(token); setSubscribed(true); setMsg('המכשיר הזה יקבל התראות ✓'); }
        } catch (err) {
            setMsg(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="push-control">
            <button type="button" className="btn btn-secondary" onClick={toggle} disabled={busy || subscribed === null}>
                {subscribed ? '🔕 הפסק התראות במכשיר הזה' : '🔔 קבל התראות במכשיר הזה'}
            </button>
            {msg && <p className="muted">{msg}</p>}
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
        <button type="button" className="btn btn-secondary" onClick={async () => { await prompt.prompt(); setPrompt(null); }}>
            📲 התקן כאפליקציה
        </button>
    );
}

export default function SettingsPanel({ token, onLogin, onLogout, settings, pushEnabled, onSave }) {
    return (
        <section className="panel">
            <h2 className="section-title">{token ? 'הגדרות התראות' : 'התחברות'}</h2>
            {!token && <LoginForm onLogin={onLogin} />}
            {token && settings && (
                <>
                    <ThresholdForm settings={settings} onSave={onSave} />
                    <hr />
                    <h3>התראות למכשיר</h3>
                    <PushControl token={token} pushEnabled={pushEnabled} />
                    <div className="settings-footer">
                        <InstallButton />
                        <button type="button" className="btn btn-link" onClick={onLogout}>התנתקות</button>
                    </div>
                </>
            )}
        </section>
    );
}
