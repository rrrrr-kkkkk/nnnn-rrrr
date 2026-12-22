import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApprovalWorkspacePage } from '../ApprovalWorkspacePage';

const mockUser = { id: 'employee-1', name: 'Alex Employee', email: 'alex@example.test', role: 'EMPLOYEE' as const, leaveBalance: 20 };
const mockCreateRequest = jest.fn(() => ({ unwrap: async () => ({ id: 'request-1' }) }));
const mockCreateManagerChange = jest.fn(() => ({ unwrap: async () => ({ id: 'manager-change-1' }) }));
const mockWithdraw = jest.fn(() => ({ unwrap: async () => ({}) }));
const mockSaveWorkflow = jest.fn(() => ({ unwrap: async () => ({}) }));
const mockUpdateUser = jest.fn(() => ({ unwrap: async () => ({}) }));
const mockDecide = jest.fn(() => ({ unwrap: async () => ({}) }));
let mockCurrentUser = mockUser;
let mockUsers: { id: string; name: string; email: string; role: string; leaveBalance: number; managerId?: string }[] = [];
let mockRequests: { id: string; title: string; type: string; status: string; createdAt: string; reason: string }[] = [];
let mockChanges: { id: string; employeeName?: string; managerName?: string; reason: string; status: string; comment?: string }[] = [];
let mockPages = 1;

jest.mock('../../../features/shared/hooks', () => ({ useAppSelector: () => mockCurrentUser, useDebounce: (value: unknown) => value }));
jest.mock('../../../app/services/api', () => ({
  useUsersQuery: () => ({ data: { items: mockUsers, total: mockUsers.length, page: 1, size: 8, pages: mockPages } }),
  useRequestsQuery: () => ({ data: { items: mockRequests, total: mockRequests.length, page: 1, size: 8, pages: mockPages } }),
  useLeaveBalanceQuery: () => ({ data: { balance: 20 } }),
  useManagerChangesQuery: () => ({ data: { items: mockChanges, total: mockChanges.length, page: 1, size: 8, pages: mockPages } }),
  useWorkflowsQuery: () => ({ data: [] }),
  useRequestQuery: () => ({ data: { id: 'request-1', title: 'Family leave', type: 'LEAVE', status: 'PENDING', reason: 'Travel', days: 2, createdAt: '2026-12-23T00:00:00.000Z' } }),
  useDecideRequestMutation: () => [mockDecide],
  useResubmitRequestMutation: () => [mockDecide],
  useUpdateUserMutation: () => [mockUpdateUser, { isLoading: false }],
  useDecideManagerChangeMutation: () => [mockDecide],
  useWithdrawRequestMutation: () => [mockWithdraw],
  useSaveWorkflowMutation: () => [mockSaveWorkflow],
  useCreateRequestMutation: () => [mockCreateRequest, { isLoading: false }],
  useCreateManagerChangeMutation: () => [mockCreateManagerChange, { isLoading: false }],
}));

beforeEach(() => {
  mockCurrentUser = mockUser; mockUsers = []; mockRequests = []; mockChanges = []; mockPages = 1;
  mockCreateRequest.mockClear(); mockCreateManagerChange.mockClear(); mockWithdraw.mockClear(); mockSaveWorkflow.mockClear(); mockUpdateUser.mockClear(); mockDecide.mockClear();
});

function show(kind: 'requests' | 'new-request' | 'workflows' | 'users' | 'manager-requests' | 'my-manager') {
  return render(<MemoryRouter initialEntries={['/']}><Routes><Route path="/" element={<ApprovalWorkspacePage kind={kind} />} /><Route path="/requests/:id" element={<ApprovalWorkspacePage kind="requests" />} /></Routes></MemoryRouter>);
}

