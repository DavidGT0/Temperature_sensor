// A row of options with a knob that slides to the chosen one, like a physical selector.
export default function SlideSwitch({ label, options, value, onChange }) {
    const index = Math.max(0, options.findIndex(o => o.value === value));
    return (
        <div role="group" aria-label={label} className="switch" style={{ '--n': options.length, '--i': index }}>
            <span className="switch-knob" aria-hidden="true" />
            {options.map(o => (
                <button
                    key={o.value}
                    type="button"
                    className="switch-option"
                    aria-pressed={o.value === value}
                    onClick={() => onChange(o.value)}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}
