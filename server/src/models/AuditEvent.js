import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema({
  entityType: { type: String, enum: ['REQUEST', 'MANAGER_CHANGE'], required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  event: { type: String, required: true },
  comment: { type: String, default: '' },
}, { timestamps: true, versionKey: false });
export const AuditEvent = mongoose.model('AuditEvent', auditEventSchema);
