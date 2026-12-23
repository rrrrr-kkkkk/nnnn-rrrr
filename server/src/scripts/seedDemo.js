import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Workflow } from '../models/Workflow.js';
import { Request } from '../models/Request.js';
import { AuditEvent } from '../models/AuditEvent.js';
import { Delegation } from '../models/Delegation.js';
import { Notification } from '../models/Notification.js';
import { ManagerChangeRequest } from '../models/ManagerChangeRequest.js';

// Fixed IDs make reruns update the same demo records instead of duplicating them.
const ids = {
  admin: '650000000000000000000001', seniorManager: '650000000000000000000002',
  manager: '650000000000000000000003', hr: '650000000000000000000004',
  employee: '650000000000000000000005', noManager: '650000000000000000000006',
  short: '650000000000000000000101', medium: '650000000000000000000102',
  long: '650000000000000000000103', approved: '650000000000000000000104',
  rejected: '650000000000000000000105', sentBack: '650000000000000000000106',
  withdrawn: '650000000000000000000107', timeout: '650000000000000000000108',
  delegation: '650000000000000000000201', managerChange: '650000000000000000000301',
};
const objectId = (value) => new mongoose.Types.ObjectId(value);
const now = new Date();
const daysFromNow = (days) => new Date(now.getTime() + days * 86_400_000);
const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000);
const commonCondition = { field: 'ALWAYS', operator: 'GT', value: 0 };
const workflows = [
  { type: 'LEAVE', steps: [
    { approver: 'MANAGER', timeout: 7, timeoutUnit: 'DAYS', condition: commonCondition },
    { approver: 'HR', timeout: 10, timeoutUnit: 'DAYS', condition: { field: 'DAYS', operator: 'GTE', value: 3 } },
    { approver: 'ADMIN', timeout: 15, timeoutUnit: 'DAYS', condition: { field: 'DAYS', operator: 'GTE', value: 10 } },
  ] },
  { type: 'WFH', steps: [{ approver: 'MANAGER', timeout: 7, timeoutUnit: 'DAYS', condition: commonCondition }] },
  { type: 'EXPENSE', steps: [
    { approver: 'MANAGER', timeout: 7, timeoutUnit: 'DAYS', condition: commonCondition },
    { approver: 'ADMIN', timeout: 15, timeoutUnit: 'DAYS', condition: { field: 'AMOUNT', operator: 'GTE', value: 10000 } },
  ] },
];

function snapshot(steps, state, ownerManagerId) {
  return steps.map((step, index) => {
    const status = state[index] ?? 'WAITING';
    const started = status === 'PENDING' || status === 'APPROVED' || status === 'REJECTED' || status === 'SENT_BACK';
    const startedAt = started ? new Date(now.getTime() - (steps.length - index) * 3_600_000) : null;
    const dueAt = status === 'PENDING' ? (step.forceOverdue ? daysAgo(1) : daysFromNow(step.timeout)) : null;
    return {
      approver: step.approver, timeout: step.timeout, timeoutUnit: step.timeoutUnit,
      condition: step.condition, approverId: step.approver === 'MANAGER' ? objectId(ownerManagerId) : null,
      status, startedAt, dueAt,
      actedAt: status === 'APPROVED' || status === 'REJECTED' || status === 'SENT_BACK' ? new Date(startedAt.getTime() + 60_000) : null,
      actorId: status === 'APPROVED' || status === 'REJECTED' || status === 'SENT_BACK' ? objectId(step.approver === 'MANAGER' ? ids.seniorManager : step.approver === 'HR' ? ids.hr : ids.admin) : null,
      onBehalfOfId: null, comment: status === 'APPROVED' ? 'Demo approval recorded.' : status === 'REJECTED' ? 'Demo rejection: please update the request.' : status === 'SENT_BACK' ? 'Demo: add the missing details and resubmit.' : '',
    };
  });
}

async function upsertRequest({ id, ownerId = ids.employee, title, type = 'LEAVE', days = 2, statuses, status = 'PENDING', steps = workflows[0].steps, startOffset = 30, forceOverdue = false }) {
  const selectedSteps = steps.map((step, index) => index === statuses.findIndex((item) => item === 'PENDING') && forceOverdue ? { ...step, forceOverdue: true } : step);
  const startDate = daysAgo(startOffset);
  const endDate = new Date(startDate.getTime() + Math.max(0, days - 1) * 86_400_000);
  const request = {
    ownerId: objectId(ownerId), type, status, title, reason: `Seed example for ${title.toLowerCase()}.`,
    startDate, endDate, days, currency: 'INR', workflowVersion: 1,
    workflowSnapshot: snapshot(selectedSteps, statuses, ownerId === ids.employee ? ids.manager : ids.seniorManager),
    currentStep: Math.max(0, statuses.indexOf('PENDING')), revision: 0, resubmissions: status === 'SENT_BACK' ? 1 : 0,
    createdAt: daysAgo(startOffset + 1),
  };
  await Request.findOneAndUpdate({ _id: objectId(id) }, { $set: request }, { upsert: true, new: true, setDefaultsOnInsert: true });
}

