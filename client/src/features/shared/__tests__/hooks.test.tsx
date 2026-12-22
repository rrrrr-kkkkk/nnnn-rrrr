import { Provider } from 'react-redux';
import { fireEvent, render, screen } from '@testing-library/react';
import { store } from '../../../app/store';
import { useAppDispatch, useAppSelector } from '../hooks';
import { setUser, logout } from '../../auth/sessionSlice';

function HookHarness() {
  const user = useAppSelector((state) => state.session.user);
  const dispatch = useAppDispatch();
  return <><span>{user?.name ?? 'Signed out'}</span><button onClick={() => dispatch(setUser({ id: 'hook-1', name: 'Hook User', email: 'hook@example.test', role: 'EMPLOYEE', leaveBalance: 0 }))}>Set user</button></>;
}

describe('typed Redux hooks', () => {
  beforeEach(() => store.dispatch(logout()));

  it('selects state and dispatches typed session actions', () => {
    render(<Provider store={store}><HookHarness /></Provider>);
    expect(screen.getByText('Signed out')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Set user' }));
    expect(screen.getByText('Hook User')).toBeInTheDocument();
  });
});
