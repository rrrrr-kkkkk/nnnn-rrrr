import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Workflow } from '../models/Workflow.js';
import { Request } from '../models/Request.js';
import { ManagerChangeRequest } from '../models/ManagerChangeRequest.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { Notification } from '../models/Notification.js';
import { Delegation } from '../models/Delegation.js';
import { AppError } from '../utils/AppError.js';
import { mapUser } from './authService.js';

const id = (value) => String(value?._id ?? value);
const compare = (actual, operator, expected) => ({ GT: actual > expected, GTE: actual >= expected, LT: actual < expected, LTE: actual <= expected })[operator];
const publicRequest = (item) => ({ id: id(item._id), ownerId: id(item.ownerId), ownerName: item.ownerId?.name, type: item.type, status: item.status, title: item.title, reason: item.reason, startDate: item.startDate, endDate: item.endDate, days: item.days, amount: item.amount, currency: item.currency, workflowVersion: item.workflowVersion, currentStep: item.currentStep ?? 0, workflowSnapshot: item.workflowSnapshot ?? [], createdAt: item.createdAt, resubmissions: item.resubmissions ?? 0 });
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
const dueDate = (step, start = new Date()) => new Date(start.getTime() + Number(step.timeout) * ({ MINUTES: 60_000, HOURS: 3_600_000, DAYS: 86_400_000 }[step.timeoutUnit] ?? 86_400_000));
const currentStepOf = (request) => request.workflowSnapshot?.[request.currentStep ?? 0];
const isActive = (person) => person?.active !== false;

async function activeRecipients(step, at = new Date()) {
  if (!step) return [];
  if (step.approver === 'MANAGER') {
    const manager = step.approverId ? await User.findById(step.approverId) : null;
    const recipients = manager && isActive(manager) ? [String(step.approverId)] : [];
    if (step.approverId) {
      const delegates = await Delegation.find({ delegatorId: step.approverId, startAt: { $lte: at }, endAt: { $gte: at }, revokedAt: null }).select('delegateId');
      recipients.push(...delegates.map((item) => String(item.delegateId)));
    }
    return [...new Set(recipients)];
  }
  const people = await User.find({ role: step.approver, active: true }).select('_id');
  return people.map((person) => String(person._id));
}

async function notifyApprover(request, step, label) {
  const recipients = await activeRecipients(step);
  if (recipients.length) await Notification.insertMany(recipients.map((recipientId) => ({ recipientId, entityType: 'REQUEST', entityId: request._id, message: label })), { ordered: false });
  return recipients;
}

