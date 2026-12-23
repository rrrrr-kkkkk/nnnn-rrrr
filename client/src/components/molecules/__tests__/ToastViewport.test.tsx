import { Provider } from 'react-redux';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, jest } from '@jest/globals';
import { store } from '../../../app/store';
import { pushToast } from '../../../features/shared/toastSlice';
import { ToastViewport } from '../ToastViewport';

describe('ToastViewport', () => {
  afterEach(() => jest.useRealTimers());
  it('announces and dismisses a toast', () => {
    store.dispatch(pushToast({ kind: 'error', message: 'Account unavailable.' }));
    render(<Provider store={store}><ToastViewport /></Provider>);
    expect(screen.getByRole('alert')).toHaveTextContent('Account unavailable.');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps queued toasts visible for five seconds from their own arrival', () => {
    jest.useFakeTimers();
    store.dispatch(pushToast({ kind: 'info', message: 'First item.' }));
    render(<Provider store={store}><ToastViewport /></Provider>);
    act(() => { jest.advanceTimersByTime(2000); });
    act(() => { store.dispatch(pushToast({ kind: 'warning', message: 'Second item.' })); });
    expect(screen.getAllByRole('status')).toHaveLength(2);
    act(() => { jest.advanceTimersByTime(3000); });
    expect(screen.getByRole('status')).toHaveTextContent('Second item.');
    act(() => { jest.advanceTimersByTime(2000); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
