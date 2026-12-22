import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['EMPLOYEE', 'MANAGER', 'HR', 'ADMIN'], default: 'EMPLOYEE', required: true },
  managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  leaveBalance: { type: Number, default: 0, min: 0 },
  leaveDebitedRequests: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  active: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false });

export const User = mongoose.model('User', userSchema);
