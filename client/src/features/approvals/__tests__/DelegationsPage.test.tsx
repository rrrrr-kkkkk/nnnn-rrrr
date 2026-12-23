import { fireEvent, render, screen } from '@testing-library/react';
import { DelegationsPage } from '../DelegationsPage';

const mockCreate = jest.fn(() => ({ unwrap: async () => ({}) }));
const mockRevoke = jest.fn(() => ({ unwrap: async () => ({}) }));
let mockDelegations: { items: Record<string, unknown>[]; total: number; pages: number };
jest.mock('../../../features/shared/hooks', () => ({ useAppSelector: () => ({ id: 'm1', role: 'MANAGER' }), useDebounce: (value: string) => value }));
jest.mock('../../../app/services/api', () => ({
  useCreateDelegationMutation: () => [mockCreate, { isLoading: false }],
  useRevokeDelegationMutation: () => [mockRevoke],
  useUsersQuery: () => ({ data: { items: [{ id: 'm1', name: 'Priya', role: 'MANAGER' }, { id: 'm2', name: 'Ravi', role: 'MANAGER' }] } }),
  useDelegationsQuery: () => ({ data: mockDelegations, isLoading: false }),
}));
beforeEach(() => { mockDelegations = { items: [], total: 0, pages: 0 }; mockCreate.mockClear(); mockRevoke.mockClear(); });

describe('DelegationsPage', () => {
  it('creates a date-ranged delegation to another Manager', () => {
    render(<DelegationsPage />);
    fireEvent.change(screen.getByLabelText('Manager'), { target: { value: 'm2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create delegation' }));
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ delegateId: 'm2', startAt: expect.any(String), endAt: expect.any(String) }));
  });
  it('lists active delegation state and lets the delegator revoke it', () => {
    mockDelegations = { total: 1, pages: 1, items: [{ id: 'd1', delegatorId: 'm1', delegatorName: 'Priya', delegateId: 'm2', delegateName: 'Ravi', startAt: new Date(Date.now() - 60_000).toISOString(), endAt: new Date(Date.now() + 60_000).toISOString(), revokedAt: null }] };
    render(<DelegationsPage />);
    expect(screen.getByRole('heading', { name: 'Ravi' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    expect(mockRevoke).toHaveBeenCalledWith('d1');
  });
});