async function notifyOwner(ownerId, requestId, message) {
  await Notification.create({ recipientId: ownerId, entityType: 'REQUEST', entityId: requestId, message });
}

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
  if (body.steps[0]?.approver !== 'MANAGER' || new Set(body.steps.map((step) => step.approver)).size !== body.steps.length) throw new AppError(400, 'The first step must be the requester’s Manager, and each approver role can appear only once.', { steps: 'Start with Manager and use each approver role once.' });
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
  const requesterManagerId = user.managerId?._id ?? user.managerId;
  if (String(requesterManagerId) === String(user._id)) throw new AppError(409, 'You cannot approve your own request. Ask Admin to assign a different reporting Manager.');
  const requesterManager = await User.findById(requesterManagerId);
  if (!requesterManager || !isActive(requesterManager) || requesterManager.role !== 'MANAGER') throw new AppError(409, 'Your reporting Manager is unavailable. Ask Admin to update your reporting line.');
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
  if (steps[0].approver !== 'MANAGER') throw new AppError(409, 'The first approval step must be the requester’s Manager. Ask Admin to fix the workflow.');
  const now = new Date();
  const snapshot = steps.map((step, index) => ({ ...step, approverId: step.approver === 'MANAGER' ? requesterManagerId : null, status: index === 0 ? 'PENDING' : 'WAITING', startedAt: index === 0 ? now : null, dueAt: index === 0 ? dueDate(step, now) : null, actedAt: null, actorId: null, onBehalfOfId: null, comment: '' }));
  const request = await Request.create({ ownerId: user._id, type, title: String(body.title || typeLabel(type)).trim(), reason: String(body.reason || '').trim(), startDate: body.startDate, endDate: body.endDate, days: type === 'EXPENSE' ? undefined : data.days, amount: type === 'EXPENSE' ? data.amount : undefined, currency: body.currency || 'INR', workflowVersion: workflow.version, workflowSnapshot: snapshot, currentStep: 0, revision: 0 });
  await AuditEvent.create({ entityType: 'REQUEST', entityId: request._id, actorId: user._id, actorType: 'USER', event: 'REQUEST_SUBMITTED', comment: request.reason, stepIndex: 0 });
  await notifyApprover(request, snapshot[0], `${user.name} submitted ${request.title} for your approval.`);
  return publicRequest(request);
}
const typeLabel = (type) => ({ LEAVE: 'Leave request', WFH: 'Work from home request', EXPENSE: 'Expense claim' })[type];
export async function listRequests(user, query) {
  const { page, size, sort } = pagination(query); const filter = { ownerId: user._id };
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  if (query.search) { const search = String(query.search).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); filter.$or = [{ title: new RegExp(search, 'i') }, { reason: new RegExp(search, 'i') }]; }
  const [items, total] = await Promise.all([Request.find(filter).sort(sort).skip((page - 1) * size).limit(size), Request.countDocuments(filter)]);
  return pageResult(items.map(publicRequest), total, { page, size });
}
export async function getRequest(user, requestId) {
  const item = await Request.findById(requestId).populate('ownerId', 'name');
  if (!item) throw new AppError(404, 'Request was not found.');
  const isOwner = String(item.ownerId._id) === String(user._id);
  const isApprover = item.workflowSnapshot.some((step) => (step.approverId && String(step.approverId) === String(user._id)) || (step.approver !== 'MANAGER' && step.approver === user.role));
  const isDelegate = await Delegation.exists({ delegateId: user._id, delegatorId: { $in: item.workflowSnapshot.map((step) => step.approverId).filter(Boolean) }, startAt: { $lte: new Date() }, endAt: { $gte: new Date() }, revokedAt: null });
  if (!isOwner && !isApprover && !isDelegate && !['HR', 'ADMIN'].includes(user.role)) throw new AppError(403, 'You do not have access to this request.');
  const [events, currentRecipients] = await Promise.all([
    AuditEvent.find({ entityType: 'REQUEST', entityId: item._id }).populate('actorId', 'name').sort({ createdAt: 1 }),
    item.status === 'PENDING' ? activeRecipients(currentStepOf(item)) : [],
  ]);
  return { ...publicRequest(item), canAct: item.status === 'PENDING' && currentRecipients.includes(String(user._id)) && String(item.ownerId._id) !== String(user._id), canResubmit: item.status === 'SENT_BACK' && String(item.ownerId._id) === String(user._id), history: events.map((event) => ({ id: id(event._id), event: event.event, actorName: event.actorId?.name ?? 'System', actorType: event.actorType ?? 'USER', onBehalfOfId: event.onBehalfOfId ? id(event.onBehalfOfId) : null, stepIndex: event.stepIndex, comment: event.comment, createdAt: event.createdAt })) };
}
export async function withdrawRequest(user, requestId) {
  const item = await Request.findOneAndUpdate({ _id: requestId, ownerId: user._id, status: 'PENDING' }, { $set: { status: 'WITHDRAWN' }, $inc: { revision: 1 } }, { new: true });
  if (!item) throw new AppError(409, 'Only your pending requests can be withdrawn.');
  await AuditEvent.create({ entityType: 'REQUEST', entityId: item._id, actorId: user._id, actorType: 'USER', event: 'REQUEST_WITHDRAWN', comment: '' });
  await notifyApprover(item, currentStepOf(item), `${item.title} was withdrawn by the requester.`);
  await notifyOwner(item.ownerId, item._id, 'Your request was withdrawn.');
  return publicRequest(item);
}

function decisionComment(body, action) {
  const comment = String(body.comment || '').trim();
  if (['REJECT', 'SEND_BACK'].includes(action) && !comment) throw new AppError(400, `A comment is required when you ${action === 'REJECT' ? 'reject' : 'send back'} a request.`, { comment: 'Add a reason for this decision.' });
  if (comment.length > 1000) throw new AppError(400, 'Comments can be at most 1,000 characters.', { comment: 'Shorten this comment.' });
  return comment;
}

async function hasLeaveDebit(ownerId, requestId) {
  return Boolean(await User.exists({ _id: ownerId, leaveDebitedRequests: requestId }));
}

async function debitLeaveOnce(ownerId, requestId, days) {
  const result = await User.updateOne({ _id: ownerId, leaveBalance: { $gte: days }, leaveDebitedRequests: { $ne: requestId } }, { $inc: { leaveBalance: -days }, $addToSet: { leaveDebitedRequests: requestId } });
  if (result.modifiedCount === 1) return true;
  if (await hasLeaveDebit(ownerId, requestId)) return false;
  return null;
}

