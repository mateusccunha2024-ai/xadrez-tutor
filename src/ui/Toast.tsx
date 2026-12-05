import { useEffect } from 'preact/hooks';

export interface ToastProps {
  message: string;
  tone?: 'ok' | 'warn' | 'error';
  /** ms até fechar sozinho (0 = fica até fechar). */
  autoCloseMs?: number;
  onClose?: () => void;
}

export function Toast({ message, tone = 'ok', autoCloseMs = 5000, onClose }: ToastProps) {
  useEffect(() => {
    if (!autoCloseMs || !onClose) return;
    const t = setTimeout(onClose, autoCloseMs);
    return () => clearTimeout(t);
  }, [message, autoCloseMs]);
  return (
    <div class="toast-wrap">
      <div class={`toast${tone !== 'ok' ? ` toast--${tone}` : ''}`} role={tone === 'error' ? 'alert' : 'status'}>
        <span>{message}</span>
        {onClose && <button type="button" class="toast__close" aria-label="Fechar aviso" onClick={onClose}>×</button>}
      </div>
    </div>
  );
}
