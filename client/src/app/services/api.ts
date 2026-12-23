import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { getToken, clearToken } from './token';
import { logout } from '../../features/auth/sessionSlice';
import { toast } from '../../features/shared/toastService';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';
const API_ROOT = API_BASE.replace(/\/api\/v1\/?$/, '');
const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE,
  prepareHeaders: (headers) => { const token = getToken(); if (token) headers.set('authorization', `Bearer ${token}`); return headers; },
});

export const api = createApi({
  reducerPath: 'api',
  baseQuery: async (args, apiContext, extraOptions) => {
    const result = await rawBaseQuery(args, apiContext, extraOptions);
    if (result.error) {
      const data = result.error.data as { message?: string } | undefined;
      if (result.error.status === 401) { clearToken(); apiContext.dispatch(logout()); }
      toast.error(apiContext.dispatch, data?.message ?? 'Something went wrong. Please try again.');
    }
    return result;
  },
  tagTypes: ['Session', 'Users', 'Requests', 'Workflows', 'ManagerChanges', 'Notifications', 'Delegations', 'Oversight'],
  endpoints: (build) => ({
    me: build.query<User, void>({ query: () => '/auth/me', providesTags: ['Session'] }),
    login: build.mutation<{ token: string; user: User }, { email: string; password: string }>({ query: (body) => ({ url: '/auth/login', method: 'POST', body }) }),
    register: build.mutation<{ token: string; user: User }, { name: string; email: string; password: string }>({ query: (body) => ({ url: '/auth/register', method: 'POST', body }) }),
    emailAvailability: build.query<{ available: boolean; message?: string }, string>({ query: (email) => ({ url: '/auth/email-availability', params: { email } }) }),
    logout: build.mutation<void, void>({ query: () => ({ url: '/auth/logout', method: 'POST' }) }),
    health: build.query<{ server: 'UP' | 'DOWN'; database: 'UP' | 'DOWN' }, void>({ query: () => `${API_ROOT}/health` }),
    users: build.query<Page<User>, { page?: number; size?: number; search?: string; role?: string; sort?: string }>({ query: (params) => ({ url: '/users', params }), providesTags: ['Users'] }),
    updateUser: build.mutation<User, { id: string; role: Role; managerId: string; leaveBalance: number }>({ query: ({ id, ...body }) => ({ url: `/users/${id}`, method: 'PUT', body }), invalidatesTags: ['Users'] }),
    leaveBalance: build.query<{ balance: number }, void>({ query: () => '/leave-balance', providesTags: ['Session'] }),
    workflows: build.query<Workflow[], void>({ query: () => '/workflows', providesTags: ['Workflows'] }),
    saveWorkflow: build.mutation<Workflow, { id?: string; type: string; steps: WorkflowStep[] }>({ query: ({ id, ...body }) => ({ url: id ? `/workflows/${id}` : '/workflows', method: id ? 'PUT' : 'POST', body }), invalidatesTags: ['Workflows'] }),
    requests: build.query<Page<ApprovalRequest>, { page?: number; size?: number; search?: string; status?: string; type?: string; sort?: string }>({ query: (params) => ({ url: '/requests', params }), providesTags: ['Requests'] }),
    request: build.query<ApprovalRequest, string>({ query: (id) => `/requests/${id}`, providesTags: ['Requests'] }),
    createRequest: build.mutation<ApprovalRequest, Record<string, string | number>>({ query: (body) => ({ url: '/requests', method: 'POST', body }), invalidatesTags: ['Requests', 'Session'] }),
    withdrawRequest: build.mutation<ApprovalRequest, string>({ query: (id) => ({ url: `/requests/${id}/withdraw`, method: 'POST' }), invalidatesTags: ['Requests'] }),
    managerChanges: build.query<Page<ManagerChange>, { page?: number; size?: number; status?: string; sort?: string }>({ query: (params) => ({ url: '/manager-change-requests', params }), providesTags: ['ManagerChanges'] }),
    createManagerChange: build.mutation<ManagerChange, { managerId: string; reason: string }>({ query: (body) => ({ url: '/manager-change-requests', method: 'POST', body }), invalidatesTags: ['ManagerChanges'] }),
    decideManagerChange: build.mutation<ManagerChange, { id: string; decision: 'APPROVE' | 'REJECT'; comment: string }>({ query: ({ id, ...body }) => ({ url: `/manager-change-requests/${id}/decision`, method: 'POST', body }), invalidatesTags: ['ManagerChanges', 'Users'] }),
    notifications: build.query<Page<NotificationItem> & { unread: number }, { page?: number; size?: number }>({ query: (params) => ({ url: '/notifications', params }), providesTags: ['Notifications'] }),
    markNotificationRead: build.mutation<{ id: string; readAt: string }, string>({ query: (id) => ({ url: `/notifications/${id}/read`, method: 'POST' }), invalidatesTags: ['Notifications'] }),
    approvalInbox: build.query<Page<ApprovalRequest>, { page?: number; size?: number; search?: string; type?: string; sort?: string }>({ query: (params) => ({ url: '/approvals/inbox', params }), providesTags: ['Requests'] }),
    decideRequest: build.mutation<ApprovalRequest, { id: string; action: 'APPROVE' | 'REJECT' | 'SEND_BACK'; comment: string }>({ query: ({ id, ...body }) => ({ url: `/approvals/${id}/decision`, method: 'POST', body }), invalidatesTags: ['Requests', 'Notifications', 'Session'] }),
    resubmitRequest: build.mutation<ApprovalRequest, { id: string; title: string; reason: string }>({ query: ({ id, ...body }) => ({ url: `/approvals/${id}/resubmit`, method: 'POST', body }), invalidatesTags: ['Requests', 'Notifications'] }),
    delegations: build.query<Page<DelegationItem>, { page?: number; size?: number; search?: string; status?: string; sort?: string }>({ query: (params) => ({ url: '/delegations', params }), providesTags: ['Delegations'] }),
    createDelegation: build.mutation<DelegationItem, { delegateId: string; startAt: string; endAt: string }>({ query: (body) => ({ url: '/delegations', method: 'POST', body }), invalidatesTags: ['Delegations', 'Requests', 'Notifications'] }),
    revokeDelegation: build.mutation<DelegationItem, string>({ query: (id) => ({ url: `/delegations/${id}/revoke`, method: 'POST' }), invalidatesTags: ['Delegations', 'Requests', 'Notifications'] }),
    dashboard: build.query<DashboardData, void>({ query: () => '/oversight/dashboard', providesTags: ['Oversight', 'Requests', 'Session'] }),
    allRequests: build.query<Page<ApprovalRequest & { ownerEmail?: string; ownerRole?: Role }>, OversightFilters>({ query: (params) => ({ url: '/oversight/requests', params }), providesTags: ['Oversight', 'Requests'] }),
    auditEvents: build.query<Page<AuditEventItem>, AuditFilters>({ query: (params) => ({ url: '/oversight/audit', params }), providesTags: ['Oversight'] }),
  }),
});

