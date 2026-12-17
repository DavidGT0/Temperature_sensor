// Hebrew text for alerts; mirrors backend/src/alerts.js.
export const ALERT_LABEL = {
    temp_high: 'טמפרטורה גבוהה',
    temp_low: 'טמפרטורה נמוכה',
    hum_high: 'לחות גבוהה',
    hum_low: 'לחות נמוכה',
    sensor_offline: 'החיישן לא משדר',
};

export function alertMessage(a) {
    switch (a.type) {
        case 'temp_high': return `נמדדו ${a.value}°C, מעל הסף של ${a.threshold}°C`;
        case 'temp_low': return `נמדדו ${a.value}°C, מתחת לסף של ${a.threshold}°C`;
        case 'hum_high': return `נמדדה לחות ${a.value}%, מעל הסף של ${a.threshold}%`;
        case 'hum_low': return `נמדדה לחות ${a.value}%, מתחת לסף של ${a.threshold}%`;
        case 'sensor_offline': return 'לא התקבלה מדידה מהחיישן כבר יותר מ־25 דקות';
        default: return a.type;
    }
}

export function formatDateTime(value) {
    return new Date(value).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function minutesAgoText(m) {
    if (m === null || m === undefined) return 'אין עדיין מדידות';
    if (m < 1) return 'עודכן עכשיו';
    if (m < 60) return `עודכן לפני ${m} דק'`;
    const h = Math.floor(m / 60);
    if (h < 48) return `עודכן לפני ${h} שע'`;
    return `עודכן לפני ${Math.floor(h / 24)} ימים`;
}
