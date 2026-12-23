import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AllRequestsPage } from '../AllRequestsPage';

const mockQuery = jest.fn();
let mockResponse: Record<string, unknown>;
jest.mock('../../../app/services/api', () => ({
  useAllRequestsQuery: (...args: unknown[]) => { mockQuery(...args); return mockResponse; },
  useUsersQuery: () => ({ data: { items: [{ id: 'u1', name: 'Alex Employee', email: 'alex@example.test' }] } }),
}));
beforeEach(() => { mockQuery.mockClear(); mockResponse = { data: { items: [], total: 0, pages: 0 }, isLoading: false, isError: false }; });
const show = () => render(<MemoryRouter><AllRequestsPage /></MemoryRouter>);

describe('AllRequestsPage', () => {
  it('renders organisation requests, user details, status and history link', () => {
    mockResponse = { data: { items: [{ id: 'r1', title: 'Family leave', reason: 'Travel', type: 'LEAVE', status: 'PENDING', createdAt: '2026-12-23T00:00:00.000Z', ownerName: 'Alex', ownerEmail: 'alex@example.test', currentStep: 0, workflowSnapshot: [{ approver: 'MANAGER' }] }], total: 1, pages: 1 }, isLoading: false, isError: false };
    show();
    expect(screen.getByRole('heading', { name: 'All requests' })).toBeInTheDocument();
    expect(screen.getByText('Family leave')).toBeInTheDocument();
    expect(screen.getByText('Alex', { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'History' })).toHaveAttribute('href', '/requests/r1');
  });
  it('combines filters, clears them and has loading, error and empty states', () => {
    mockResponse = { data: undefined, isLoading: true, isError: false }; show();
    expect(screen.getByText('Loading requests…')).toBeInTheDocument();
    cleanup();
    mockResponse = { data: undefined, isLoading: false, isError: true }; show();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    cleanup();
    mockResponse = { data: { items: [], total: 0, pages: 0 }, isLoading: false, isError: false };
    show();
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'LEAVE' } });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'PENDING' } });
    fireEvent.change(screen.getByLabelText('Employee'), { target: { value: 'u1' } });
    fireEvent.change(screen.getByLabelText('Submitted from'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Submitted to'), { target: { value: '2026-12-31' } });
    expect(mockQuery).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'LEAVE', status: 'PENDING', employeeId: 'u1', from: '2026-12-01', to: '2026-12-31' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('No requests match these filters.')).toBeInTheDocument();
  });
});
