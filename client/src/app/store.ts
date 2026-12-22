import { configureStore } from '@reduxjs/toolkit';
import { api } from './services/api';
import { sessionReducer } from '../features/auth/sessionSlice';
import { toastReducer } from '../features/shared/toastSlice';

export const store = configureStore({
  reducer: { session: sessionReducer, toasts: toastReducer, [api.reducerPath]: api.reducer },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
