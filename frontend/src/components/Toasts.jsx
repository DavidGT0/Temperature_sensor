import { useEffect } from 'react';

function Toast({ toast, onClose }) {
    useEffect(() => {
        const id = setTimeout(() => onClose(toast.id), 15000);
        return () => clearTimeout(id);
    }, [toast.id, onClose]);

    return (
        <div className="toast" role="alert">
            <div>
                <strong>🚨 {toast.title}</strong>
                <div>{toast.text}</div>
            </div>
            <button type="button" className="toast-close" aria-label="סגור" onClick={() => onClose(toast.id)}>✕</button>
        </div>
    );
}

// Pop-ups for alerts that start while the dashboard is open.
export default function Toasts({ toasts, onClose }) {
    if (toasts.length === 0) return null;
    return (
        <div className="toasts" aria-live="assertive">
            {toasts.map(t => <Toast key={t.id} toast={t} onClose={onClose} />)}
        </div>
    );
}
