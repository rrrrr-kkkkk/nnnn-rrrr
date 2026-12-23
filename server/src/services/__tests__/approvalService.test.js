/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../../models/User.js', () => ({ User: { exists: jest.fn(), find: jest.fn(), findById: jest.fn(), countDocuments: jest.fn(), updateOne: jest.fn() } }));
jest.mock('../../models/Workflow.js', () => ({ Workflow: { create: jest.fn(), find: jest.fn(), findById: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn() } }));
jest.mock('../../models/Request.js', () => ({ Request: { create: jest.fn(), find: jest.fn(), findOne: jest.fn(), findById: jest.fn(), findOneAndUpdate: jest.fn(), countDocuments: jest.fn() } }));
jest.mock('../../models/ManagerChangeRequest.js', () => ({ ManagerChangeRequest: { create: jest.fn(), exists: jest.fn(), find: jest.fn(), countDocuments: jest.fn(), findById: jest.fn() } }));
jest.mock('../../models/AuditEvent.js', () => ({ AuditEvent: { create: jest.fn(), find: jest.fn(), countDocuments: jest.fn() } }));
jest.mock('../../models/Notification.js', () => ({ Notification: { create: jest.fn(), insertMany: jest.fn(), find: jest.fn(), countDocuments: jest.fn(), findOneAndUpdate: jest.fn() } }));
jest.mock('../../models/Delegation.js', () => ({ Delegation: { find: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn(), exists: jest.fn(), create: jest.fn(), countDocuments: jest.fn() } }));
jest.mock('../authService.js', () => ({ mapUser: jest.fn((user) => ({ id: String(user._id), name: user.name, email: user.email, role: user.role, managerId: user.managerId, leaveBalance: user.leaveBalance })) }));

import { User } from '../../models/User.js';
import { Workflow } from '../../models/Workflow.js';
import { Request } from '../../models/Request.js';
import { ManagerChangeRequest } from '../../models/ManagerChangeRequest.js';
import { AuditEvent } from '../../models/AuditEvent.js';
import { Notification } from '../../models/Notification.js';
import { Delegation } from '../../models/Delegation.js';
import * as service from '../approvalService.js';

const user = { _id: '111111111111111111111111', id: '111111111111111111111111', name: 'Employee One', email: 'e@example.test', role: 'EMPLOYEE', managerId: '222222222222222222222222', leaveBalance: 20 };
const manager = { _id: '222222222222222222222222', id: '222222222222222222222222', name: 'Manager One', role: 'MANAGER', managerId: null };
const admin = { ...user, _id: '333333333333333333333333', id: '333333333333333333333333', role: 'ADMIN' };
const workflow = { _id: 'w1', type: 'LEAVE', version: 2, steps: [{ approver: 'MANAGER', timeout: 7, timeoutUnit: 'DAYS', condition: { field: 'ALWAYS', operator: 'GT', value: 0 } }], save: jest.fn(), updatedAt: new Date() };
const query = (value) => ({ populate: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(), sort: jest.fn().mockReturnThis(), skip: jest.fn().mockReturnThis(), limit: jest.fn().mockResolvedValue(value), then: (resolve, reject) => Promise.resolve(value).then(resolve, reject) });

beforeEach(() => { jest.clearAllMocks(); Delegation.exists.mockResolvedValue(false); Delegation.find.mockReturnValue(query([])); });

