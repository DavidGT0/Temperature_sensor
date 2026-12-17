function alertsText(count) {
    if (count === 0) return 'אין התראות פעילות';
    if (count === 1) return 'התראה פעילה אחת';
    return `${count} התראות פעילות`;
}

function rangeText(min, max, unit) {
    if (min != null && max != null) return `${min}${unit} עד ${max}${unit}`;
    if (max != null) return `מעל ${max}${unit}`;
    if (min != null) return `מתחת ל־${min}${unit}`;
    return null;
}

function thresholdsText(settings) {
    if (!settings) return '';
    if (!settings.alertsEnabled) return 'התראות כבויות';
    const temp = rangeText(settings.tempMin, settings.tempMax, '°');
    const hum = rangeText(settings.humMin, settings.humMax, '%');
    if (temp) return `חום ${temp}`;
    if (hum) return `לחות ${hum}`;
    return 'ספים טרם נקבעו';
}

export default function Keys({ alertCount, settings }) {
    return (
        <nav className="keys" aria-label="מדורים">
            <a href="#alerts" className="key">
                <span className="key-title"><span className={`led${alertCount > 0 ? ' on' : ''}`} aria-hidden="true" />התראות</span>
                <span className="key-sub">{alertsText(alertCount)}</span>
            </a>
            <a href="#settings" className="key">
                <span className="key-title">הגדרות וספים</span>
                <span className="key-sub">{thresholdsText(settings)}</span>
            </a>
        </nav>
    );
}
