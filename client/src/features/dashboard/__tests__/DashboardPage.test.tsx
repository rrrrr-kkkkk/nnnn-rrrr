import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import { afterEach, jest } from '@jest/globals';
import { MemoryRouter } from 'react-router-dom';
import { store } from '../../../app/store';
import { setUser } from '../../auth/sessionSlice';
import { logout } from '../../auth/sessionSlice';
import DashboardPage from '../DashboardPage';

jest.mock('../../../app/services/api', () => ({
  api: { reducerPath: 'api', reducer: () => ({}), middleware: () => (next: (action: unknown) => unknown) => (action: unknown) => next(action) },
  useRequestsQuery: () => ({ data: { items: [], total: 0 }, isLoading: false }),
  useLeaveBalanceQuery: () => ({ data: { balance: 5 } }),
  useApprovalInboxQuery: () => ({ data: { items: [], total: 0 } }),
}));

afterEach(() => jest.useRealTimers());

describe('Employee dashboard', () => {
  it('shows the signed-in employee, current date, manager, four colored stats and empty request states', () => {
    store.dispatch(setUser({ id: 'dash-1', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE', managerId: 'mgr-1', managerName: 'Priya Nair', leaveBalance: 5 }));
    render(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
    expect(screen.getByRole('heading', { name: /Alex/ })).toBeInTheDocument();
    expect(screen.getByText(/Your manager is/)).toBeInTheDocument();
    expect(screen.getByText('Priya Nair')).toBeInTheDocument();
    expect(screen.getByText(/days available/i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Request and leave overview' }).querySelectorAll('.dashboard-stat')).toHaveLength(4);
    expect(screen.getByText('Your request history will appear here.')).toBeInTheDocument();
    expect(screen.getByText('You haven’t submitted a request yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /New request/ })).toHaveAttribute('href', '/requests/new');
  });

  it('shows a clear manager state when none is assigned', () => {
    store.dispatch(logout());
    store.dispatch(setUser({ id: 'dash-2', name: 'No Manager', email: 'none@example.test', role: 'EMPLOYEE', leaveBalance: 0 }));
    render(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
    expect(screen.getByText('not assigned yet')).toBeInTheDocument();
  });

  it('uses morning, afternoon and evening greetings based on local time', () => {
    store.dispatch(setUser({ id: 'dash-3', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE', leaveBalance: 0 }));
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-23T08:00:00'));
    const view = render(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
    expect(screen.getByRole('heading', { name: 'Good morning, Alex' })).toBeInTheDocument();
    jest.setSystemTime(new Date('2026-12-23T14:00:00'));
    view.rerender(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
    expect(screen.getByRole('heading', { name: 'Good afternoon, Alex' })).toBeInTheDocument();
    jest.setSystemTime(new Date('2026-12-23T20:00:00'));
    view.rerender(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
    expect(screen.getByRole('heading', { name: 'Good evening, Alex' })).toBeInTheDocument();
  });
});
