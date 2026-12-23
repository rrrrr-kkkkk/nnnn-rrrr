import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../features/shared/hooks';
import { dismissToast } from '../../features/shared/toastSlice';
import './molecules.scss';

export function ToastViewport() {
  const items = useAppSelector((state) => state.toasts.items);
  const dispatch = useAppDispatch();
  return <div className="toast-viewport" aria-live="polite" aria-relevant="additions">
    {items.map((item) => <ToastItem key={item.id} item={item} dispatch={dispatch} />)}
  </div>;
}

function ToastItem({ item, dispatch }: { item: { id: string; kind: 'success' | 'error' | 'warning' | 'info'; message: string }; dispatch: ReturnType<typeof useAppDispatch> }) {
  const onDismiss = () => dispatch(dismissToast(item.id));
  useEffect(() => { const timer = window.setTimeout(() => dispatch(dismissToast(item.id)), 5000); return () => window.clearTimeout(timer); }, [item.id, dispatch]);
  return <div className={`toast toast--${item.kind}`} role={item.kind === 'error' ? 'alert' : 'status'}>
    <span aria-hidden="true">{item.kind === 'error' ? '!' : item.kind === 'success' ? '✓' : item.kind === 'warning' ? '!' : 'i'}</span>
    <span>{item.message}</span>
    <button aria-label="Dismiss notification" onClick={onDismiss}>×</button>
  </div>;
}
