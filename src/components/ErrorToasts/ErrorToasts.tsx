import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import './ErrorToasts.scss';

const VISIBLE_LIMIT = 3;
const DURATION = 5_000;

interface Toast {
  id: number;
  message: string;
  leaving: boolean;
}

export const ErrorToastContext = createContext<(message: string) => () => void>(() => () => {});
export const useShowError = () => useContext(ErrorToastContext);

function ErrorToast({ toast, dismiss, remove }: {
  toast: Toast;
  dismiss: (id: number) => void;
  remove: (id: number) => void;
}) {
  const { id, message, leaving } = toast;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (leaving || hovered || focused) return;
    const timer = window.setTimeout(() => dismiss(id), DURATION);
    return () => window.clearTimeout(timer);
  }, [id, dismiss, leaving, hovered, focused]);

  return (
    <div
      className="toast-slot"
      data-leaving={leaving || undefined}
      aria-hidden={leaving || undefined}
      onAnimationEnd={event => {
        if (event.animationName === 'toast-out') remove(id);
      }}
    >
      <div className="toast-slot__inner">
        <div
          className="toast"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          <div className="toast__row">
            <img src="./assets/toast-error.svg" width={20} height={20} alt="" draggable={false} />
            <span className="toast__message" role="alert">{message}</span>
          </div>
          <button
            className="toast__close"
            type="button"
            aria-label="Закрыть уведомление"
            disabled={leaving}
            onClick={() => dismiss(id)}
          >
            <img src="./assets/toast-close.svg" width={20} height={20} alt="" draggable={false} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ErrorToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const remove = useCallback((id: number) => {
    setToasts(items => items.filter(item => item.id !== id));
  }, []);
  const dismiss = useCallback((id: number) => {
    setToasts(items => items.map(item => item.id === id ? { ...item, leaving: true } : item));
  }, []);
  const showError = useCallback((message: string) => {
    const id = ++nextId.current;
    setToasts(items => {
      const visible = items.filter(item => !item.leaving);
      const oldest = visible.length >= VISIBLE_LIMIT ? visible[0] : null;
      const stack = items.map(item => item === oldest ? { ...item, leaving: true } : item);
      return [...stack, { id, message, leaving: false }];
    });
    return () => dismiss(id);
  }, [dismiss]);

  return (
    <ErrorToastContext.Provider value={showError}>
      {children}
      <div className="error-toasts">
        {toasts.map(toast => (
          <ErrorToast key={toast.id} toast={toast} dismiss={dismiss} remove={remove} />
        ))}
      </div>
    </ErrorToastContext.Provider>
  );
}
