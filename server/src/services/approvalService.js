import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Workflow } from '../models/Workflow.js';
import { Request } from '../models/Request.js';
import { ManagerChangeRequest } from '../models/ManagerChangeRequest.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';
import { mapUser } from './authService.js';

const id = (value) => String(value?._id ?? value);
const compare = (actual, operator, expected) => ({ GT: actual > expected, GTE: actual >= expected, LT: actual < expected, LTE: actual <= expected })[operator];
const publicRequest = (item) => ({ id: id(item._id), ownerId: id(item.ownerId), ownerName: item.ownerId?.name, type: item.type, status: item.status, title: item.title, reason: item.reason, startDate: item.startDate, endDate: item.endDate, days: item.days, amount: item.amount, currency: item.currency, workflowVersion: item.workflowVersion, createdAt: item.createdAt });
const publicWorkflow = (workflow) => ({ id: id(workflow._id), type: workflow.type, version: workflow.version, steps: workflow.steps, updatedAt: workflow.updatedAt });
const pagination = (query) => {
  const page = Math.max(1, Number(query.page) || 1);
  const size = Math.min(100, Math.max(1, Number(query.size) || 10));
  const requestedSort = String(query.sort || '-createdAt');
  const field = requestedSort.startsWith('-') ? requestedSort.slice(1) : requestedSort;
  const sort = ['createdAt', 'name', 'email', 'role', 'type', 'status'].includes(field) ? requestedSort : '-createdAt';
  return { page, size, sort };
};
const pageResult = (items, total, { page, size, ...metadata }) => ({ items, page, size, total, pages: Math.ceil(total / size), ...metadata });
const evaluate = (steps, data) => steps.filter((step) => step.condition?.field === 'ALWAYS' || compare(Number(data[step.condition.field.toLowerCase()] || 0), step.condition.operator, Number(step.condition.value))).map((step) => ({ approver: step.approver, timeout: step.timeout, timeoutUnit: step.timeoutUnit, condition: step.condition }));
const weekdaysInclusive = (start, end) => { let days = 0; const cursor = new Date(start); while (cursor <= end) { const weekday = cursor.getUTCDay(); if (weekday !== 0 && weekday !== 6) days += 1; cursor.setUTCDate(cursor.getUTCDate() + 1); } return days; };

export async function listWorkflows() { return (await Workflow.find().sort({ type: 1 })).map(publicWorkflow); }
export async function getWorkflow(workflowId) {
  const workflow = await Workflow.findById(workflowId);
  if (!workflow) throw new AppError(404, 'Workflow was not found.');
  return publicWorkflow(workflow);
}
export async function saveWorkflow(body, workflowId) {
  const type = String(body.type || '').toUpperCase();
  if (!['LEAVE', 'WFH', 'EXPENSE'].includes(type) || !Array.isArray(body.steps) || body.steps.length < 1) throw new AppError(400, 'Choose a request type and add at least one approval step.', { steps: 'At least one step is required.' });
  for (const [index, step] of body.steps.entries()) {
    const conditionField = step.condition?.field ?? 'ALWAYS';
    if (!['MANAGER', 'HR', 'ADMIN'].includes(step.approver) || !Number.isFinite(Number(step.timeout)) || Number(step.timeout) < 1 || !['MINUTES', 'HOURS', 'DAYS'].includes(step.timeoutUnit) || !['ALWAYS', 'DAYS', 'AMOUNT'].includes(conditionField) || (conditionField !== 'ALWAYS' && conditionField !== (type === 'EXPENSE' ? 'AMOUNT' : 'DAYS')) || !['GT', 'GTE', 'LT', 'LTE'].includes(step.condition?.operator ?? 'GT') || !Number.isFinite(Number(step.condition?.value ?? 0))) throw new AppError(400, `Approval step ${index + 1} is invalid for ${type}.`, { steps: `Check step ${index + 1}.` });
  }
  let workflow;
  if (workflowId) {
    workflow = await Workflow.findById(workflowId);
    if (!workflow) throw new AppError(404, 'Workflow was not found.');
    if (workflow.type !== type) throw new AppError(400, 'A workflow type cannot be changed.');
    workflow.steps = body.steps; workflow.version += 1; await workflow.save();
  } else {
    workflow = await Workflow.findOne({ type });
    if (workflow) { workflow.steps = body.steps; workflow.version += 1; await workflow.save(); }
    else workflow = await Workflow.create({ type, steps: body.steps, version: 1 });
  }
  return publicWorkflow(workflow);
}

