import { Provider } from 'react-redux';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { store } from '../../../app/store';
import { useAppDispatch, useAppSelector, useDebounce } from '../hooks';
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

describe('useDebounce', () => {
  afterEach(() => jest.useRealTimers());

  it('updates after the delay and cancels a pending timer when the value changes', () => {
    jest.useFakeTimers();
    const { result, rerender, unmount } = renderHook(({ value }) => useDebounce(value, 300), { initialProps: { value: 'first' } });
    rerender({ value: 'second' });
    expect(result.current).toBe('first');
    act(() => jest.advanceTimersByTime(299));
    expect(result.current).toBe('first');
    act(() => jest.advanceTimersByTime(1));
    expect(result.current).toBe('second');
    rerender({ value: 'third' });
    unmount();
    act(() => jest.advanceTimersByTime(300));
  });
});
