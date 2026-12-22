import * as service from '../services/approvalService.js';

export const workflows = async (_req, res) => res.json(await service.listWorkflows());
export const workflow = async (req, res) => res.json(await service.getWorkflow(req.params.id));
export const createWorkflow = async (req, res) => res.status(201).json(await service.saveWorkflow(req.body));
export const updateWorkflow = async (req, res) => res.json(await service.saveWorkflow(req.body, req.params.id));
export const users = async (req, res) => res.json(await service.listUsers(req.user, req.query));
export const updateUser = async (req, res) => res.json(await service.updateUser(req.params.id, req.body));
export const leaveBalance = async (req, res) => res.json(await service.getLeaveBalance(req.user));
export const createRequest = async (req, res) => res.status(201).json(await service.createRequest(req.user, req.body));
export const requests = async (req, res) => res.json(await service.listRequests(req.user, req.query));
export const request = async (req, res) => res.json(await service.getRequest(req.user, req.params.id));
export const withdrawRequest = async (req, res) => res.json(await service.withdrawRequest(req.user, req.params.id));
export const createManagerChange = async (req, res) => res.status(201).json(await service.createManagerChange(req.user, req.body));
export const managerChanges = async (req, res) => res.json(await service.listManagerChanges(req.user, req.query));
export const decideManagerChange = async (req, res) => res.json(await service.decideManagerChange(req.user, req.params.id, req.body));
export const notifications = async (req, res) => res.json(await service.listNotifications(req.user, req.query));
export const markNotificationRead = async (req, res) => res.json(await service.markNotificationRead(req.user, req.params.id));