async function restoreRequestToPending(request, index, now, comment) {
  const retryAt = dueDate(request.workflowSnapshot[index], now);
  await Request.findOneAndUpdate(
    { _id: request._id, status: 'APPROVED', revision: request.revision + 1 },
    { $set: { status: 'PENDING', currentStep: index, [`workflowSnapshot.${index}.status`]: 'PENDING', [`workflowSnapshot.${index}.startedAt`]: now, [`workflowSnapshot.${index}.dueAt`]: retryAt, [`workflowSnapshot.${index}.actedAt`]: null, [`workflowSnapshot.${index}.actorId`]: null, [`workflowSnapshot.${index}.comment`]: '' }, $inc: { revision: 1 } },
  );
  await AuditEvent.create({ entityType: 'REQUEST', entityId: request._id, actorId: null, actorType: 'SYSTEM', event: 'LEAVE_BALANCE_CHECK_FAILED', comment, stepIndex: index });
  await notifyOwner(request.ownerId, request._id, 'Approval is waiting because your available leave balance changed. The current step has been reopened.');
}

async function transitionApproval(request, actor, action, comment, now = new Date(), automatic = false) {
  const index = request.currentStep ?? 0;
  const step = request.workflowSnapshot?.[index];
  if (!step || step.status !== 'PENDING') throw new AppError(409, 'This request has no pending approval step. Refresh the page and try again.');
  const nextIndex = index + 1;
  const nextStep = action === 'APPROVE' ? request.workflowSnapshot[nextIndex] : null;
  const finalApproval = action === 'APPROVE' && !nextStep;
  const finalStatus = action === 'APPROVE' ? (nextStep ? 'PENDING' : 'APPROVED') : action === 'REJECT' ? 'REJECTED' : 'SENT_BACK';
  const actorId = automatic ? null : actor._id;
  const onBehalfOfId = !automatic && step.approver === 'MANAGER' && String(step.approverId) !== String(actor._id) ? step.approverId : null;
  const set = {
    status: finalStatus,
    [`workflowSnapshot.${index}.status`]: action === 'APPROVE' ? 'APPROVED' : action === 'REJECT' ? 'REJECTED' : 'SENT_BACK',
    [`workflowSnapshot.${index}.actedAt`]: now,
    [`workflowSnapshot.${index}.actorId`]: actorId,
    [`workflowSnapshot.${index}.onBehalfOfId`]: onBehalfOfId,
    [`workflowSnapshot.${index}.comment`]: comment,
  };
  if (nextStep) {
    set.currentStep = nextIndex;
    set[`workflowSnapshot.${nextIndex}.status`] = 'PENDING';
    set[`workflowSnapshot.${nextIndex}.startedAt`] = now;
    set[`workflowSnapshot.${nextIndex}.dueAt`] = dueDate(nextStep, now);
    set[`workflowSnapshot.${nextIndex}.actedAt`] = null;
    set[`workflowSnapshot.${nextIndex}.actorId`] = null;
    set[`workflowSnapshot.${nextIndex}.onBehalfOfId`] = null;
    set[`workflowSnapshot.${nextIndex}.comment`] = '';
  }
  const updated = await Request.findOneAndUpdate(
    { _id: request._id, status: 'PENDING', currentStep: index, revision: request.revision ?? 0, [`workflowSnapshot.${index}.status`]: 'PENDING' },
    { $set: set, $inc: { revision: 1 } },
    { new: true },
  );
  if (!updated) throw new AppError(409, 'Another approval action was saved first. Refresh this request to see the latest status.');
  if (finalApproval && request.type === 'LEAVE') {
    const result = await debitLeaveOnce(request.ownerId, request._id, request.days);
    if (result === null) {
      await restoreRequestToPending({ ...request.toObject(), revision: updated.revision }, index, now, 'Leave balance is no longer sufficient.');
      if (!automatic) throw new AppError(409, 'Your available leave balance changed before approval could finish. The request has been reopened for review.');
      return null;
    }
  }
  const event = automatic ? 'REQUEST_STEP_AUTO_APPROVED' : action === 'APPROVE' ? 'REQUEST_STEP_APPROVED' : action === 'REJECT' ? 'REQUEST_REJECTED' : 'REQUEST_SENT_BACK';
  await AuditEvent.create({ entityType: 'REQUEST', entityId: request._id, actorId, actorType: automatic ? 'SYSTEM' : 'USER', onBehalfOfId, event, comment, stepIndex: index });
  if (nextStep) {
    await notifyApprover(updated, nextStep, `${updated.title} is waiting for your approval.`);
    await notifyOwner(request.ownerId, request._id, `Your request moved to ${nextStep.approver} approval.`);
  } else if (finalStatus === 'APPROVED') {
    await notifyOwner(request.ownerId, request._id, 'Your request was approved.');
  } else if (finalStatus === 'REJECTED') {
    await notifyOwner(request.ownerId, request._id, `Your request was rejected: ${comment}`);
  } else {
    await notifyOwner(request.ownerId, request._id, `Your request was sent back for changes: ${comment}`);
  }
  if (onBehalfOfId) await notifyOwner(onBehalfOfId, request._id, `${actor.name} handled ${updated.title} on your behalf.`);
  return publicRequest(updated);
}

