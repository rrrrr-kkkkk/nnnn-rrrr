import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from './asyncHandler.js';

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError(401, 'Sign in to continue.');
  let claims;
  try { claims = jwt.verify(token, env.jwtSecret); } catch { throw new AppError(401, 'Your session has expired. Sign in again.'); }
  const user = await User.findById(claims.sub).populate('managerId', 'name');
  if (!user?.active) throw new AppError(401, 'Your account is unavailable. Sign in again.');
  req.user = user;
  next();
});

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new AppError(403, 'You do not have access to this page.'));
  next();
};