export async function listUsers(user, query) {
  const { page, size, sort } = pagination(query);
  const filter = {};
  if (query.role && ['EMPLOYEE', 'MANAGER', 'HR', 'ADMIN'].includes(query.role)) filter.role = query.role;
  if (['EMPLOYEE', 'MANAGER'].includes(user.role)) filter.role = 'MANAGER';
  if (query.search) filter.$or = [{ name: new RegExp(escapeRegex(query.search), 'i') }, { email: new RegExp(escapeRegex(query.search), 'i') }];
  const [items, total] = await Promise.all([User.find(filter).populate('managerId', 'name').sort(sort).skip((page - 1) * size).limit(size), User.countDocuments(filter)]);
  return pageResult(items.map(mapUser), total, { page, size });
}
function escapeRegex(value) { return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
export async function updateUser(userId, body) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, 'User was not found.');
  if (!['EMPLOYEE', 'MANAGER', 'HR', 'ADMIN'].includes(body.role)) throw new AppError(400, 'Choose a valid role.', { role: 'Choose a valid role.' });
  const balance = Number(body.leaveBalance);
  if (!Number.isFinite(balance) || balance < 0 || balance > 365) throw new AppError(400, 'Leave balance must be between 0 and 365 days.', { leaveBalance: 'Enter a balance from 0 to 365.' });
  const managerId = body.managerId || null;
  if (managerId) {
    if (!mongoose.isValidObjectId(managerId) || String(managerId) === String(user._id)) throw new AppError(400, 'Choose a different reporting manager.', { managerId: 'A user cannot report to themselves.' });
    let manager = await User.findById(managerId);
    if (!manager) throw new AppError(400, 'The selected manager was not found.', { managerId: 'Choose an existing user.' });
    if (manager.role !== 'MANAGER') throw new AppError(400, 'The reporting manager must have the Manager role.', { managerId: 'Choose a Manager.' });
    const seen = new Set([String(user._id)]);
    while (manager) {
      const key = String(manager._id);
      if (seen.has(key)) throw new AppError(400, 'This reporting line would create a loop.', { managerId: 'Choose a manager outside this reporting line.' });
      seen.add(key); manager = manager.managerId ? await User.findById(manager.managerId) : null;
    }
  }
  user.role = body.role; user.managerId = managerId; user.leaveBalance = balance; await user.save();
  return mapUser(await user.populate('managerId', 'name'));
}
export async function getLeaveBalance(user) { return { balance: user.leaveBalance }; }