describe('Milestone 2 workflow rules', () => {
  it('lists and reads workflow details', async () => {
    Workflow.find.mockReturnValue(query([workflow]));
    expect(await service.listWorkflows()).toHaveLength(1);
    Workflow.findById.mockResolvedValue(workflow);
    expect((await service.getWorkflow('w1')).version).toBe(2);
    Workflow.findById.mockResolvedValue(null);
    await expect(service.getWorkflow('missing')).rejects.toMatchObject({ status: 404 });
  });

  it('validates at least one step and supported conditions', async () => {
    await expect(service.saveWorkflow({ type: 'LEAVE', steps: [] })).rejects.toMatchObject({ status: 400 });
    await expect(service.saveWorkflow({ type: 'LEAVE', steps: [{ approver: 'HR', timeout: 1, timeoutUnit: 'DAYS', condition: { field: 'AMOUNT', operator: 'GT', value: 5 } }] })).rejects.toMatchObject({ status: 400 });
    Workflow.findOne.mockResolvedValue(null); Workflow.create.mockResolvedValue(workflow);
    expect((await service.saveWorkflow({ type: 'LEAVE', steps: workflow.steps })).type).toBe('LEAVE');
  });

  it('versions existing workflow definitions', async () => {
    const existing = { ...workflow, type: 'WFH', version: 1, save: jest.fn().mockResolvedValue(true) };
    Workflow.findById.mockResolvedValue(existing);
    const saved = await service.saveWorkflow({ type: 'WFH', steps: workflow.steps }, 'w1');
    expect(saved.version).toBe(2);
    await expect(service.saveWorkflow({ type: 'LEAVE', steps: workflow.steps }, 'w1')).rejects.toMatchObject({ status: 400 });
  });
});