export async function decideRequest(user, requestId, body) {
  const action = String(body.action || '').toUpperCase();
  if (!['APPROVE', 'REJECT', 'SEND_BACK'].includes(action)) throw new AppError(400, 'Choose Approve, Reject or Send back.', { action: 'Choose an approval action.' });
  const comment = decisionComment(body, action);
  const request = await Request.findById(requestId);
  if (!request) throw new AppError(404, 'Request was not found.');
  if (request.status !== 'PENDING') throw new AppError(409, 'Only pending requests can receive an approval decision.');
  if (String(request.ownerId) === String(user._id)) throw new AppError(403, 'You cannot approve your own request.');
  const step = currentStepOf(request);
  if (!step || step.status !== 'PENDING') throw new AppError(409, 'The current approval step has already been handled.');
  if (new Date(step.dueAt).getTime() <= Date.now()) {
    await processOneOverdueRequest(request, new Date());
    throw new AppError(409, 'The approval deadline has passed and the system has processed this step. Refresh the request.');
  }
  const recipients = await activeRecipients(step);
  if (!recipients.includes(String(user._id))) throw new AppError(403, 'You are not assigned to the current approval step.');
  return transitionApproval(request, user, action, comment);
}

export async function resubmitRequest(user, requestId, body) {
  const request = await Request.findById(requestId);
  if (!request) throw new AppError(404, 'Request was not found.');
  if (String(request.ownerId) !== String(user._id)) throw new AppError(403, 'Only the request owner can resubmit it.');
  if (request.status !== 'SENT_BACK') throw new AppError(409, 'Only a sent-back request can be resubmitted.');
  const reason = String(body.reason ?? request.reason).trim();
  const title = String(body.title ?? request.title).trim();
  if (reason.length < 3 || reason.length > 1000) throw new AppError(400, 'The reason must be 3 to 1,000 characters.', { reason: 'Enter a clear reason.' });
  if (title.length < 2 || title.length > 120) throw new AppError(400, 'The title must be 2 to 120 characters.', { title: 'Enter a short title.' });
  const now = new Date();
  const snapshot = request.workflowSnapshot.map((step, index) => ({ ...step, status: index === 0 ? 'PENDING' : 'WAITING', startedAt: index === 0 ? now : null, dueAt: index === 0 ? dueDate(step, now) : null, actedAt: null, actorId: null, onBehalfOfId: null, comment: '' }));
  const updated = await Request.findOneAndUpdate({ _id: request._id, ownerId: user._id, status: 'SENT_BACK', revision: request.revision ?? 0 }, { $set: { status: 'PENDING', title, reason, workflowSnapshot: snapshot, currentStep: 0 }, $inc: { revision: 1, resubmissions: 1 } }, { new: true });
  if (!updated) throw new AppError(409, 'This request changed while you were editing it. Refresh and try again.');
  await AuditEvent.create({ entityType: 'REQUEST', entityId: request._id, actorId: user._id, actorType: 'USER', event: 'REQUEST_RESUBMITTED', comment: reason, stepIndex: 0 });
  await notifyApprover(updated, snapshot[0], `${user.name} resubmitted ${title} for your approval.`);
  return publicRequest(updated);
}

async function processOneOverdueRequest(request, now) {
  const step = currentStepOf(request);
  if (request.status !== 'PENDING' || !step || step.status !== 'PENDING' || !step.dueAt || new Date(step.dueAt) > now) return false;
  const result = await transitionApproval(request, { _id: null, name: 'System' }, 'APPROVE', 'Automatically approved at the configured deadline.', now, true);
  return Boolean(result);
}

export async function processOverdueApprovals(now = new Date()) {
  const pending = await Request.find({ status: 'PENDING' }).sort({ updatedAt: 1 }).limit(500);
  let processed = 0;
  for (const request of pending) {
    try { if (await processOneOverdueRequest(request, now)) processed += 1; }
    catch (error) { console.error(`Could not process timed approval ${request._id}: ${error.message}`); }
  }
  return { processed };
}

