import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  entityType: { type: String, enum: ['REQUEST', 'DELEGATION', 'MANAGER_CHANGE'], required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
  message: { type: String, required: true, maxlength: 240 },
  readAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });
notificationSchema.index({ recipientId: 1, createdAt: -1 });
export const Notification = mongoose.model('Notification', notificationSchema);