describe('Milestone 2 users and requests', () => {
  it('combines owner request search, status and type filters before pagination', async () => {
    Request.find.mockReturnValue(query([{ _id: 'r1', ownerId: user._id, title: 'Family leave', reason: 'Travel', type: 'LEAVE', status: 'PENDING' }]));
    Request.countDocuments.mockResolvedValue(1);
    const result = await service.listRequests(user, { page: 1, size: 8, search: 'leave', status: 'PENDING', type: 'LEAVE' });
    expect(result.items).toHaveLength(1);
    expect(Request.find.mock.calls[0][0]).toMatchObject({ ownerId: user._id, status: 'PENDING', type: 'LEAVE', $or: [{ title: /leave/i }, { reason: /leave/i }] });
  });

  it('paginates and filters users, limiting Employee picker results to Managers', async () => {
    User.find.mockReturnValue(query([manager])); User.countDocuments.mockResolvedValue(1);
    const page = await service.listUsers(user, { page: 1, size: 8, search: 'm', role: 'HR' });
    expect(page.items).toHaveLength(1);
    expect(User.find.mock.calls[0][0].role).toBe('MANAGER');
    User.find.mockReturnValue(query([user])); User.countDocuments.mockResolvedValue(1);
    await service.listUsers(admin, { role: 'EMPLOYEE' });
    expect(User.find.mock.calls[1][0].role).toBe('EMPLOYEE');
  });

  it('validates user role, leave balance and manager reporting lines', async () => {
    User.findById.mockResolvedValue({ ...user, save: jest.fn() });
    await expect(service.updateUser('e1', { role: 'NOPE', leaveBalance: 2 })).rejects.toMatchObject({ status: 400 });
    await expect(service.updateUser('e1', { role: 'EMPLOYEE', leaveBalance: -2 })).rejects.toMatchObject({ status: 400 });
    await expect(service.updateUser(user._id, { role: 'EMPLOYEE', leaveBalance: 2, managerId: user._id })).rejects.toMatchObject({ status: 400 });
    User.findById.mockResolvedValueOnce({ ...user, save: jest.fn() }).mockResolvedValueOnce({ _id: '444444444444444444444444', role: 'EMPLOYEE' });
    await expect(service.updateUser('e1', { role: 'EMPLOYEE', leaveBalance: 2, managerId: 'u2' })).rejects.toMatchObject({ status: 400 });
  });

  it('updates manager assignments and prevents a reporting loop', async () => {
    const employee = { ...user, managerId: null, save: jest.fn().mockResolvedValue(true), populate: jest.fn().mockResolvedValue(user) };
    User.findById.mockReset().mockResolvedValueOnce(employee).mockResolvedValueOnce({ ...manager, managerId: null });
    expect((await service.updateUser(user._id, { role: 'EMPLOYEE', managerId: manager._id, leaveBalance: 10 })).name).toBe('Employee One');
    const loopManager = { ...manager, managerId: user._id };
    User.findById.mockReset().mockResolvedValueOnce(employee).mockResolvedValueOnce(loopManager).mockResolvedValueOnce(employee);
    await expect(service.updateUser(user._id, { role: 'EMPLOYEE', managerId: manager._id, leaveBalance: 10 })).rejects.toMatchObject({ status: 400 });
  });

  it('reads leave balance and requires workflows and managers before submission', async () => {
    expect(await service.getLeaveBalance(user)).toEqual({ balance: 20 });
    Workflow.findOne.mockResolvedValue(null);
    await expect(service.createRequest(user, { type: 'LEAVE', startDate: '2026-12-28', endDate: '2026-12-29', reason: 'Travel' })).rejects.toMatchObject({ status: 409 });
    Workflow.findOne.mockResolvedValue(workflow);
    await expect(service.createRequest({ ...user, managerId: null }, { type: 'LEAVE', startDate: '2026-12-28', endDate: '2026-12-29', reason: 'Travel' })).rejects.toMatchObject({ status: 409 });
  });

  it('creates each request kind and validates dates, balance and overlap', async () => {
    User.findById.mockResolvedValue(manager);
    Workflow.findOne.mockResolvedValue(workflow);
    Request.findOne.mockResolvedValue(null);
    Request.create.mockImplementation(async (body) => ({ ...body, _id: 'r1', createdAt: new Date() }));
    const leave = await service.createRequest(user, { type: 'LEAVE', title: 'Leave', reason: 'Travel', startDate: '2026-12-28', endDate: '2026-12-29' });
    expect(leave.days).toBe(2);
    await service.createRequest(user, { type: 'EXPENSE', reason: 'Taxi', amount: 200 });
    await service.createRequest(user, { type: 'WFH', reason: 'Home repair', startDate: '2026-12-28', endDate: '2026-12-29' });
    await expect(service.createRequest(user, { type: 'LEAVE', reason: 'Wrong dates', startDate: '2026-12-30', endDate: '2026-12-28' })).rejects.toMatchObject({ status: 400 });
    await expect(service.createRequest(user, { type: 'LEAVE', reason: 'Long leave', startDate: '2026-12-28', endDate: '2027-02-10' })).rejects.toMatchObject({ status: 409 });
    Request.findOne.mockResolvedValue({ _id: 'overlap' });
    await expect(service.createRequest(user, { type: 'WFH', reason: 'Conflict', startDate: '2026-12-28', endDate: '2026-12-29' })).rejects.toMatchObject({ status: 409 });
  });

  it('lists own requests, enforces detail privacy and permits withdrawal only while pending', async () => {
    Request.find.mockReturnValue(query([{ _id: 'r1', ownerId: user._id, status: 'PENDING' }])); Request.countDocuments.mockResolvedValue(1);
    expect((await service.listRequests(user, {})).total).toBe(1);
    Request.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue({ _id: 'r1', ownerId: { _id: '444444444444444444444444' }, workflowSnapshot: [], status: 'PENDING' }) });
    await expect(service.getRequest(user, 'r1')).rejects.toMatchObject({ status: 403 });
    Request.findById.mockReturnValue({ populate: jest.fn().mockResolvedValue({ _id: 'r1', ownerId: { _id: manager._id }, workflowSnapshot: [{ approverId: manager._id, approver: 'MANAGER' }], status: 'PENDING' }) });
    User.findById.mockResolvedValue(manager);
    AuditEvent.find = jest.fn(() => query([]));
    expect((await service.getRequest(manager, 'r1')).id).toBe('r1');
    Request.findOneAndUpdate.mockResolvedValue({ _id: 'r1', ownerId: user._id, status: 'WITHDRAWN' });
    expect((await service.withdrawRequest(user, 'r1')).status).toBe('WITHDRAWN');
    Request.findOneAndUpdate.mockResolvedValue(null);
    await expect(service.withdrawRequest(user, 'r1')).rejects.toMatchObject({ status: 409 });
  });
});

