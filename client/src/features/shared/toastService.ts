import type { AppDispatch } from '../../app/store';
import { pushToast } from './toastSlice';

const send = (dispatch: AppDispatch, kind: 'success' | 'error' | 'warning' | 'info', message: string) => dispatch(pushToast({ kind, message }));
export const toast = {
  success: (dispatch: AppDispatch, message: string) => send(dispatch, 'success', message),
  error: (dispatch: AppDispatch, message: string) => send(dispatch, 'error', message),
  warning: (dispatch: AppDispatch, message: string) => send(dispatch, 'warning', message),
  info: (dispatch: AppDispatch, message: string) => send(dispatch, 'info', message),
};
