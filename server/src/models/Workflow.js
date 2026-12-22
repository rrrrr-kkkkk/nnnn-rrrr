import mongoose from 'mongoose';

const stepSchema = new mongoose.Schema({
  approver: { type: String, enum: ['MANAGER', 'HR', 'ADMIN'], required: true },
  timeout: { type: Number, required: true, min: 1 },
  timeoutUnit: { type: String, enum: ['MINUTES', 'HOURS', 'DAYS'], default: 'DAYS' },
  condition: { field: { type: String, enum: ['ALWAYS', 'DAYS', 'AMOUNT'], default: 'ALWAYS' }, operator: { type: String, enum: ['GT', 'GTE', 'LT', 'LTE'], default: 'GT' }, value: { type: Number, default: 0 } },
}, { _id: true });

const workflowSchema = new mongoose.Schema({
  type: { type: String, enum: ['LEAVE', 'WFH', 'EXPENSE'], required: true, unique: true },
  steps: { type: [stepSchema], validate: (steps) => steps.length > 0 },
  version: { type: Number, default: 1 },
}, { timestamps: true, versionKey: false });

export const Workflow = mongoose.model('Workflow', workflowSchema);