describe('Milestone 2 manager changes', () => {
  it('rejects invalid manager targets, non-Employee callers and list roles', async () => {
    await expect(service.createManagerChange(manager, { managerId: manager._id, reason: 'Team move' })).rejects.toMatchObject({ status: 403 });
    User.findById.mockResolvedValueOnce(null);
    await expect(service.createManagerChange(user, { managerId: manager._id, reason: 'Team move' })).rejects.toMatchObject({ status: 400 });
    User.findById.mockResolvedValueOnce(user);
    await expect(service.createManagerChange(user, { managerId: user._id, reason: 'Team move' })).rejects.toMatchObject({ status: 400 });
    await expect(service.listManagerChanges(manager, {})).rejects.toMatchObject({ status: 403 });
  });

  it('paginates Employee and Admin manager-change lists and supports status filters', async () => {
    ManagerChangeRequest.find.mockReturnValue(query([])); ManagerChangeRequest.countDocuments.mockResolvedValue(0);
    expect((await service.listManagerChanges(user, { status: 'PENDING' })).pages).toBe(0);
    await service.listManagerChanges(admin, {});
    expect(ManagerChangeRequest.find.mock.calls[0][0]).toMatchObject({ employeeId: user._id, status: 'PENDING' });
    expect(ManagerChangeRequest.find.mock.calls[1][0]).toEqual({});
  });

  it('creates a manager-change request and notifications', async () => {
    User.findById.mockReset().mockImplementation(() => Promise.resolve(manager)); ManagerChangeRequest.exists.mockResolvedValue(false);
    const request = { _id: 'mc1', employeeId: user._id, requestedManagerId: manager._id, reason: 'Team move', populate: jest.fn().mockResolvedValue({ _id: 'mc1', employeeId: user, requestedManagerId: manager, reason: 'Team move', status: 'PENDING' }) };
    ManagerChangeRequest.create.mockResolvedValue(request); User.find.mockResolvedValue([]); AuditEvent.create.mockResolvedValue({}); Notification.create.mockResolvedValue({});
    expect((await service.createManagerChange(user, { managerId: manager._id, reason: 'Team move' })).status).toBe('PENDING');
    expect(Notification.create).toHaveBeenCalled();
    ManagerChangeRequest.exists.mockResolvedValue(true);
    await expect(service.createManagerChange(user, { managerId: manager._id, reason: 'Again' })).rejects.toMatchObject({ status: 409 });
  });

  it('rejects bad decision comments and records approval or rejection', async () => {
    await expect(service.decideManagerChange(admin, 'mc1', { decision: 'UNKNOWN' })).rejects.toMatchObject({ status: 400 });
    await expect(service.decideManagerChange(admin, 'mc1', { decision: 'REJECT', comment: ' ' })).rejects.toMatchObject({ status: 400 });
    ManagerChangeRequest.findById.mockResolvedValue(null);
    await expect(service.decideManagerChange(admin, 'missing', { decision: 'APPROVE' })).rejects.toMatchObject({ status: 404 });
    const item = { _id: 'mc1', employeeId: user._id, requestedManagerId: manager._id, status: 'PENDING', save: jest.fn().mockResolvedValue(true), populate: jest.fn().mockResolvedValue({ _id: 'mc1', employeeId: user, requestedManagerId: manager, status: 'APPROVED' }) };
    ManagerChangeRequest.findById.mockResolvedValue(item);
    User.findById.mockReset().mockResolvedValueOnce({ ...user, save: jest.fn() }).mockResolvedValueOnce(manager);
    AuditEvent.create.mockResolvedValue({}); Notification.insertMany.mockResolvedValue([]);
    expect((await service.decideManagerChange(admin, 'mc1', { decision: 'APPROVE' })).status).toBe('APPROVED');
    item.status = 'PENDING'; item.populate.mockResolvedValue({ _id: 'mc1', employeeId: user, requestedManagerId: manager, status: 'REJECTED' });
    expect((await service.decideManagerChange(admin, 'mc1', { decision: 'REJECT', comment: 'Not possible' })).status).toBe('REJECTED');
    item.status = 'APPROVED';
    await expect(service.decideManagerChange(admin, 'mc1', { decision: 'APPROVE' })).rejects.toMatchObject({ status: 409 });
  });
});

