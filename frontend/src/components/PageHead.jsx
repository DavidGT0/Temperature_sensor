export default function PageHead({ title, onBack }) {
    return (
        <div className="page-head">
            <h2>{title}</h2>
            <button type="button" className="back" onClick={onBack}><span aria-hidden="true">→</span>חזרה לעמוד הראשי</button>
        </div>
    );
}
