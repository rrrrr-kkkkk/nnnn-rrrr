/** @jest-environment node */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { configureStore } from '@reduxjs/toolkit';
import { api } from '../api';
import { clearToken, setToken } from '../token';
import { logout, setUser, sessionReducer } from '../../../features/auth/sessionSlice';
import { toastReducer } from '../../../features/shared/toastSlice';

const employee = { id: 'employee-1', name: 'Alex Smith', email: 'alex@example.test', role: 'EMPLOYEE' as const, leaveBalance: 0 };

function makeStore() {
  return configureStore({
    reducer: { session: sessionReducer, toasts: toastReducer, [api.reducerPath]: api.reducer },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
}

afterEach(() => {
  clearToken();
  jest.restoreAllMocks();
});

beforeEach(() => {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  } });
});

describe('central RTK Query API layer', () => {
  it('attaches the token to protected calls and returns the server user', async () => {
    setToken('valid-test-token');
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(employee), { status: 200, headers: { 'content-type': 'application/json' } }));
    const store = makeStore();

    await expect(store.dispatch(api.endpoints.me.initiate()).unwrap()).resolves.toEqual(employee);
    const request = fetchSpy.mock.calls[0][0] as Request;
    expect(request.headers.get('authorization')).toBe('Bearer valid-test-token');
  });

  it('clears an expired session and maps API failures into the shared toast state', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message: 'Sign in to continue.' }), { status: 401, headers: { 'content-type': 'application/json' } }));
    const store = makeStore();
    store.dispatch(setUser(employee));
    setToken('expired-test-token');

    await expect(store.dispatch(api.endpoints.me.initiate()).unwrap()).rejects.toMatchObject({ status: 401 });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(store.getState().session.user).toBeNull();
    expect(store.getState().toasts.items.at(-1)).toMatchObject({ kind: 'error', message: 'Sign in to continue.' });
  });

  it('shows the shared error toast for a protected call with no stored token', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ message: 'Sign in to continue.' }), { status: 401, headers: { 'content-type': 'application/json' } }));
    const store = makeStore();
    await expect(store.dispatch(api.endpoints.me.initiate()).unwrap()).rejects.toMatchObject({ status: 401 });
    expect(store.getState().toasts.items).toHaveLength(1);
  });

  it('uses the expected HTTP methods and payloads for login and registration', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const request = input as Request;
      return new Response(JSON.stringify({ token: 'new-token', user: employee }), { status: 200, headers: { 'content-type': 'application/json' } });
    });
    const store = makeStore();
    await store.dispatch(api.endpoints.login.initiate({ email: employee.email, password: 'Pass123!' })).unwrap();
    await store.dispatch(api.endpoints.register.initiate({ name: employee.name, email: employee.email, password: 'Pass123!' })).unwrap();
    const loginRequest = fetchSpy.mock.calls[0][0] as Request;
    const registerRequest = fetchSpy.mock.calls[1][0] as Request;
    expect(loginRequest.method).toBe('POST');
    expect(await loginRequest.clone().json()).toEqual({ email: employee.email, password: 'Pass123!' });
    expect(await registerRequest.clone().json()).toEqual({ name: employee.name, email: employee.email, password: 'Pass123!' });
  });

  it('uses the root health endpoint and falls back when the server has no message', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ server: 'UP', database: 'UP' }), { status: 200, headers: { 'content-type': 'application/json' } }));
    const store = makeStore();
    await expect(store.dispatch(api.endpoints.health.initiate()).unwrap()).resolves.toEqual({ server: 'UP', database: 'UP' });
    expect((fetchSpy.mock.calls[0][0] as Request).url).toBe('http://localhost:4000/health');

    fetchSpy.mockResolvedValueOnce(new Response('{}', { status: 503, headers: { 'content-type': 'application/json' } }));
    await expect(store.dispatch(api.endpoints.health.initiate(undefined, { forceRefetch: true })).unwrap()).rejects.toMatchObject({ status: 503 });
    expect(store.getState().toasts.items.at(-1)?.message).toBe('Something went wrong. Please try again.');
  });
});
