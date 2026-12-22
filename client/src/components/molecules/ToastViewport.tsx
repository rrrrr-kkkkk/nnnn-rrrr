import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../features/shared/hooks';
import { dismissToast } from '../../features/shared/toastSlice';
import './molecules.scss';

export function ToastViewport() {
  const items = useAppSelector((state) => state.toasts.items);
  const dispatch = useAppDispatch();
  useEffect(() => {
    const timers = items.map((toast) => window.setTimeout(() => dispatch(dismissToast(toast.id)), 5000));
    return () => timers.forEach(window.clearTimeout);
  }, [items, dispatch]);
  return <div className="toast-viewport" aria-live="polite" aria-relevant="additions">
    {items.map((toast) => <div className={`toast toast--${toast.kind}`} key={toast.id} role={toast.kind === 'error' ? 'alert' : 'status'}>
      <span aria-hidden="true">{toast.kind === 'error' ? '!' : toast.kind === 'success' ? '✓' : 'i'}</span>
      <span>{toast.message}</span>
      <button aria-label="Dismiss notification" onClick={() => dispatch(dismissToast(toast.id))}>×</button>
    </div>)}
  </div>;
}
