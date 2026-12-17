import SlideSwitch from './SlideSwitch';

const OPTIONS = [
    { value: 'day', label: 'יממה' },
    { value: 'week', label: 'שבוע' },
    { value: 'month', label: 'חודש' },
    { value: 'custom', label: 'תאריכים' },
];

export default function Period({ filterType, setFilterType, startDate, setStartDate, endDate, setEndDate }) {
    const reversed = startDate && endDate && startDate > endDate;
    const today = new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd in local time

    return (
        <div className="period">
            <SlideSwitch label="תקופה בגרף" options={OPTIONS} value={filterType} onChange={setFilterType} />
            {filterType === 'custom' && (
                <div className="date-range">
                    <label>
                        מתאריך
                        <input className="field" type="date" value={startDate} max={endDate || today} onChange={(e) => setStartDate(e.target.value)} />
                    </label>
                    <label>
                        עד תאריך
                        <input className="field" type="date" value={endDate} min={startDate || undefined} max={today} onChange={(e) => setEndDate(e.target.value)} />
                    </label>
                    {reversed && <p className="form-error" role="alert">תאריך ההתחלה חייב להיות לפני תאריך הסיום</p>}
                </div>
            )}
        </div>
    );
}
