import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const publicUser = (user) => ({
  id: String(user._id), name: user.name, email: user.email, role: user.role,
  managerId: user.managerId ? String(user.managerId._id ?? user.managerId) : undefined,
  managerName: user.managerId?.name, leaveBalance: user.leaveBalance,
});

const issueToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

export async function register({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) throw new AppError(409, 'An account with this email already exists.', { email: 'This email is already registered.' });
  const passwordHash = await bcrypt.hash(password, 12);
  // Public registration cannot set role, manager or leave balance.
  const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash, role: 'EMPLOYEE', managerId: null, leaveBalance: 0 });
  return { token: issueToken(user), user: publicUser(user) };
}

export async function checkEmail(email) {
  const normalizedEmail = String(email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return { available: false, message: 'Enter a valid email address.' };
  return { available: !(await User.exists({ email: normalizedEmail })) };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash').populate('managerId', 'name');
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) throw new AppError(401, 'Invalid email or password. Check the details and try again.');
  return { token: issueToken(user), user: publicUser(user) };
}

export const mapUser = publicUser;
