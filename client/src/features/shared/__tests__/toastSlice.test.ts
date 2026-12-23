import { describe, expect, it } from '@jest/globals';
import { dismissToast, pushToast, toastReducer } from '../toastSlice';
import { toast } from '../toastService';

describe('toast state', () => {
  it('adds a uniquely identified toast and removes it by id', () => {
    const state = toastReducer(undefined, pushToast({ kind: 'success', message: 'Saved.' }));
    expect(state.items).toHaveLength(1);
    expect(state.items[0]).toMatchObject({ kind: 'success', message: 'Saved.' });
    expect(state.items[0].id).toEqual(expect.any(String));
    expect(toastReducer(state, dismissToast(state.items[0].id)).items).toEqual([]);
  });

  it('queues multiple toast kinds without dropping older messages', () => {
    let state = toastReducer(undefined, pushToast({ kind: 'info', message: 'one' }));
    state = toastReducer(state, pushToast({ kind: 'info', message: 'two' }));
    state = toastReducer(state, pushToast({ kind: 'info', message: 'three' }));
    state = toastReducer(state, pushToast({ kind: 'error', message: 'four' }));
    state = toastReducer(state, pushToast({ kind: 'warning', message: 'five' }));
    expect(state.items.map((item) => item.message)).toEqual(['one', 'two', 'three', 'four', 'five']);
    expect(state.items[4].kind).toBe('warning');
  });

  it('exposes success, error, warning and info toast methods', () => {
    const dispatch = jest.fn();
    toast.success(dispatch as never, 'Saved'); toast.error(dispatch as never, 'Failed'); toast.warning(dispatch as never, 'Review'); toast.info(dispatch as never, 'Notice');
    expect(dispatch.mock.calls.map(([action]) => action.payload.kind)).toEqual(['success', 'error', 'warning', 'info']);
  });
});
