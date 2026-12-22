import mongoose from 'mongoose';

const requestSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['LEAVE', 'WFH', 'EXPENSE'], required: true },
  status: { type: String, enum: ['PENDING', 'WITHDRAWN'], default: 'PENDING', index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  startDate: Date,
  endDate: Date,
  days: { type: Number, min: 1 },
  amount: { type: Number, min: 0 },
  currency: { type: String, default: 'INR', maxlength: 3 },
  workflowVersion: { type: Number, required: true },
  workflowSnapshot: { type: [mongoose.Schema.Types.Mixed], required: true },
  createdAt: { type: Date, default: Date.now },
}, { timestamps: true, versionKey: false });
requestSchema.index({ ownerId: 1, createdAt: -1 });

export const Request = mongoose.model('Request', requestSchema);