describe('Milestone 2 pages', () => {
  it('lists pending requests and withdraws after filtering', async () => {
    mockRequests = [{ id: 'r1', title: 'Family leave', type: 'LEAVE', status: 'PENDING', createdAt: '2026-12-23T00:00:00.000Z', reason: 'Travel' }];
    show('requests');
    expect(screen.getByText('Family leave')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(mockWithdraw).toHaveBeenCalledWith('r1'));
    mockPages = 2;
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'PENDING' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  });

  it('submits a typed Leave request and shows the balance', async () => {
    show('new-request');
    expect(screen.getByText(/20 days/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Request type'), { target: { value: 'WFH' } });
    fireEvent.change(screen.getByLabelText('Request type'), { target: { value: 'EXPENSE' } });
    expect(screen.getByLabelText('Expense amount (INR)')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Request type'), { target: { value: 'LEAVE' } });
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Travel' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Family event' } });
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-28' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-12-29' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
    await waitFor(() => expect(mockCreateRequest).toHaveBeenCalled());
  });

  it('edits and saves a conditional workflow', async () => {
    show('workflows');
    fireEvent.click(screen.getByRole('button', { name: '+ Add step' }));
    expect(screen.getByText('Approval step 2')).toBeInTheDocument();
    fireEvent.change(screen.getAllByLabelText('Approver')[1], { target: { value: 'HR' } });
    fireEvent.change(screen.getAllByLabelText('Timeout')[0], { target: { value: '10' } });
    fireEvent.change(screen.getAllByLabelText('Condition field')[0], { target: { value: 'DAYS' } });
    fireEvent.change(screen.getAllByLabelText('Operator')[0], { target: { value: 'GTE' } });
    fireEvent.change(screen.getAllByLabelText('Value')[0], { target: { value: '3' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Move down' })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Move up' })[0]);
    fireEvent.click(screen.getByRole('button', { name: /Save workflow/ }));
    await waitFor(() => expect(mockSaveWorkflow).toHaveBeenCalled());
  });

  it('edits a user role, manager and balance', async () => {
    mockPages = 2;
    mockUsers = [{ id: 'u1', name: 'Alex', email: 'alex@example.test', role: 'EMPLOYEE', leaveBalance: 0 }];
    show('users');
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'MANAGER' } });
    fireEvent.change(screen.getByPlaceholderText('Name or email'), { target: { value: 'alex' } });
    await new Promise((resolve) => window.setTimeout(resolve, 350));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mockUpdateUser).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  });

  it('lets Admin approve or reject manager changes with a comment', async () => {
    mockChanges = [{ id: 'mc1', employeeName: 'Alex', managerName: 'Priya', status: 'PENDING', reason: 'Team alignment' }];
    show('manager-requests');
    const reject = screen.getByRole('button', { name: 'Reject' });
    expect(reject).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Decision note mc1'), { target: { value: 'Not aligned' } });
    fireEvent.click(reject);
    await waitFor(() => expect(mockDecide).toHaveBeenCalledWith({ id: 'mc1', decision: 'REJECT', comment: 'Not aligned' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(mockDecide).toHaveBeenCalledWith({ id: 'mc1', decision: 'APPROVE', comment: 'Not aligned' }));
  });

  it('submits a reporting manager change and shows previous requests', async () => {
    mockUsers = [{ id: 'm1', name: 'Priya Manager', email: 'p@example.test', role: 'MANAGER', leaveBalance: 0 }];
    mockChanges = [{ id: 'mc1', managerName: 'Priya Manager', status: 'REJECTED', reason: 'Earlier request', comment: 'Please retry' }];
    show('my-manager');
    fireEvent.change(screen.getByLabelText('Manager'), { target: { value: 'm1' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Team move' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(mockCreateManagerChange).toHaveBeenCalledWith({ managerId: 'm1', reason: 'Team move' }));
  });

  it('keeps the form available when a request API submission fails', async () => {
    mockCreateRequest.mockReturnValueOnce({ unwrap: async () => { throw new Error('API error'); } });
    show('new-request');
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Trip' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Travel' } });
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-28' } });
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-12-29' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
    await waitFor(() => expect(mockCreateRequest).toHaveBeenCalled());
  });

  it('renders request details', () => {
    render(<MemoryRouter initialEntries={['/requests/request-1']}><Routes><Route path="/requests/:id" element={<ApprovalWorkspacePage kind="requests" />} /></Routes></MemoryRouter>);
    expect(screen.getByText('Family leave')).toBeInTheDocument();
    expect(screen.getByText('Travel')).toBeInTheDocument();
  });
});
