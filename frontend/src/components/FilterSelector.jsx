const PRESETS = [
    { type: 'day', icon: '🕒', label: 'יממה אחרונה' },
    { type: 'week', icon: '📅', label: 'שבוע אחרון' },
    { type: 'month', icon: '📊', label: 'חודש אחרון' },
    { type: 'custom', icon: '⚙️', label: 'מותאם אישית' },
];

export default function FilterSelector({ filterType, setFilterType, startDate, setStartDate, endDate, setEndDate }) {
    const reversed = startDate && endDate && startDate > endDate;
    const today = new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd in local time

    return (
        <section className="filter-section">
            <h2 className="filter-title">בחר טווח זמן להצגה וניתוח נתונים:</h2>
            <div className="filter-controls">
                <div className="preset-buttons">
                    {PRESETS.map(p => (
                        <button
                            key={p.type}
                            type="button"
                            className={`filter-btn ${filterType === p.type ? 'active' : ''}`}
                            aria-pressed={filterType === p.type}
                            onClick={() => setFilterType(p.type)}
                        >
                            <span aria-hidden="true">{p.icon}</span> {p.label}
                        </button>
                    ))}
                </div>

                {filterType === 'custom' && (
                    <div className="custom-range">
                        <label>
                            מ:
                            <input type="date" value={startDate} max={endDate || today} onChange={(e) => setStartDate(e.target.value)} />
                        </label>
                        <label>
                            עד:
                            <input type="date" value={endDate} min={startDate || undefined} max={today} onChange={(e) => setEndDate(e.target.value)} />
                        </label>
                        {reversed && <p className="form-error" role="alert">תאריך ההתחלה חייב להיות לפני תאריך הסיום</p>}
                    </div>
                )}
            </div>
        </section>
    );
}
