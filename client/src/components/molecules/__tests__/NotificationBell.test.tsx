import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { store } from '../../../app/store';
import { setUser, logout } from '../../../features/auth/sessionSlice';
import { NotificationBell } from '../NotificationBell';

const mockMarkRead = jest.fn(() => ({ unwrap: async () => ({}) }));
const mockRefetch = jest.fn();
let mockResult: Record<string, unknown>;
jest.mock('../../../app/services/api', () => ({
  api: { reducerPath: 'api', reducer: () => ({}), middleware: () => (next: (action: unknown) => unknown) => (action: unknown) => next(action) },
  useNotificationsQuery: () => ({ ...mockResult, refetch: mockRefetch }),
  useMarkNotificationReadMutation: () => [mockMarkRead],
}));
beforeEach(() => { mockMarkRead.mockClear(); mockRefetch.mockClear(); mockResult = { data: { items: [], unread: 0 }, isLoading: false }; store.dispatch(logout()); store.dispatch(setUser({ id: 'u1', name: 'Alex', email: 'alex@example.test', role: 'EMPLOYEE', leaveBalance: 2 })); });
const show = () => render(<Provider store={store}><MemoryRouter><NotificationBell /></MemoryRouter></Provider>);

describe('NotificationBell', () => {
  it('shows unread count, opens request notifications, marks them read and refreshes', () => {
    mockResult = { data: { unread: 1, items: [{ id: 'n1', entityType: 'REQUEST', entityId: 'r1', message: 'Request approved.', createdAt: '2026-12-23T00:00:00Z', readAt: null }] }, isLoading: false };
    show();
    expect(screen.getByRole('button', { name: /1 unread/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Notifications/ }));
    expect(mockRefetch).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('link', { name: /Request approved/ }));
    expect(mockMarkRead).toHaveBeenCalledWith('n1');
    expect(screen.getByRole('link', { name: /Request approved/ })).toHaveAttribute('href', '/requests/r1');
  });
  it('renders loading/empty states and directs manager changes to their role page', () => {
    mockResult = { data: undefined, isLoading: true }; show();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('Loading notifications…')).toBeInTheDocument();
    cleanup();
    mockResult = { data: { unread: 0, items: [] }, isLoading: false };
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('You’re all caught up.')).toBeInTheDocument();
    store.dispatch(logout()); store.dispatch(setUser({ id: 'a1', name: 'Admin', email: 'admin@example.test', role: 'ADMIN', leaveBalance: 0 }));
    mockResult = { data: { unread: 0, items: [{ id: 'n2', entityType: 'MANAGER_CHANGE', entityId: 'mc1', message: 'Manager change.', createdAt: '2026-12-23T00:00:00Z', readAt: new Date().toISOString() }] }, isLoading: false };
    cleanup();
    const view = render(<Provider store={store}><MemoryRouter><NotificationBell /></MemoryRouter></Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByRole('link', { name: /Manager change/ })).toHaveAttribute('href', '/manager-requests');
    view.unmount();
  });
});
