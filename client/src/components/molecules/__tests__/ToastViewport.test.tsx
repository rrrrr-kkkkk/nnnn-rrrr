import { Provider } from 'react-redux';
import { fireEvent, render, screen } from '@testing-library/react';
import { store } from '../../../app/store';
import { pushToast } from '../../../features/shared/toastSlice';
import { ToastViewport } from '../ToastViewport';

describe('ToastViewport', () => {
  it('announces and dismisses a toast', () => {
    store.dispatch(pushToast({ kind: 'error', message: 'Account unavailable.' }));
    render(<Provider store={store}><ToastViewport /></Provider>);
    expect(screen.getByRole('alert')).toHaveTextContent('Account unavailable.');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
