import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApprovalInboxPage } from '../ApprovalInboxPage';

let mockResult: Record<string, unknown>;
jest.mock('../../../app/services/api', () => ({ useApprovalInboxQuery: () => mockResult }));
beforeEach(() => { mockResult = { data: { items: [], total: 0, pages: 0 }, isLoading: false }; });
const show = () => render(<MemoryRouter><ApprovalInboxPage /></MemoryRouter>);

describe('ApprovalInboxPage', () => {
  it('shows pending request owner, deadline and review link', () => {
    mockResult = { data: { items: [{ id: 'r1', title: 'Leave', reason: 'Travel', type: 'LEAVE', status: 'PENDING', ownerName: 'Alex', currentStep: 0, days: 2, workflowSnapshot: [{ approver: 'MANAGER', status: 'PENDING', dueAt: '2026-12-30T12:00:00Z' }] }], total: 1, pages: 1 }, isLoading: false };
    show();
    expect(screen.getByText('LEAVE · Alex')).toBeInTheDocument();
    expect(screen.getByText('2 leave days')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Review request/ })).toHaveAttribute('href', '/requests/r1');
  });
  it('handles loading and empty inbox states', () => {
    mockResult = { data: undefined, isLoading: true }; show();
    expect(screen.getByText('Loading requests…')).toBeInTheDocument(); cleanup();
    mockResult = { data: { items: [], total: 0, pages: 0 }, isLoading: false }; show();
    expect(screen.getByText('No requests are waiting for your decision.')).toBeInTheDocument();
  });
});
