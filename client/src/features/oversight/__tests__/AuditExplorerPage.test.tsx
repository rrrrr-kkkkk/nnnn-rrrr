import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuditExplorerPage } from '../AuditExplorerPage';

const mockQuery = jest.fn();
let mockResponse: Record<string, unknown>;
jest.mock('../../../app/services/api', () => ({
  useAuditEventsQuery: (...args: unknown[]) => { mockQuery(...args); return mockResponse; },
  useUsersQuery: () => ({ data: { items: [{ id: 'u1', name: 'Alex Employee', email: 'alex@example.test' }] } }),
}));
beforeEach(() => { mockQuery.mockClear(); mockResponse = { data: { items: [], total: 0, pages: 0 }, isLoading: false, isError: false }; });
const show = () => render(<MemoryRouter><AuditExplorerPage /></MemoryRouter>);

describe('AuditExplorerPage', () => {
  it('shows linked request events with actor, comment and timestamp', () => {
    mockResponse = { data: { items: [{ id: 'a1', event: 'REQUEST_STEP_APPROVED', entityType: 'REQUEST', entityId: 'r1', createdAt: '2026-12-23T00:00:00.000Z', actorName: 'Priya', actorType: 'USER', comment: 'Reviewed', entity: { id: 'r1', label: 'Leave', ownerName: 'Alex', ownerEmail: 'alex@example.test' } }], total: 1, pages: 1 }, isLoading: false, isError: false };
    show();
    expect(screen.getByText('REQUEST STEP APPROVED')).toBeInTheDocument();
    expect(screen.getByText('Priya')).toBeInTheDocument();
    expect(screen.getByText('Reviewed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View history' })).toHaveAttribute('href', '/requests/r1');
  });
  it('shows loading, error and empty results and sends combined filters', async () => {
    mockResponse = { data: undefined, isLoading: true, isError: false }; show();
    expect(screen.getByText('Loading audit events…')).toBeInTheDocument(); cleanup();
    mockResponse = { data: undefined, isLoading: false, isError: true }; show();
    expect(screen.getByRole('alert')).toBeInTheDocument(); cleanup();
    mockResponse = { data: { items: [], total: 0, pages: 0 }, isLoading: false, isError: false }; show();
    fireEvent.change(screen.getByLabelText('Employee'), { target: { value: 'u1' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'REQUEST' } });
    fireEvent.change(screen.getByLabelText('Event'), { target: { value: 'REQUEST_STEP_APPROVED' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-31' } });
    await waitFor(() => expect(mockQuery).toHaveBeenLastCalledWith(expect.objectContaining({ employeeId: 'u1', entityType: 'REQUEST', event: 'REQUEST_STEP_APPROVED', from: '2026-12-01', to: '2026-12-31' })), { timeout: 1000 });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('No audit events match these filters.')).toBeInTheDocument();
  });
});
