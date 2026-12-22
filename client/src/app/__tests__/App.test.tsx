import { afterEach, beforeEach } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { store } from '../store';
import { clearToken } from '../services/token';
import { api } from '../services/api';
import { logout, setUser } from '../../features/auth/sessionSlice';

beforeEach(() => { store.dispatch(logout()); store.dispatch(api.util.resetApiState()); clearToken(); });
afterEach(() => { cleanup(); store.dispatch(logout()); });

describe('application route protection', () => {
  it('redirects a signed-out visitor from the dashboard to login', async () => {
    render(<Provider store={store}><MemoryRouter initialEntries={['/dashboard']}><App /></MemoryRouter></Provider>);
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('redirects an employee from an admin route to the unauthorized page', async () => {
    store.dispatch(setUser({ id: 'employee-1', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE', leaveBalance: 0 }));
    render(<Provider store={store}><MemoryRouter initialEntries={['/users']}><App /></MemoryRouter></Provider>);
    expect(await screen.findByRole('heading', { name: 'Access restricted' })).toBeInTheDocument();
  });
});
