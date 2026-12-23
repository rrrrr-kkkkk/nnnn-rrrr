import { Router } from 'express';
import { body, param, query } from 'express-validator';
import * as controller from '../controllers/approvalController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.post('/', requireAuth, requireRole('EMPLOYEE', 'MANAGER', 'HR'), [body('type').isIn(['LEAVE', 'WFH', 'EXPENSE']), body('reason').trim().isLength({ min: 3, max: 1000 }), validate], asyncHandler(controller.createRequest));
router.get('/', requireAuth, requireRole('EMPLOYEE', 'MANAGER', 'HR'), [query('search').optional().isString().isLength({ max: 100 }), query('status').optional().isIn(['PENDING', 'APPROVED', 'REJECTED', 'SENT_BACK', 'WITHDRAWN']), query('type').optional().isIn(['LEAVE', 'WFH', 'EXPENSE']), validate], asyncHandler(controller.requests));
router.get('/:id', requireAuth, [param('id').isMongoId(), validate], asyncHandler(controller.request));
router.post('/:id/withdraw', requireAuth, requireRole('EMPLOYEE', 'MANAGER', 'HR'), [param('id').isMongoId(), validate], asyncHandler(controller.withdrawRequest));
export default router;