export async function migratePendingApprovalState() {
  const pending = await Request.find({ status: 'PENDING', 'workflowSnapshot.0.status': { $exists: false } });
  for (const request of pending) {
    const now = new Date(request.createdAt ?? Date.now());
    request.currentStep = 0;
    request.revision = 0;
    request.workflowSnapshot = request.workflowSnapshot.map((step, index) => ({ ...step, status: index === 0 ? 'PENDING' : 'WAITING', startedAt: index === 0 ? now : null, dueAt: index === 0 ? dueDate(step, now) : null, actedAt: null, actorId: null, onBehalfOfId: null, comment: '' }));
    await request.save();
  }
  return pending.length;
}

export async function reconcileApprovedLeaveDebits() {
  const approvedLeave = await Request.find({ type: 'LEAVE', status: 'APPROVED' });
  let reconciled = 0;
  for (const request of approvedLeave) {
    const result = await debitLeaveOnce(request.ownerId, request._id, request.days);
    if (result === true) reconciled += 1;
  }
  return reconciled;
}

let approvalTimer;
let schedulerRunning = false;
export function startApprovalScheduler() {
  if (approvalTimer) return approvalTimer;
  const run = async () => {
    if (schedulerRunning) return;
    schedulerRunning = true;
    try { await processOverdueApprovals(); } finally { schedulerRunning = false; }
  };
  void run();
  approvalTimer = setInterval(() => { void run(); }, 5_000);
  approvalTimer.unref?.();
  return approvalTimer;
}
export function stopApprovalScheduler() {
  if (approvalTimer) clearInterval(approvalTimer);
  approvalTimer = undefined;
}

export async function createDelegation(user, body) {
  if (user.role !== 'MANAGER') throw new AppError(403, 'Only Managers can delegate approval coverage.');
  const delegateId = body.delegateId;
  if (!mongoose.isValidObjectId(delegateId) || String(delegateId) === String(user._id)) throw new AppError(400, 'Choose another Manager as your delegate.', { delegateId: 'You cannot delegate to yourself.' });
  const delegate = await User.findById(delegateId);
  if (!isActive(delegate) || delegate.role !== 'MANAGER') throw new AppError(400, 'Delegation must be assigned to an active Manager.', { delegateId: 'Choose an active Manager.' });
  const startAt = new Date(body.startAt); const endAt = new Date(body.endAt); const now = new Date();
  if (!Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime()) || startAt < now || endAt <= startAt) throw new AppError(400, 'Choose a valid future delegation period.', { startAt: 'Start must be now or later.', endAt: 'End must be after the start.' });
  const overlap = await Delegation.exists({ delegatorId: user._id, revokedAt: null, startAt: { $lt: endAt }, endAt: { $gt: startAt } });
  if (overlap) throw new AppError(409, 'You already have a delegation in this time range. Revoke or change it first.');
  const reciprocal = await Delegation.exists({ delegatorId: delegate._id, delegateId: user._id, revokedAt: null, startAt: { $lt: endAt }, endAt: { $gt: startAt } });
  if (reciprocal) throw new AppError(409, 'These dates would create a circular Manager delegation.');
  const pending = await Delegation.find({ revokedAt: null, startAt: { $lt: endAt }, endAt: { $gt: startAt } });
  const graph = new Map();
  for (const item of pending) graph.set(String(item.delegatorId), [...(graph.get(String(item.delegatorId)) ?? []), String(item.delegateId)]);
  const hasPath = (from, target, seen = new Set()) => { if (from === target) return true; if (seen.has(from)) return false; seen.add(from); return (graph.get(from) ?? []).some((next) => hasPath(next, target, seen)); };
  if (hasPath(String(delegate._id), String(user._id))) throw new AppError(409, 'These dates would create a circular Manager delegation.');
  const delegation = await Delegation.create({ delegatorId: user._id, delegateId: delegate._id, startAt, endAt });
  const assignedRequests = await Request.find({ status: 'PENDING' });
  const delegatedRequests = assignedRequests.filter((request) => currentStepOf(request)?.approver === 'MANAGER' && String(currentStepOf(request)?.approverId) === String(user._id));
  await Promise.all([
    Notification.create({ recipientId: delegate._id, entityType: 'DELEGATION', entityId: delegation._id, message: `${user.name} delegated approval coverage to you from ${startAt.toLocaleString()} to ${endAt.toLocaleString()}.` }),
    ...delegatedRequests.map((request) => Notification.create({ recipientId: delegate._id, entityType: 'REQUEST', entityId: request._id, message: `${user.name} delegated this pending approval to you.` })),
    AuditEvent.create({ entityType: 'DELEGATION', entityId: delegation._id, actorId: user._id, actorType: 'USER', event: 'APPROVAL_DELEGATED', comment: `Delegated to ${delegate.name}.`, stepIndex: null }),
  ]);
  return mapDelegation(await delegation.populate('delegatorId delegateId', 'name email role'));
}