describe('Milestone 2 notifications', () => {
  it('lists only the current user notifications with unread count and marks own items read', async () => {
    Notification.find.mockReturnValue(query([{ _id: 'n1', entityType: 'MANAGER_CHANGE', entityId: 'mc1', message: 'Update', createdAt: new Date(), readAt: null }]));
    Notification.countDocuments.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    const result = await service.listNotifications(user, { page: 1, size: 8 });
    expect(result).toMatchObject({ total: 2, unread: 1, items: [{ id: 'n1', message: 'Update' }] });
    expect(Notification.find.mock.calls[0][0]).toEqual({ recipientId: user._id });
    Notification.findOneAndUpdate.mockResolvedValue({ _id: 'n1', readAt: new Date() });
    expect((await service.markNotificationRead(user, 'n1')).id).toBe('n1');
    expect(Notification.findOneAndUpdate.mock.calls[0][0]).toEqual({ _id: 'n1', recipientId: user._id });
    Notification.findOneAndUpdate.mockResolvedValue(null);
    await expect(service.markNotificationRead(user, 'other')).rejects.toMatchObject({ status: 404 });
  });
});

describe('Milestone 3 approvals and deadlines', () => {
  const pending = () => ({
    _id: 'r3', ownerId: user._id, type: 'LEAVE', status: 'PENDING', title: 'Family leave', reason: 'Travel', days: 2, revision: 0, currentStep: 0,
    workflowSnapshot: [{ approver: 'MANAGER', approverId: manager._id, timeout: 7, timeoutUnit: 'DAYS', status: 'PENDING', startedAt: new Date(), dueAt: new Date(Date.now() + 86400000), comment: '' }],
    toObject() { return { ...this, workflowSnapshot: this.workflowSnapshot }; },
  });

  it('approves only the assigned current step and debits leave once', async () => {
    const request = pending();
    Request.findById.mockResolvedValue(request);
    Request.findOneAndUpdate.mockImplementation(async (_filter, update) => ({ ...request, ...update.$set, revision: 1 }));
    User.findById.mockResolvedValue(manager);
    User.updateOne.mockResolvedValue({ modifiedCount: 1 });
    Notification.create.mockResolvedValue({}); Notification.insertMany.mockResolvedValue([]); AuditEvent.create.mockResolvedValue({});
    const result = await service.decideRequest(manager, 'r3', { action: 'APPROVE' });
    expect(result.status).toBe('APPROVED');
    expect(User.updateOne).toHaveBeenCalledWith(expect.objectContaining({ leaveBalance: { $gte: 2 }, leaveDebitedRequests: { $ne: 'r3' } }), expect.objectContaining({ $inc: { leaveBalance: -2 } }));
    expect(AuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({ event: 'REQUEST_STEP_APPROVED', actorId: manager._id, stepIndex: 0 }));
  });

  it('requires a comment for rejection and auto-approves an overdue step as System', async () => {
    const request = pending();
    request.workflowSnapshot[0].dueAt = new Date(Date.now() - 1000);
    Request.findById.mockResolvedValue(request);
    await expect(service.decideRequest(manager, 'r3', { action: 'REJECT' })).rejects.toMatchObject({ status: 400 });
    Request.find.mockReturnValue(query([request]));
    Request.findOneAndUpdate.mockImplementation(async (_filter, update) => ({ ...request, ...update.$set, revision: 1 }));
    User.updateOne.mockResolvedValue({ modifiedCount: 1 });
    Notification.create.mockResolvedValue({}); Notification.insertMany.mockResolvedValue([]); AuditEvent.create.mockResolvedValue({});
    expect(await service.processOverdueApprovals(new Date())).toEqual({ processed: 1 });
    expect(AuditEvent.create).toHaveBeenCalledWith(expect.objectContaining({ event: 'REQUEST_STEP_AUTO_APPROVED', actorId: null, actorType: 'SYSTEM' }));
  });

  it('validates sent-back ownership and resubmits with a fresh approval timer', async () => {
    const request = pending(); request.status = 'SENT_BACK'; request.revision = 4; request.title = 'Old title'; request.reason = 'Old reason';
    Request.findById.mockResolvedValue(request);
    await expect(service.resubmitRequest(manager, 'r3', { title: 'New title', reason: 'Updated reason' })).rejects.toMatchObject({ status: 403 });
    await expect(service.resubmitRequest(user, 'r3', { title: 'x', reason: 'Updated reason' })).rejects.toMatchObject({ status: 400 });
    Request.findOneAndUpdate.mockResolvedValue({ ...request, status: 'PENDING', title: 'New title', reason: 'Updated reason', revision: 5, resubmissions: 1 });
    User.findById.mockResolvedValue(manager); Delegation.find.mockReturnValue(query([])); AuditEvent.create.mockResolvedValue({}); Notification.insertMany.mockResolvedValue([]);
    const result = await service.resubmitRequest(user, 'r3', { title: 'New title', reason: 'Updated reason' });
    expect(result).toMatchObject({ status: 'PENDING', title: 'New title', resubmissions: 1 });
    expect(Request.findOneAndUpdate.mock.calls.at(-1)[0]).toMatchObject({ status: 'SENT_BACK', revision: 4, ownerId: user._id });
  });
});

