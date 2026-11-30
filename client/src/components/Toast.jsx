import { CheckCircle2, AlertTriangle, X } from 'lucide-react';

export function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div className="toast-banner" role="status">
      {isError ? (
        <AlertTriangle size={20} color="#ef4444" />
      ) : (
        <CheckCircle2 size={20} color="#10b981" />
      )}
      <span style={{ fontSize: '0.9rem', fontWeight: 600, flex: 1 }}>{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        style={{
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          color: '#7b889c',
          display: 'flex',
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}
