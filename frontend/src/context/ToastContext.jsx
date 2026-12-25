import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

let toastSeq = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, message, type = 'info', duration = 4500 }) => {
      const id = toastSeq++;
      setToasts((prev) => [...prev, { id, title, message, type }]);
      if (duration > 0) {
        window.setTimeout(() => removeToast(id), duration);
      }
      return id;
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-full max-w-sm flex-col gap-2 sm:right-6 sm:bottom-6"
      >
        {toasts.map((toast) => {
          const styles =
            toast.type === 'success'
              ? {
                  border: 'border-l-[#526B52]',
                  icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-[#526B52]" />,
                }
              : toast.type === 'error'
              ? {
                  border: 'border-l-[#B84D43]',
                  icon: <AlertTriangle className="h-4 w-4 shrink-0 text-[#B84D43]" />,
                }
              : toast.type === 'warning'
              ? {
                  border: 'border-l-[#D97745]',
                  icon: <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97745]" />,
                }
              : {
                  border: 'border-l-[#18231F]',
                  icon: <Info className="h-4 w-4 shrink-0 text-[#526B52]" />,
                };

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-[2px] border border-[#C5C5B8] border-l-[3px] ${styles.border} bg-[#FCFCF8] px-4 py-3 text-[#18231F] shadow-[0_8px_24px_rgba(24,35,31,0.12)] animate-enter`}
            >
              <div className="mt-0.5">{styles.icon}</div>
              <div className="min-w-0 flex-1">
                {toast.title && (
                  <p className="text-[13px] font-semibold leading-tight text-[#18231F]">
                    {toast.title}
                  </p>
                )}
                {toast.message && (
                  <p className="mt-0.5 text-[12px] leading-snug text-[#4B5850]">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="shrink-0 p-0.5 text-[#879B86] transition-colors hover:text-[#18231F]"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
