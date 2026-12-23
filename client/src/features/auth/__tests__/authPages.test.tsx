import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { store } from '../../../app/store';
import { api } from '../../../app/services/api';
import { clearToken } from '../../../app/services/token';
import { logout } from '../sessionSlice';
import { LoginPage } from '../LoginPage';
import { RegisterPage } from '../RegisterPage';

function renderAuth(path: '/login' | '/register') {
  return render(<Provider store={store}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/dashboard" element={<div>Dashboard destination</div>} />
  </Routes></MemoryRouter></Provider>);
}

beforeEach(() => { store.dispatch(logout()); store.dispatch(api.util.resetApiState()); clearToken(); });
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

describe('authentication pages', () => {
  it('renders login email placeholder, password placeholder and full-screen auth layout', () => {
    const { container } = renderAuth('/login');
    expect(screen.getByPlaceholderText('alex.smith@approveit.test')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your password')).toBeInTheDocument();
    expect(container.querySelector('.auth-page')).toBeInTheDocument();
    expect(container.querySelector('.field__prefix svg')).toBeInTheDocument();
  });

  it('renders registration fields and shows a four-part password meter only while typing', async () => {
    const user = userEvent.setup();
    renderAuth('/register');
    expect(screen.getByPlaceholderText('Alex Smith')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('alex.smith@approveit.test')).toBeInTheDocument();
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();

    const password = screen.getByPlaceholderText('Create a password');
    await user.type(password, 'weak');
    expect(screen.getByText('Weak password')).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuemax', '4');
    expect(document.querySelectorAll('.strength-meter__segment')).toHaveLength(4);

    await user.clear(password);
    await user.type(password, 'StrongPassword123!');
    expect(screen.getByText('Strong password')).toBeInTheDocument();
    expect(document.querySelectorAll('.strength-meter__segment--strong')).toHaveLength(4);
  });

  it('submits valid login credentials and navigates to the dashboard', async () => {
    const user = userEvent.setup();
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ token: 'test-token', user: { id: 'login-1', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE', leaveBalance: 0 } }), { status: 200, headers: { 'content-type': 'application/json' } }));
    renderAuth('/login');
    await user.type(screen.getByPlaceholderText('alex.smith@approveit.test'), 'alex@example.test');
    await user.type(screen.getByPlaceholderText('Enter your password'), 'Pass123!');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
  });

  it('toggles password visibility in registration', () => {
    renderAuth('/register');
    const password = screen.getByPlaceholderText('Create a password');
    expect(password).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();
  });

  it('submits a valid registration and signs in the new Employee', async () => {
    const user = userEvent.setup();
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ available: true }), { status: 200, headers: { 'content-type': 'application/json' } })).mockResolvedValueOnce(new Response(JSON.stringify({ token: 'new-employee-token', user: { id: 'register-1', name: 'New Employee', email: 'new@example.test', role: 'EMPLOYEE', managerId: null, leaveBalance: 0 } }), { status: 201, headers: { 'content-type': 'application/json' } }));
    renderAuth('/register');
    await user.type(screen.getByPlaceholderText('Alex Smith'), 'New Employee');
    await user.type(screen.getByPlaceholderText('alex.smith@approveit.test'), 'new@example.test');
    await user.type(screen.getByPlaceholderText('Create a password'), 'StrongPassword123!');
    await user.type(screen.getByPlaceholderText('Re-enter your password'), 'StrongPassword123!');
    await user.click(screen.getByRole('button', { name: /Create account/ }));
    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
  });
});
