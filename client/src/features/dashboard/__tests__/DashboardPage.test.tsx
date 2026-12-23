import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import { afterEach, jest } from '@jest/globals';
import { MemoryRouter } from 'react-router-dom';
import { store } from '../../../app/store';
import { setUser } from '../../auth/sessionSlice';
import { logout } from '../../auth/sessionSlice';
import DashboardPage from '../DashboardPage';

let mockDashboard: Record<string, unknown>;

jest.mock('../../../app/services/api', () => ({
  api: { reducerPath: 'api', reducer: () => ({}), middleware: () => (next: (action: unknown) => unknown) => (action: unknown) => next(action) },
  useDashboardQuery: () => mockDashboard,
}));

afterEach(() => jest.useRealTimers());
beforeEach(() => { mockDashboard = { data: { scope: 'PERSONAL', totals: { total: 0, byStatus: {}, leaveBalance: 5 }, recentRequests: [], pendingApprovals: [] }, isLoading: false }; });

describe('Employee dashboard', () => {
  it('shows the signed-in employee, current date, manager, four colored stats and empty request states', () => {
    store.dispatch(setUser({ id: 'dash-1', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE', managerId: 'mgr-1', managerName: 'Priya Nair', leaveBalance: 5 }));
    render(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
    expect(screen.getByRole('heading', { name: /Alex/ })).toBeInTheDocument();
    expect(screen.getByText(/Your manager is/)).toBeInTheDocument();
    expect(screen.getByText('Priya Nair')).toBeInTheDocument();
    expect(screen.getByText(/days available/i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Request and leave overview' }).querySelectorAll('.dashboard-stat')).toHaveLength(4);
    expect(screen.getAllByText('No requests to show yet.')).toHaveLength(2);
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

  it('shows manager team requests and approval shortcuts', () => {
    store.dispatch(logout());
    store.dispatch(setUser({ id: 'mgr-1', name: 'Priya Manager', email: 'priya@example.test', role: 'MANAGER', leaveBalance: 10 }));
    mockDashboard = { data: { scope: 'TEAM', totals: { total: 4, byStatus: { PENDING: 2, APPROVED: 1, REJECTED: 0, SENT_BACK: 1, WITHDRAWN: 0 }, pendingApprovals: 1, teamMembers: 3 }, recentRequests: [{ id: 'r-team', title: 'Team leave', type: 'LEAVE', status: 'PENDING', ownerName: 'Alex', currentStep: 0, workflowSnapshot: [{ approver: 'MANAGER', status: 'PENDING' }] }], pendingApprovals: [{ id: 'r-team', title: 'Team leave', ownerName: 'Alex' }] }, isLoading: false };
    render(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
    expect(screen.getByText('Recent team requests')).toBeInTheDocument();
    expect(screen.getByText('Team members')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View inbox' })).toHaveAttribute('href', '/inbox');
    expect(screen.getAllByText('Team leave')).toHaveLength(2);
  });

  it.each(['HR', 'ADMIN'] as const)('shows organisation dashboard for %s', (role) => {
    store.dispatch(logout());
    store.dispatch(setUser({ id: 'org-1', name: `${role} User`, email: 'org@example.test', role, leaveBalance: 0 }));
    mockDashboard = { data: { scope: 'ORGANIZATION', totals: { total: 12, byStatus: { PENDING: 3, APPROVED: 8, REJECTED: 1, SENT_BACK: 0, WITHDRAWN: 0 }, pendingApprovals: 2 }, recentRequests: [], pendingApprovals: [] }, isLoading: false };
    render(<Provider store={store}><MemoryRouter><DashboardPage /></MemoryRouter></Provider>);
    expect(screen.getByText('All requests')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View all/ })).toHaveAttribute('href', '/all-requests');
    expect(screen.getByRole('link', { name: /Open audit explorer/ })).toHaveAttribute('href', '/audit');
    if (role === 'HR') expect(screen.getByRole('link', { name: /New request/ })).toBeInTheDocument();
    else expect(screen.queryByRole('link', { name: /New request/ })).not.toBeInTheDocument();
  });
});