async function main() {
  await mongoose.connect(env.mongoUri);
  const passwordHash = await bcrypt.hash('ApproveItDemo123!', 12);
  const people = [
    ['admin', 'Alex Admin', 'admin@approveit.demo', 'ADMIN', null, 0],
    ['seniorManager', 'Priya Nair', 'senior.manager@approveit.demo', 'MANAGER', null, 20],
    ['manager', 'Rahul Mehta', 'manager@approveit.demo', 'MANAGER', ids.seniorManager, 20],
    ['hr', 'Isha Rao', 'hr@approveit.demo', 'HR', ids.seniorManager, 20],
    ['employee', 'Sam Employee', 'employee@approveit.demo', 'EMPLOYEE', ids.manager, 12],
    ['noManager', 'Taylor Unassigned', 'unassigned@approveit.demo', 'EMPLOYEE', null, 10],
  ];
  for (const [key, name, email, role, managerId, leaveBalance] of people) {
    await User.findOneAndUpdate({ _id: objectId(ids[key]) }, { $set: { name, email, passwordHash, role, managerId: managerId ? objectId(managerId) : null, leaveBalance, leaveDebitedRequests: [], active: true } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  }
  for (const workflow of workflows) await Workflow.findOneAndUpdate({ type: workflow.type }, { $setOnInsert: { ...workflow, version: 1 } }, { upsert: true, new: true, setDefaultsOnInsert: true });

  const leave = workflows[0].steps;
  await upsertRequest({ id: ids.short, title: 'Example: 2-day leave, Manager approval', days: 2, statuses: ['PENDING', 'WAITING', 'WAITING'] });
  await upsertRequest({ id: ids.medium, title: 'Example: 5-day leave, waiting for HR', days: 5, statuses: ['APPROVED', 'PENDING', 'WAITING'] });
  await upsertRequest({ id: ids.long, title: 'Example: 10-day leave, waiting for Admin', days: 10, statuses: ['APPROVED', 'APPROVED', 'PENDING'] });
  await upsertRequest({ id: ids.approved, title: 'Example: approved leave', days: 1, statuses: ['APPROVED', 'WAITING', 'WAITING'], status: 'APPROVED' });
  await upsertRequest({ id: ids.rejected, title: 'Example: rejected leave', days: 2, statuses: ['REJECTED', 'WAITING', 'WAITING'], status: 'REJECTED' });
  await upsertRequest({ id: ids.sentBack, title: 'Example: sent back for changes', days: 2, statuses: ['SENT_BACK', 'WAITING', 'WAITING'], status: 'SENT_BACK' });
  await upsertRequest({ id: ids.withdrawn, title: 'Example: withdrawn request', days: 2, statuses: ['PENDING', 'WAITING', 'WAITING'], status: 'WITHDRAWN' });
  await upsertRequest({ id: ids.timeout, title: 'Example: deadline auto-approval', days: 2, statuses: ['PENDING', 'WAITING', 'WAITING'], forceOverdue: true, startOffset: 3 });

  await Delegation.findOneAndUpdate({ _id: objectId(ids.delegation) }, { $set: { delegatorId: objectId(ids.manager), delegateId: objectId(ids.seniorManager), startAt: new Date(now.getTime() - 60_000), endAt: daysFromNow(7), revokedAt: null } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  await ManagerChangeRequest.findOneAndUpdate({ _id: objectId(ids.managerChange) }, { $set: { employeeId: objectId(ids.noManager), requestedManagerId: objectId(ids.manager), reason: 'Demo: request a reporting manager so approvals can be routed.', status: 'PENDING', comment: '', decidedBy: null, decidedAt: null } }, { upsert: true, new: true, setDefaultsOnInsert: true });

  const events = [
    ['650000000000000000000401', ids.short, ids.employee, 'REQUEST_SUBMITTED', 0],
    ['650000000000000000000402', ids.medium, ids.seniorManager, 'REQUEST_APPROVED', 0],
    ['650000000000000000000403', ids.long, ids.seniorManager, 'REQUEST_APPROVED', 0],
    ['650000000000000000000404', ids.long, ids.hr, 'REQUEST_APPROVED', 1],
    ['650000000000000000000405', ids.timeout, null, 'REQUEST_AUTO_APPROVED', 0],
  ];
  for (const [eventId, requestId, actorId, event, stepIndex] of events) await AuditEvent.findOneAndUpdate({ _id: objectId(eventId) }, { $set: { entityType: 'REQUEST', entityId: objectId(requestId), actorId: actorId ? objectId(actorId) : null, actorType: actorId ? 'USER' : 'SYSTEM', stepIndex, event, comment: 'Created by the repeatable demo seeder.' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  const notes = [
    ['650000000000000000000501', ids.employee, ids.short, 'Your 2-day leave request is waiting for your Manager.'],
    ['650000000000000000000502', ids.hr, ids.medium, 'A 5-day leave request is waiting for HR approval.'],
    ['650000000000000000000503', ids.admin, ids.long, 'A 10-day leave request is waiting for Admin approval.'],
    ['650000000000000000000504', ids.seniorManager, ids.short, 'Delegated approval: a leave request is awaiting your decision.'],
  ];
  for (const [noteId, recipientId, entityId, message] of notes) await Notification.findOneAndUpdate({ _id: objectId(noteId) }, { $set: { recipientId: objectId(recipientId), entityType: 'REQUEST', entityId: objectId(entityId), message, readAt: null } }, { upsert: true, new: true, setDefaultsOnInsert: true });

  console.log(`Demo data is ready in MongoDB database: ${mongoose.connection.name}`);
  console.log('Sign-in password for all demo accounts: ApproveItDemo123!');
  for (const [, name, email, role] of people) console.log(`  ${role.padEnd(8)} ${email}  (${name})`);
  console.log('Examples: short/medium/long leave bands, delegation, missing manager, approved/rejected/sent-back/withdrawn states and an overdue step.');
  console.log('The overdue example is intentionally pending; the running approval scheduler will auto-approve it at its expired deadline.');
}

main().catch((error) => { console.error('Could not seed demo data:', error.message); process.exitCode = 1; }).finally(async () => { await mongoose.disconnect(); });
