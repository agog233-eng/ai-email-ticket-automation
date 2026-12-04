import { useCallback, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';
import { ToastContext } from './toast-context';

const ICONS = { success: CheckCircle2, error: XCircle, info: Info };
const TONE = { success: 'text-success', error: 'text-danger', info: 'text-primary-soft' };

// Small notification stack in the bottom-right corner. Auto-dismisses after a few seconds.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (type, message, duration = 4000) => {
      const id = nextId.current++;
      setToasts((t) => [...t.slice(-3), { id, type, message }]);
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (m, d) => push('success', m, d),
      error: (m, d) => push('error', m, d ?? 6000),
      info: (m, d) => push('info', m, d),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:left-auto"
      >
        {toasts.map((t) => {
          const Icon = ICONS[t.type];
          return (
            <div
              key={t.id}
              role={t.type === 'error' ? 'alert' : 'status'}
              className="animate-toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-border bg-elevated px-4 py-3 text-sm shadow-[var(--shadow-card)]"
            >
              <Icon className={clsx('mt-0.5 size-4 shrink-0', TONE[t.type])} aria-hidden="true" />
              <p className="flex-1 text-text">{t.message}</p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="rounded text-text-muted transition hover:text-text"
                aria-label="Dismiss notification"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