const mapDelegation = (item) => ({ id: id(item._id), delegatorId: id(item.delegatorId), delegatorName: item.delegatorId?.name, delegateId: id(item.delegateId), delegateName: item.delegateId?.name, startAt: item.startAt, endAt: item.endAt, revokedAt: item.revokedAt, createdAt: item.createdAt });

export async function listDelegations(user, query = {}) {
  if (user.role !== 'MANAGER') throw new AppError(403, 'Only Managers can view approval delegations.');
  const filter = { $or: [{ delegatorId: user._id }, { delegateId: user._id }] };
  if (query.status === 'ACTIVE') { filter.revokedAt = null; filter.endAt = { $gte: new Date() }; }
  if (query.status === 'REVOKED') filter.revokedAt = { $ne: null };
  if (query.status === 'ENDED') { filter.revokedAt = null; filter.endAt = { $lt: new Date() }; }
  if (query.search) { const needle = String(query.search).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const people = await User.find({ name: new RegExp(needle, 'i') }).select('_id'); filter.$or = [{ delegatorId: user._id, delegateId: { $in: people.map((person) => person._id) } }, { delegateId: user._id, delegatorId: { $in: people.map((person) => person._id) } }]; }
  const { page, size, sort } = pagination(query);
  const [items, total] = await Promise.all([Delegation.find(filter).populate('delegatorId delegateId', 'name email role').sort(sort).skip((page - 1) * size).limit(size), Delegation.countDocuments(filter)]);
  return pageResult(items.map(mapDelegation), total, { page, size });
}

export async function revokeDelegation(user, delegationId) {
  if (user.role !== 'MANAGER') throw new AppError(403, 'Only the Manager who created a delegation can revoke it.');
  const item = await Delegation.findOneAndUpdate({ _id: delegationId, delegatorId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } }, { new: true }).populate('delegatorId delegateId', 'name email role');
  if (!item) throw new AppError(409, 'This delegation is already revoked or does not belong to you.');
  await Notification.create({ recipientId: item.delegateId._id, entityType: 'DELEGATION', entityId: item._id, message: `${user.name} revoked your approval coverage.` });
  await AuditEvent.create({ entityType: 'DELEGATION', entityId: item._id, actorId: user._id, actorType: 'USER', event: 'APPROVAL_DELEGATION_REVOKED', comment: `Delegation to ${item.delegateId.name} was revoked.` });
  return mapDelegation(item);
}

export async function listApprovalInbox(user, query = {}) {
  if (!['MANAGER', 'HR', 'ADMIN'].includes(user.role)) throw new AppError(403, 'Only approvers can access the approval inbox.');
  const { page, size, sort } = pagination(query);
  const pending = await Request.find({ status: 'PENDING' }).populate('ownerId', 'name').sort(sort);
  const candidates = [];
  for (const request of pending) {
    const step = currentStepOf(request);
    if (!step || step.status !== 'PENDING') continue;
    const recipients = await activeRecipients(step);
    if (recipients.includes(String(user._id)) && String(request.ownerId?._id ?? request.ownerId) !== String(user._id)) candidates.push(publicRequest(request));
  }
  const needle = String(query.search || '').trim().toLowerCase();
  const filtered = candidates.filter((request) => (!query.type || request.type === query.type) && (!needle || [request.title, request.reason, request.ownerName, request.type].some((value) => String(value || '').toLowerCase().includes(needle))));
  const start = (page - 1) * size;
  return pageResult(filtered.slice(start, start + size), filtered.length, { page, size });
}

const validDateFilter = (value, field) => {
  if (!value) return null;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw new AppError(400, `${field} must be a valid date.`, { [field]: 'Enter a valid date.' });
  return parsed;
};
const inclusiveDateRange = (from, to) => {
  const start = validDateFilter(from, 'from'); const end = validDateFilter(to, 'to');
  if (start && end && start > end) throw new AppError(400, 'The start date must be on or before the end date.', { to: 'Choose a date after the start date.' });
  if (end && /^\d{4}-\d{2}-\d{2}$/.test(String(to))) end.setUTCHours(23, 59, 59, 999);
  return start || end ? { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) } : null;
};
const oversightFilter = (query, employeeField = 'ownerId') => {
  const filter = {};
  if (query.type) {
    if (!['LEAVE', 'WFH', 'EXPENSE'].includes(query.type)) throw new AppError(400, 'Choose a valid request type.', { type: 'Choose Leave, Work From Home or Expense.' });
    filter.type = query.type;
  }
  if (query.status) {
    if (!['PENDING', 'APPROVED', 'REJECTED', 'SENT_BACK', 'WITHDRAWN'].includes(query.status)) throw new AppError(400, 'Choose a valid request status.', { status: 'Choose a listed status.' });
    filter.status = query.status;
  }
  if (query.employeeId) {
    if (!mongoose.isValidObjectId(query.employeeId)) throw new AppError(400, 'Employee filter is invalid.', { employeeId: 'Choose a valid employee.' });
    filter[employeeField] = query.employeeId;
  }
  const dateRange = inclusiveDateRange(query.from, query.to);
  if (dateRange) filter.createdAt = dateRange;
  return filter;
};

