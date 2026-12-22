import { Provider } from 'react-redux';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { store } from '../../../app/store';
import { setUser, logout } from '../../../features/auth/sessionSlice';
import { setToken } from '../../../app/services/token';
import { AppShell } from '../AppShell';
import { LoadingPage } from '../LoadingPage';

describe('AppShell and loading state', () => {
  beforeEach(() => {
    store.dispatch(logout());
    store.dispatch(setUser({ id: 'shell-1', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE', leaveBalance: 0 }));
  });

  it('shows role-specific navigation and a profile menu in the upper-right', () => {
    render(<Provider store={store}><MemoryRouter initialEntries={['/dashboard']}><Routes><Route element={<AppShell />}><Route path="/dashboard" element={<div>Dashboard content</div>} /></Route></Routes></MemoryRouter></Provider>);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Requests' })).toBeInTheDocument();
    expect(screen.getByText('Employee')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu for Alex Smith' }));
    expect(screen.getByText('alex@example.test')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.queryByText('System up')).not.toBeInTheDocument();
  });

  it('opens the compact navigation menu on mobile', () => {
    render(<Provider store={store}><MemoryRouter><AppShell /></MemoryRouter></Provider>);
    const toggle = screen.getByRole('button', { name: 'Toggle navigation' });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toHaveClass('topbar__nav--open');
  });

  it('clears the local user session when sign out is selected', async () => {
    setToken('shell-test-token');
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
    render(<Provider store={store}><MemoryRouter><AppShell /></MemoryRouter></Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu for Alex Smith' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByRole('button', { name: 'Toggle navigation' });
    await waitFor(() => expect(store.getState().session.user).toBeNull());
  });

  it('hides employee-only profile controls after a logout state', () => {
    store.dispatch(logout());
    render(<Provider store={store}><MemoryRouter><AppShell /></MemoryRouter></Provider>);
    expect(screen.queryByText('Employee')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Open profile menu/ })).not.toBeInTheDocument();
  });

  it('renders the shared loading page with its accessible status', () => {
    render(<LoadingPage label="Restoring your session" />);
    expect(screen.getByText('Restoring your session')).toBeInTheDocument();
  });
});