export type Role = 'EMPLOYEE' | 'MANAGER' | 'HR' | 'ADMIN';
export interface User { id: string; name: string; email: string; role: Role; managerId?: string; managerName?: string; leaveBalance: number; }
export interface Page<T> { items: T[]; page: number; size: number; total: number; pages: number; }
export interface WorkflowStep { approver: 'MANAGER' | 'HR' | 'ADMIN'; timeout: number; timeoutUnit: 'MINUTES' | 'HOURS' | 'DAYS'; condition: { field: 'ALWAYS' | 'DAYS' | 'AMOUNT'; operator: 'GT' | 'GTE' | 'LT' | 'LTE'; value: number }; }
export interface Workflow { id: string; type: 'LEAVE' | 'WFH' | 'EXPENSE'; version: number; steps: WorkflowStep[]; }
export interface ApprovalStepProgress extends WorkflowStep { approverId: string | null; status: 'WAITING' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'SENT_BACK'; startedAt: string | null; dueAt: string | null; actedAt: string | null; actorId: string | null; onBehalfOfId: string | null; comment: string; }
export interface AuditEntry { id: string; event: string; actorName: string; actorType: 'USER' | 'SYSTEM'; onBehalfOfId: string | null; stepIndex: number | null; comment: string; createdAt: string; }
export interface ApprovalRequest { id: string; ownerId: string; ownerName?: string; type: string; status: string; title: string; reason: string; startDate?: string; endDate?: string; days?: number; amount?: number; currency?: string; workflowVersion: number; currentStep: number; workflowSnapshot: ApprovalStepProgress[]; createdAt: string; resubmissions?: number; canAct?: boolean; canResubmit?: boolean; history?: AuditEntry[]; }
export interface ManagerChange { id: string; employeeId: string; employeeName?: string; managerId: string; managerName?: string; reason: string; status: string; comment?: string; createdAt: string; }
export interface NotificationItem { id: string; entityType: string; entityId: string; message: string; createdAt: string; readAt: string | null; }
export interface DelegationItem { id: string; delegatorId: string; delegatorName?: string; delegateId: string; delegateName?: string; startAt: string; endAt: string; revokedAt: string | null; createdAt: string; }
export interface DashboardData { scope: 'PERSONAL' | 'TEAM' | 'ORGANIZATION'; totals: { total: number; byStatus: Record<string, number>; leaveBalance?: number; pendingApprovals?: number; teamMembers?: number }; recentRequests: ApprovalRequest[]; pendingApprovals: ApprovalRequest[]; }
export interface OversightFilters { page?: number; size?: number; sort?: string; search?: string; type?: string; status?: string; employeeId?: string; from?: string; to?: string; }
export interface AuditFilters { page?: number; size?: number; employeeId?: string; from?: string; to?: string; event?: string; entityType?: string; }
export interface AuditEventItem extends AuditEntry { entityType: string; entityId: string; actorId: string | null; entity: { id: string; label: string; ownerName?: string; ownerEmail?: string }; }
export const { useMeQuery, useLoginMutation, useRegisterMutation, useEmailAvailabilityQuery, useLogoutMutation, useHealthQuery, useUsersQuery, useUpdateUserMutation, useLeaveBalanceQuery, useWorkflowsQuery, useSaveWorkflowMutation, useRequestsQuery, useRequestQuery, useCreateRequestMutation, useWithdrawRequestMutation, useManagerChangesQuery, useCreateManagerChangeMutation, useDecideManagerChangeMutation, useNotificationsQuery, useMarkNotificationReadMutation, useApprovalInboxQuery, useDecideRequestMutation, useResubmitRequestMutation, useDelegationsQuery, useCreateDelegationMutation, useRevokeDelegationMutation, useDashboardQuery, useAllRequestsQuery, useAuditEventsQuery } = api;
