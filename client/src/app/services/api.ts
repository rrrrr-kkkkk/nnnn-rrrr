import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { getToken, clearToken } from './token';
import { logout } from '../../features/auth/sessionSlice';
import { pushToast } from '../../features/shared/toastSlice';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';
const API_ROOT = API_BASE.replace(/\/api\/v1\/?$/, '');
const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE,
  prepareHeaders: (headers) => { const token = getToken(); if (token) headers.set('authorization', `Bearer ${token}`); return headers; },
});

export const api = createApi({
  reducerPath: 'api',
  baseQuery: async (args, apiContext, extraOptions) => {
    const result = await rawBaseQuery(args, apiContext, extraOptions);
    if (result.error) {
      const data = result.error.data as { message?: string } | undefined;
      if (result.error.status === 401) { clearToken(); apiContext.dispatch(logout()); }
      apiContext.dispatch(pushToast({ kind: 'error', message: data?.message ?? 'Something went wrong. Please try again.' }));
    }
    return result;
  },
  tagTypes: ['Session'],
  endpoints: (build) => ({
    me: build.query<User, void>({ query: () => '/auth/me' }),
    login: build.mutation<{ token: string; user: User }, { email: string; password: string }>({ query: (body) => ({ url: '/auth/login', method: 'POST', body }) }),
    register: build.mutation<{ token: string; user: User }, { name: string; email: string; password: string }>({ query: (body) => ({ url: '/auth/register', method: 'POST', body }) }),
    logout: build.mutation<void, void>({ query: () => ({ url: '/auth/logout', method: 'POST' }) }),
    health: build.query<{ server: 'UP' | 'DOWN'; database: 'UP' | 'DOWN' }, void>({ query: () => `${API_ROOT}/health` }),
  }),
});

export type Role = 'EMPLOYEE' | 'MANAGER' | 'HR' | 'ADMIN';
export interface User { id: string; name: string; email: string; role: Role; managerId?: string; managerName?: string; leaveBalance: number; }
export const { useMeQuery, useLoginMutation, useRegisterMutation, useLogoutMutation, useHealthQuery } = api;
