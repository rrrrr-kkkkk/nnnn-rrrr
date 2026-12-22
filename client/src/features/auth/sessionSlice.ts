import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '../../app/services/api';

interface SessionState { user: User | null; }
const initialState: SessionState = { user: null };
const slice = createSlice({ name: 'session', initialState, reducers: { setUser: (state, action: PayloadAction<User>) => { state.user = action.payload; }, logout: (state) => { state.user = null; } } });
export const { setUser, logout } = slice.actions;
export const sessionReducer = slice.reducer;
