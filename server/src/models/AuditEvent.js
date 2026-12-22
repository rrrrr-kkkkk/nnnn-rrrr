import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema({
  entityType: { type: String, enum: ['REQUEST', 'DELEGATION', 'MANAGER_CHANGE'], required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  actorType: { type: String, enum: ['USER', 'SYSTEM'], default: 'USER' },
  onBehalfOfId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  stepIndex: { type: Number, min: 0, default: null },
  event: { type: String, required: true },
  comment: { type: String, default: '' },
}, { timestamps: true, versionKey: false });
export const AuditEvent = mongoose.model('AuditEvent', auditEventSchema);
