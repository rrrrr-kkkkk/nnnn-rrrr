import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
interface Toast { id: string; kind: 'success' | 'error' | 'info'; message: string; }
interface ToastState { items: Toast[]; }
const slice = createSlice({ name: 'toasts', initialState: { items: [] } as ToastState, reducers: {
  pushToast: (state, action: PayloadAction<Omit<Toast, 'id'>>) => { state.items = [...state.items.slice(-2), { ...action.payload, id: `${Date.now()}-${Math.random()}` }]; },
  dismissToast: (state, action: PayloadAction<string>) => { state.items = state.items.filter((item) => item.id !== action.payload); },
} });
export const { pushToast, dismissToast } = slice.actions;
export const toastReducer = slice.reducer;
