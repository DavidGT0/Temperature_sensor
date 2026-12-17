// Inner-page header: the way back sits first, at the top right where a right-to-left reader starts,
// with a chevron pointing right (backwards in Hebrew), like the back button of a phone app.
export default function PageHead({ title, onBack }) {
    return (
        <div className="page-head">
            <button type="button" className="back" onClick={onBack}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
                לעמוד הראשי
            </button>
            <h2>{title}</h2>
        </div>
    );
}
