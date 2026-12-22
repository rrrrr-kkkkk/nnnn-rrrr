/** @jest-environment node */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as service from '../../services/approvalService.js';
import * as controller from '../approvalController.js';

jest.mock('../../services/approvalService.js', () => Object.fromEntries(['listWorkflows', 'getWorkflow', 'saveWorkflow', 'listUsers', 'updateUser', 'getLeaveBalance', 'createRequest', 'listRequests', 'getRequest', 'withdrawRequest', 'createManagerChange', 'listManagerChanges', 'decideManagerChange', 'listNotifications', 'markNotificationRead'].map((key) => [key, jest.fn()])));

const response = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(), end: jest.fn().mockReturnThis() });
const req = { user: { id: 'u1' }, query: { page: '1' }, params: { id: 'r1' }, body: { value: 1 } };
beforeEach(() => jest.clearAllMocks());

describe('Milestone 2 controllers', () => {
  it('maps workflow reads and writes to the service', async () => {
    service.listWorkflows.mockResolvedValue([]); service.getWorkflow.mockResolvedValue({ id: 'w1' }); service.saveWorkflow.mockResolvedValue({ id: 'w1' });
    const res = response();
    await controller.workflows(req, res); expect(res.json).toHaveBeenCalledWith([]);
    await controller.workflow(req, res); expect(service.getWorkflow).toHaveBeenCalledWith('r1');
    await controller.createWorkflow(req, res); expect(res.status).toHaveBeenCalledWith(201);
    await controller.updateWorkflow(req, res); expect(service.saveWorkflow).toHaveBeenCalledWith(req.body, 'r1');
  });

  it('maps user, request and leave balance reads and writes', async () => {
    service.listUsers.mockResolvedValue({ items: [] }); service.updateUser.mockResolvedValue({ id: 'u1' }); service.getLeaveBalance.mockResolvedValue({ balance: 4 });
    service.createRequest.mockResolvedValue({ id: 'r1' }); service.listRequests.mockResolvedValue({ items: [] }); service.getRequest.mockResolvedValue({ id: 'r1' }); service.withdrawRequest.mockResolvedValue({ id: 'r1' });
    const res = response();
    await controller.users(req, res); await controller.updateUser(req, res); await controller.leaveBalance(req, res);
    await controller.createRequest(req, res); await controller.requests(req, res); await controller.request(req, res); await controller.withdrawRequest(req, res);
    expect(service.createRequest).toHaveBeenCalledWith(req.user, req.body);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('maps manager-change creation, listing and decision calls', async () => {
    service.createManagerChange.mockResolvedValue({ id: 'm1' }); service.listManagerChanges.mockResolvedValue({ items: [] }); service.decideManagerChange.mockResolvedValue({ id: 'm1' });
    const res = response();
    await controller.createManagerChange(req, res); await controller.managerChanges(req, res); await controller.decideManagerChange(req, res);
    expect(service.listManagerChanges).toHaveBeenCalledWith(req.user, req.query);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('maps notification inbox and mark-read calls', async () => {
    service.listNotifications.mockResolvedValue({ items: [], unread: 0 }); service.markNotificationRead.mockResolvedValue({ id: 'n1' });
    const res = response();
    await controller.notifications(req, res); await controller.markNotificationRead(req, res);
    expect(service.listNotifications).toHaveBeenCalledWith(req.user, req.query);
    expect(service.markNotificationRead).toHaveBeenCalledWith(req.user, 'r1');
  });
});