export async function createRequest(user, body) {
  const type = String(body.type || '').toUpperCase();
  if (!['LEAVE', 'WFH', 'EXPENSE'].includes(type)) throw new AppError(400, 'Choose Leave, Work From Home or Expense Claim.', { type: 'Choose a request type.' });
  const workflow = await Workflow.findOne({ type });
  if (!workflow) throw new AppError(409, `An Admin must configure the ${type} workflow before requests can be submitted.`);
  if (!user.managerId) throw new AppError(409, 'You need a reporting manager before you can raise a request. Ask your Admin to assign one or submit a manager-change request.');
  const data = { days: Number(body.days), amount: Number(body.amount) };
  if (type === 'LEAVE' || type === 'WFH') {
    const start = new Date(body.startDate); const end = new Date(body.endDate);
    if (!body.startDate || !body.endDate || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start > end) throw new AppError(400, 'Enter a valid start and end date.', { startDate: 'Choose a valid date range.' });
    if (end.getTime() - start.getTime() > 366 * 24 * 60 * 60 * 1000) throw new AppError(400, 'A request can cover at most one year.', { endDate: 'Choose dates within one year.' });
    data.days = weekdaysInclusive(start, end);
    if (!Number.isInteger(data.days) || data.days < 1 || data.days > 365) throw new AppError(400, 'Request duration must be from 1 to 365 days.', { days: 'Enter a number from 1 to 365.' });
    if (type === 'LEAVE' && data.days > user.leaveBalance) throw new AppError(409, 'This request is longer than your available leave balance.', { days: 'Reduce the number of days or ask Admin to update your balance.' });
    const overlap = await Request.findOne({ ownerId: user._id, type: { $in: ['LEAVE', 'WFH'] }, status: 'PENDING', startDate: { $lte: end }, endDate: { $gte: start } });
    if (overlap) throw new AppError(409, 'These dates overlap another pending Leave or Work From Home request.');
    body.startDate = start; body.endDate = end;
  } else {
    data.amount = Number(body.amount);
    if (!Number.isFinite(data.amount) || data.amount <= 0) throw new AppError(400, 'Enter an expense amount greater than zero.', { amount: 'Enter an amount greater than zero.' });
  }
  const steps = evaluate(workflow.steps, data);
  if (!steps.length) throw new AppError(409, 'The configured workflow does not match this request. Contact your Admin.');
  const snapshot = steps.map((step) => ({ ...step, approverId: step.approver === 'MANAGER' ? user.managerId?._id ?? user.managerId : null }));
  const request = await Request.create({ ownerId: user._id, type, title: String(body.title || typeLabel(type)).trim(), reason: String(body.reason || '').trim(), startDate: body.startDate, endDate: body.endDate, days: type === 'EXPENSE' ? undefined : data.days, amount: type === 'EXPENSE' ? data.amount : undefined, currency: body.currency || 'INR', workflowVersion: workflow.version, workflowSnapshot: snapshot });
  return publicRequest(request);
}
const typeLabel = (type) => ({ LEAVE: 'Leave request', WFH: 'Work from home request', EXPENSE: 'Expense claim' })[type];
export async function listRequests(user, query) {
  const { page, size, sort } = pagination(query); const filter = { ownerId: user._id };
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  const [items, total] = await Promise.all([Request.find(filter).sort(sort).skip((page - 1) * size).limit(size), Request.countDocuments(filter)]);
  return pageResult(items.map(publicRequest), total, { page, size });
}
export async function getRequest(user, requestId) {
  const item = await Request.findById(requestId).populate('ownerId', 'name');
  if (!item) throw new AppError(404, 'Request was not found.');
  const isOwner = String(item.ownerId._id) === String(user._id);
  const isApprover = item.workflowSnapshot.some((step) => (step.approverId && String(step.approverId) === String(user._id)) || (step.approver !== 'MANAGER' && step.approver === user.role));
  if (!isOwner && !isApprover && !['HR', 'ADMIN'].includes(user.role)) throw new AppError(403, 'You do not have access to this request.');
  return publicRequest(item);
}
export async function withdrawRequest(user, requestId) {
  const item = await Request.findOneAndUpdate({ _id: requestId, ownerId: user._id, status: 'PENDING' }, { $set: { status: 'WITHDRAWN' } }, { new: true });
  if (!item) throw new AppError(409, 'Only your pending requests can be withdrawn.');
  return publicRequest(item);
}

