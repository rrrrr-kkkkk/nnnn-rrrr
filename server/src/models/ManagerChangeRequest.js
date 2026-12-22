import mongoose from 'mongoose';

const managerChangeRequestSchema = new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  requestedManagerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
  comment: { type: String, trim: true, default: '' },
  decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  decidedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });
managerChangeRequestSchema.index({ employeeId: 1, status: 1 });
managerChangeRequestSchema.index({ employeeId: 1 }, { unique: true, partialFilterExpression: { status: 'PENDING' } });

export const ManagerChangeRequest = mongoose.model('ManagerChangeRequest', managerChangeRequestSchema);
