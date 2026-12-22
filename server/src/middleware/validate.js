import { validationResult } from 'express-validator';
import { AppError } from '../utils/AppError.js';

export const validate = (req, _res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const fields = Object.fromEntries(result.array().map((issue) => [issue.path, issue.msg]));
    return next(new AppError(400, 'Please correct the highlighted fields.', fields));
  }
  next();
};