export async function listAllRequests(user, query = {}) {
  if (!['HR', 'ADMIN'].includes(user.role)) throw new AppError(403, 'Only HR and Admin can browse organisation requests.');
  const { page, size, sort } = pagination(query);
  const filter = oversightFilter(query);
  if (query.search) {
    const search = String(query.search).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchingOwners = await User.find({ $or: [{ name: new RegExp(search, 'i') }, { email: new RegExp(search, 'i') }] }).select('_id');
    filter.$or = [{ title: new RegExp(search, 'i') }, { reason: new RegExp(search, 'i') }, { ownerId: { $in: matchingOwners.map((person) => person._id) } }];
  }
  const [items, total] = await Promise.all([
    Request.find(filter).populate('ownerId', 'name email role').sort(sort).skip((page - 1) * size).limit(size),
    Request.countDocuments(filter),
  ]);
  return pageResult(items.map((item) => ({ ...publicRequest(item), ownerEmail: item.ownerId?.email, ownerRole: item.ownerId?.role })), total, { page, size });
}

export async function listAuditEvents(user, query = {}) {
  if (!['HR', 'ADMIN'].includes(user.role)) throw new AppError(403, 'Only HR and Admin can browse the audit explorer.');
  const { page, size } = pagination(query);
  const dateRange = inclusiveDateRange(query.from, query.to);
  const filter = {};
  if (query.entityType) {
    if (!['REQUEST', 'DELEGATION', 'MANAGER_CHANGE'].includes(query.entityType)) throw new AppError(400, 'Choose a valid audit category.', { entityType: 'Choose a listed category.' });
    filter.entityType = query.entityType;
  }
  if (query.event) filter.event = String(query.event).slice(0, 80);
  if (dateRange) filter.createdAt = dateRange;
  if (query.employeeId) {
    if (!mongoose.isValidObjectId(query.employeeId)) throw new AppError(400, 'Employee filter is invalid.', { employeeId: 'Choose a valid employee.' });
    const [requests, changes, delegations] = await Promise.all([
      Request.find({ ownerId: query.employeeId }).select('_id'),
      ManagerChangeRequest.find({ employeeId: query.employeeId }).select('_id'),
      Delegation.find({ $or: [{ delegatorId: query.employeeId }, { delegateId: query.employeeId }] }).select('_id'),
    ]);
    filter.$or = [
      { entityType: 'REQUEST', entityId: { $in: requests.map((item) => item._id) } },
      { entityType: 'MANAGER_CHANGE', entityId: { $in: changes.map((item) => item._id) } },
      { entityType: 'DELEGATION', entityId: { $in: delegations.map((item) => item._id) } },
    ];
  }
  const [items, total] = await Promise.all([
    AuditEvent.find(filter).populate('actorId', 'name email').sort({ createdAt: -1 }).skip((page - 1) * size).limit(size),
    AuditEvent.countDocuments(filter),
  ]);
  const idsByType = { REQUEST: [], MANAGER_CHANGE: [], DELEGATION: [] };
  for (const event of items) idsByType[event.entityType]?.push(event.entityId);
  const [requests, changes, delegations] = await Promise.all([
    idsByType.REQUEST.length ? Request.find({ _id: { $in: idsByType.REQUEST } }).populate('ownerId', 'name email') : [],
    idsByType.MANAGER_CHANGE.length ? ManagerChangeRequest.find({ _id: { $in: idsByType.MANAGER_CHANGE } }).populate('employeeId', 'name email') : [],
    idsByType.DELEGATION.length ? Delegation.find({ _id: { $in: idsByType.DELEGATION } }).populate('delegatorId delegateId', 'name email') : [],
  ]);
  const requestsById = new Map(requests.map((item) => [String(item._id), item]));
  const changesById = new Map(changes.map((item) => [String(item._id), item]));
  const delegationsById = new Map(delegations.map((item) => [String(item._id), item]));
  return pageResult(items.map((event) => {
    const entityId = String(event.entityId);
    const request = requestsById.get(entityId); const change = changesById.get(entityId); const delegation = delegationsById.get(entityId);
    const entity = request ? { id: entityId, label: request.title, ownerName: request.ownerId?.name, ownerEmail: request.ownerId?.email } : change ? { id: entityId, label: 'Manager change', ownerName: change.employeeId?.name, ownerEmail: change.employeeId?.email } : delegation ? { id: entityId, label: 'Manager delegation', ownerName: delegation.delegatorId?.name, ownerEmail: delegation.delegatorId?.email } : { id: entityId, label: event.entityType, ownerName: undefined, ownerEmail: undefined };
    return { id: id(event._id), entityType: event.entityType, entityId, event: event.event, comment: event.comment ?? '', actorId: event.actorId ? id(event.actorId._id) : null, actorName: event.actorId?.name ?? 'System', actorType: event.actorType ?? 'USER', onBehalfOfId: event.onBehalfOfId ? id(event.onBehalfOfId) : null, createdAt: event.createdAt, entity };
  }), total, { page, size });
}

