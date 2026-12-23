import { Router } from 'express';
import { query } from 'express-validator';
import * as controller from '../controllers/approvalController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.use(requireAuth);
router.get('/dashboard', asyncHandler(controller.dashboard));
router.get('/requests', requireRole('HR', 'ADMIN'), [
  query('search').optional().isString().isLength({ max: 100 }),
  query('type').optional().isIn(['LEAVE', 'WFH', 'EXPENSE']),
  query('status').optional().isIn(['PENDING', 'APPROVED', 'REJECTED', 'SENT_BACK', 'WITHDRAWN']),
  query('employeeId').optional().isMongoId(),
  query('from').optional().isISO8601({ strict: true }), query('to').optional().isISO8601({ strict: true }),
  validate,
], asyncHandler(controller.allRequests));
router.get('/audit', requireRole('HR', 'ADMIN'), [
  query('entityType').optional().isIn(['REQUEST', 'DELEGATION', 'MANAGER_CHANGE']),
  query('employeeId').optional().isMongoId(), query('from').optional().isISO8601({ strict: true }),
  query('to').optional().isISO8601({ strict: true }), query('event').optional().isString().isLength({ max: 80 }),
  validate,
], asyncHandler(controller.auditEvents));
export default router;
