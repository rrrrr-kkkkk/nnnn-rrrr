import { describe, expect, it } from '@jest/globals';
import { dismissToast, pushToast, toastReducer } from '../toastSlice';

describe('toast state', () => {
  it('adds a uniquely identified toast and removes it by id', () => {
    const state = toastReducer(undefined, pushToast({ kind: 'success', message: 'Saved.' }));
    expect(state.items).toHaveLength(1);
    expect(state.items[0]).toMatchObject({ kind: 'success', message: 'Saved.' });
    expect(state.items[0].id).toEqual(expect.any(String));
    expect(toastReducer(state, dismissToast(state.items[0].id)).items).toEqual([]);
  });

  it('keeps only the latest three notifications', () => {
    let state = toastReducer(undefined, pushToast({ kind: 'info', message: 'one' }));
    state = toastReducer(state, pushToast({ kind: 'info', message: 'two' }));
    state = toastReducer(state, pushToast({ kind: 'info', message: 'three' }));
    state = toastReducer(state, pushToast({ kind: 'error', message: 'four' }));
    expect(state.items.map((item) => item.message)).toEqual(['two', 'three', 'four']);
  });
});