export async function getDashboard(user) {
  const allStatuses = ['PENDING', 'APPROVED', 'REJECTED', 'SENT_BACK', 'WITHDRAWN'];
  if (user.role === 'EMPLOYEE') {
    const [total, counts, recent] = await Promise.all([
      Request.countDocuments({ ownerId: user._id }),
      Promise.all(allStatuses.map(async (status) => [status, await Request.countDocuments({ ownerId: user._id, status })])),
      Request.find({ ownerId: user._id }).sort('-createdAt').limit(5),
    ]);
    return { scope: 'PERSONAL', totals: { total, byStatus: Object.fromEntries(counts), leaveBalance: user.leaveBalance }, recentRequests: recent.map(publicRequest), pendingApprovals: [] };
  }
  if (user.role === 'MANAGER') {
    const reportIds = await User.find({ managerId: user._id, active: true }).select('_id');
    const ownerIds = [user._id, ...reportIds.map((person) => person._id)];
    const [total, counts, recent, inbox] = await Promise.all([
      Request.countDocuments({ ownerId: { $in: ownerIds } }),
      Promise.all(allStatuses.map(async (status) => [status, await Request.countDocuments({ ownerId: { $in: ownerIds }, status })])),
      Request.find({ ownerId: { $in: ownerIds } }).populate('ownerId', 'name').sort('-createdAt').limit(5),
      listApprovalInbox(user, { page: 1, size: 5, sort: '-createdAt' }),
    ]);
    return { scope: 'TEAM', totals: { total, byStatus: Object.fromEntries(counts), pendingApprovals: inbox.total, teamMembers: reportIds.length }, recentRequests: recent.map(publicRequest), pendingApprovals: inbox.items };
  }
  if (['HR', 'ADMIN'].includes(user.role)) {
    const [total, counts, recent, pendingApprovals] = await Promise.all([
      Request.countDocuments(),
      Promise.all(allStatuses.map(async (status) => [status, await Request.countDocuments({ status })])),
      Request.find().populate('ownerId', 'name').sort('-createdAt').limit(5),
      user.role === 'ADMIN' ? listApprovalInbox(user, { page: 1, size: 5, sort: '-createdAt' }) : Promise.resolve({ items: [], total: 0 }),
    ]);
    return { scope: 'ORGANIZATION', totals: { total, byStatus: Object.fromEntries(counts), pendingApprovals: pendingApprovals.total }, recentRequests: recent.map(publicRequest), pendingApprovals: pendingApprovals.items };
  }
  throw new AppError(403, 'This role does not have a dashboard.');
}

export async function initializeApprovalEngine() {
  const defaults = [
    { type: 'LEAVE', steps: [{ approver: 'MANAGER', timeout: 7, timeoutUnit: 'DAYS', condition: { field: 'ALWAYS', operator: 'GT', value: 0 } }, { approver: 'HR', timeout: 10, timeoutUnit: 'DAYS', condition: { field: 'DAYS', operator: 'GTE', value: 3 } }, { approver: 'ADMIN', timeout: 15, timeoutUnit: 'DAYS', condition: { field: 'DAYS', operator: 'GTE', value: 10 } }] },
    { type: 'WFH', steps: [{ approver: 'MANAGER', timeout: 7, timeoutUnit: 'DAYS', condition: { field: 'ALWAYS', operator: 'GT', value: 0 } }] },
    { type: 'EXPENSE', steps: [{ approver: 'MANAGER', timeout: 7, timeoutUnit: 'DAYS', condition: { field: 'ALWAYS', operator: 'GT', value: 0 } }] },
  ];
  for (const workflow of defaults) await Workflow.updateOne({ type: workflow.type }, { $setOnInsert: { ...workflow, version: 1 } }, { upsert: true });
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
