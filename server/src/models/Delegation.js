import mongoose from 'mongoose';

const delegationSchema = new mongoose.Schema({
  delegatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  delegateId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

delegationSchema.index({ delegatorId: 1, startAt: 1, endAt: 1 });
delegationSchema.index({ delegateId: 1, startAt: 1, endAt: 1 });

export const Delegation = mongoose.model('Delegation', delegationSchema);