export async function createManagerChange(user, body) {
  if (user.role !== 'EMPLOYEE') throw new AppError(403, 'Only Employees can request a reporting manager change.');
  const manager = await User.findById(body.managerId);
  if (!manager || manager.role !== 'MANAGER') throw new AppError(400, 'Choose an existing user with the Manager role.', { managerId: 'Choose a Manager.' });
  if (String(manager._id) === String(user._id)) throw new AppError(400, 'You cannot request yourself as your manager.', { managerId: 'Choose another user.' });
  if (await ManagerChangeRequest.exists({ employeeId: user._id, status: 'PENDING' })) throw new AppError(409, 'You already have a pending manager-change request.');
  const request = await ManagerChangeRequest.create({ employeeId: user._id, requestedManagerId: manager._id, reason: String(body.reason || '').trim() });
  await Promise.all([
    AuditEvent.create({ entityType: 'MANAGER_CHANGE', entityId: request._id, actorId: user._id, event: 'MANAGER_CHANGE_REQUESTED', comment: request.reason }),
    Notification.create({ recipientId: manager._id, entityType: 'MANAGER_CHANGE', entityId: request._id, message: `${user.name} requested you as their reporting manager.` }),
    User.find({ role: 'ADMIN', active: true }).then((admins) => admins.length ? Notification.insertMany(admins.map((admin) => ({ recipientId: admin._id, entityType: 'MANAGER_CHANGE', entityId: request._id, message: `${user.name} requested a reporting manager change.` })), { ordered: false }) : []),
  ]);
  return mapManagerChange(await request.populate('employeeId requestedManagerId', 'name email role'));
}
const mapManagerChange = (item) => ({ id: id(item._id), employeeId: id(item.employeeId), employeeName: item.employeeId?.name, managerId: id(item.requestedManagerId), managerName: item.requestedManagerId?.name, reason: item.reason, status: item.status, comment: item.comment, createdAt: item.createdAt, decidedAt: item.decidedAt });
export async function listManagerChanges(user, query = {}) {
  if (!['EMPLOYEE', 'ADMIN'].includes(user.role)) throw new AppError(403, 'Only Employees and Admins can view manager-change requests.');
  const filter = user.role === 'ADMIN' ? {} : { employeeId: user._id };
  if (query.status) filter.status = query.status;
  const { page, size, sort } = pagination(query);
  const [items, total] = await Promise.all([
    ManagerChangeRequest.find(filter).populate('employeeId requestedManagerId', 'name email role').sort(sort).skip((page - 1) * size).limit(size),
    ManagerChangeRequest.countDocuments(filter),
  ]);
  return pageResult(items.map(mapManagerChange), total, { page, size });
}
export async function decideManagerChange(user, requestId, body) {
  if (!['APPROVE', 'REJECT'].includes(body.decision)) throw new AppError(400, 'Choose approve or reject.', { decision: 'Choose a decision.' });
  if (body.decision === 'REJECT' && !String(body.comment || '').trim()) throw new AppError(400, 'A comment is required when rejecting a manager request.', { comment: 'Add a reason for rejecting this request.' });
  const request = await ManagerChangeRequest.findById(requestId);
  if (!request) throw new AppError(404, 'Manager-change request was not found.');
  if (request.status !== 'PENDING') throw new AppError(409, 'This manager-change request has already been decided.');
  if (body.decision === 'APPROVE') {
    const employee = await User.findById(request.employeeId);
    const manager = await User.findById(request.requestedManagerId);
    if (!employee || !manager || manager.role !== 'MANAGER') throw new AppError(409, 'The employee or requested Manager is no longer available.');
    employee.managerId = manager._id; await employee.save(); request.status = 'APPROVED';
  } else request.status = 'REJECTED';
  request.comment = String(body.comment || '').trim(); request.decidedBy = user._id; request.decidedAt = new Date(); await request.save();
  await Promise.all([
    AuditEvent.create({ entityType: 'MANAGER_CHANGE', entityId: request._id, actorId: user._id, event: `MANAGER_CHANGE_${request.status}`, comment: request.comment }),
    Notification.insertMany([
      { recipientId: request.employeeId, entityType: 'MANAGER_CHANGE', entityId: request._id, message: `Your manager-change request was ${request.status.toLowerCase()}.` },
      { recipientId: request.requestedManagerId, entityType: 'MANAGER_CHANGE', entityId: request._id, message: `The manager-change request from ${request.employeeId} was ${request.status.toLowerCase()}.` },
    ]),
  ]);
  return mapManagerChange(await request.populate('employeeId requestedManagerId', 'name email role'));
}

export async function listNotifications(user, query = {}) {
  const { page, size, sort } = pagination(query);
  const filter = { recipientId: user._id };
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort(sort).skip((page - 1) * size).limit(size),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, readAt: null }),
  ]);
  return pageResult(items.map((item) => ({ id: id(item._id), entityType: item.entityType, entityId: id(item.entityId), message: item.message, createdAt: item.createdAt, readAt: item.readAt })), total, { page, size, unread });
}

export async function markNotificationRead(user, notificationId) {
  const notification = await Notification.findOneAndUpdate({ _id: notificationId, recipientId: user._id }, { $set: { readAt: new Date() } }, { new: true });
  if (!notification) throw new AppError(404, 'Notification was not found.');
  return { id: id(notification._id), readAt: notification.readAt };
}