describe('Milestone 4 dashboard and oversight', () => {
  it('returns live employee metrics and recent owned requests', async () => {
    Request.countDocuments.mockResolvedValueOnce(3).mockResolvedValue(1);
    Request.find.mockReturnValue(query([{ _id: 'r1', ownerId: user._id, status: 'PENDING', type: 'LEAVE' }]));
    const result = await service.getDashboard(user);
    expect(result.scope).toBe('PERSONAL');
    expect(result.totals).toMatchObject({ total: 3, leaveBalance: 20, byStatus: { PENDING: 1 } });
    expect(result.recentRequests).toHaveLength(1);
  });

  it('filters all requests by type, status, employee and date for HR/Admin only', async () => {
    Request.find.mockReturnValue(query([{ _id: 'r1', ownerId: { _id: user._id, name: user.name, email: user.email, role: user.role }, type: 'LEAVE', status: 'PENDING' }]));
    Request.countDocuments.mockResolvedValue(1);
    const result = await service.listAllRequests({ ...admin, role: 'HR' }, { type: 'LEAVE', status: 'PENDING', employeeId: user._id, from: '2026-12-01', to: '2026-12-31' });
    expect(result.items[0]).toMatchObject({ ownerName: user.name, ownerEmail: user.email, type: 'LEAVE' });
    expect(Request.find.mock.calls.at(-1)[0]).toMatchObject({ type: 'LEAVE', status: 'PENDING', ownerId: user._id });
    expect(Request.find.mock.calls.at(-1)[0].createdAt.$lte.toISOString()).toBe('2026-12-31T23:59:59.999Z');
    await expect(service.listAllRequests(user, {})).rejects.toMatchObject({ status: 403 });
    await expect(service.listAllRequests(admin, { from: '2026-12-31', to: '2026-12-01' })).rejects.toMatchObject({ status: 400 });
    await expect(service.listAllRequests(admin, { employeeId: 'not-an-id' })).rejects.toMatchObject({ status: 400 });
    await expect(service.listAllRequests(admin, { type: 'INVALID' })).rejects.toMatchObject({ status: 400 });
    await expect(service.listAllRequests(admin, { status: 'INVALID' })).rejects.toMatchObject({ status: 400 });
  });

  it('returns paginated audit history with linked record and actor details', async () => {
    AuditEvent.find.mockReturnValue(query([{ _id: 'a1', entityType: 'REQUEST', entityId: 'r1', event: 'REQUEST_SUBMITTED', comment: 'Travel', actorId: { _id: user._id, name: user.name }, actorType: 'USER', createdAt: new Date() }]));
    AuditEvent.countDocuments.mockResolvedValue(1);
    Request.find.mockReturnValue(query([{ _id: 'r1', title: 'Family leave', ownerId: { name: user.name, email: user.email } }]));
    const result = await service.listAuditEvents(admin, { entityType: 'REQUEST', from: '2026-12-01', to: '2026-12-31' });
    expect(result.items[0]).toMatchObject({ event: 'REQUEST_SUBMITTED', actorName: user.name, entity: { label: 'Family leave', ownerName: user.name } });
    expect(result.total).toBe(1);
    await expect(service.listAuditEvents(user, {})).rejects.toMatchObject({ status: 403 });
    await expect(service.listAuditEvents(admin, { entityType: 'INVALID' })).rejects.toMatchObject({ status: 400 });
    await expect(service.listAuditEvents(admin, { employeeId: 'not-an-id' })).rejects.toMatchObject({ status: 400 });
    ManagerChangeRequest.find.mockReturnValue(query([])); Delegation.find.mockReturnValue(query([])); Request.find.mockReturnValue(query([])); AuditEvent.find.mockReturnValue(query([])); AuditEvent.countDocuments.mockResolvedValue(0);
    const byEmployee = await service.listAuditEvents(admin, { employeeId: user._id, entityType: 'MANAGER_CHANGE' });
    expect(byEmployee.items).toEqual([]);
  });

  it('returns live team and organisation dashboards for Manager, HR and Admin', async () => {
    const managerRequest = { _id: 'r-team', ownerId: { _id: user._id, name: user.name }, type: 'LEAVE', status: 'PENDING', title: 'Team leave', reason: 'Travel', days: 2, revision: 0, currentStep: 0, workflowSnapshot: [{ approver: 'MANAGER', approverId: manager._id, status: 'PENDING', timeout: 7, timeoutUnit: 'DAYS', dueAt: new Date(Date.now() + 10000) }] };
    User.find.mockReturnValue(query([{ _id: user._id }])); User.findById.mockResolvedValue(manager); Delegation.find.mockReturnValue(query([]));
    Request.find.mockReturnValue(query([managerRequest])); Request.countDocuments.mockResolvedValue(1);
    const managerDashboard = await service.getDashboard(manager);
    expect(managerDashboard).toMatchObject({ scope: 'TEAM', totals: { pendingApprovals: 1, teamMembers: 1 } });
    User.findById.mockResolvedValue(manager); Request.find.mockReturnValue(query([{ ...managerRequest, ownerId: { _id: user._id, name: user.name } }])); Request.countDocuments.mockResolvedValue(2);
    const hrDashboard = await service.getDashboard({ ...admin, role: 'HR' });
    expect(hrDashboard).toMatchObject({ scope: 'ORGANIZATION', totals: { total: 2, pendingApprovals: 0 } });
    const adminDashboard = await service.getDashboard(admin);
    expect(adminDashboard.scope).toBe('ORGANIZATION');
    await expect(service.getDashboard({ ...user, role: 'UNKNOWN' })).rejects.toMatchObject({ status: 403 });
  });

  it('creates safe Manager delegations, notifies the delegate, and rejects overlaps and cycles', async () => {
    const managerTwo = { _id: '444444444444444444444444', name: 'Manager Two', role: 'MANAGER', active: true };
    const populatedDelegation = { _id: 'd1', delegatorId: manager, delegateId: managerTwo, startAt: new Date(Date.now() + 60000), endAt: new Date(Date.now() + 120000), revokedAt: null, createdAt: new Date() };
    User.findById.mockResolvedValue(managerTwo); Delegation.exists.mockResolvedValue(false); Delegation.find.mockReturnValue(query([])); Request.find.mockReturnValue(query([]));
    Delegation.create.mockResolvedValue({ _id: 'd1', populate: jest.fn().mockResolvedValue(populatedDelegation) }); Notification.create.mockResolvedValue({}); AuditEvent.create.mockResolvedValue({});
    const result = await service.createDelegation(manager, { delegateId: managerTwo._id, startAt: new Date(Date.now() + 60000), endAt: new Date(Date.now() + 120000) });
    expect(result).toMatchObject({ id: 'd1', delegatorName: manager.name, delegateName: managerTwo.name });
    await expect(service.createDelegation(user, { delegateId: managerTwo._id })).rejects.toMatchObject({ status: 403 });
    await expect(service.createDelegation(manager, { delegateId: manager._id })).rejects.toMatchObject({ status: 400 });
    Delegation.exists.mockResolvedValueOnce(true);
    await expect(service.createDelegation(manager, { delegateId: managerTwo._id, startAt: new Date(Date.now() + 60000), endAt: new Date(Date.now() + 120000) })).rejects.toMatchObject({ status: 409 });
    Delegation.exists.mockResolvedValue(false); Delegation.find.mockReturnValue(query([{ delegatorId: managerTwo._id, delegateId: '555555555555555555555555' }, { delegatorId: '555555555555555555555555', delegateId: manager._id }]));
    await expect(service.createDelegation(manager, { delegateId: managerTwo._id, startAt: new Date(Date.now() + 60000), endAt: new Date(Date.now() + 120000) })).rejects.toMatchObject({ status: 409 });
  });

  it('lists own and received delegations and revokes only a delegation the Manager created', async () => {
    const item = { _id: 'd2', delegatorId: manager, delegateId: { _id: '444444444444444444444444', name: 'Manager Two' }, startAt: new Date(), endAt: new Date(Date.now() + 10000), revokedAt: null, createdAt: new Date() };
    Delegation.find.mockReturnValue(query([item])); Delegation.countDocuments.mockResolvedValue(1);
    expect((await service.listDelegations(manager, { status: 'ACTIVE' })).items[0].delegateName).toBe('Manager Two');
    expect(Delegation.find.mock.calls[0][0]).toMatchObject({ revokedAt: null });
    User.find.mockReturnValue(query([{ _id: '444444444444444444444444' }]));
    Delegation.find.mockReturnValue(query([item])); Delegation.countDocuments.mockResolvedValue(1);
    await service.listDelegations(manager, { status: 'ENDED', search: 'Manager Two' });
    expect(Delegation.find.mock.calls.at(-1)[0]).toMatchObject({ revokedAt: null, endAt: expect.objectContaining({ $lt: expect.any(Date) }), $or: expect.any(Array) });
    await service.listDelegations(manager, { status: 'REVOKED' });
    expect(Delegation.find.mock.calls.at(-1)[0]).toMatchObject({ revokedAt: { $ne: null } });
    await expect(service.listDelegations(user, {})).rejects.toMatchObject({ status: 403 });
    Delegation.findOneAndUpdate.mockReturnValue({ populate: jest.fn().mockResolvedValue(item) }); Notification.create.mockResolvedValue({}); AuditEvent.create.mockResolvedValue({});
    expect((await service.revokeDelegation(manager, 'd2')).revokedAt).toBeNull();
    Delegation.findOneAndUpdate.mockReturnValue({ populate: jest.fn().mockResolvedValue(null) });
    await expect(service.revokeDelegation(manager, 'missing')).rejects.toMatchObject({ status: 409 });
    await expect(service.revokeDelegation(user, 'd2')).rejects.toMatchObject({ status: 403 });
  });
});
