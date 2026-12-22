import { describe, expect, it } from '@jest/globals';
import { errorMessage } from '../errorMessage';

describe('errorMessage', () => {
  it('uses a server message when available and a shared fallback otherwise', () => {
    expect(errorMessage({ data: { message: 'Account unavailable.' } })).toBe('Account unavailable.');
    expect(errorMessage({ data: {} })).toBe('Something went wrong. Please try again.');
    expect(errorMessage(null)).toBe('Something went wrong. Please try again.');
  });
});
