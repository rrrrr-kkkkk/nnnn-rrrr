import { Router } from 'express';
import { body, param, query } from 'express-validator';
import * as controller from '../controllers/approvalController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.post('/', requireAuth, requireRole('EMPLOYEE'), [body('managerId').isMongoId(), body('reason').trim().isLength({ min: 3, max: 1000 }), validate], asyncHandler(controller.createManagerChange));
router.get('/', requireAuth, requireRole('EMPLOYEE', 'ADMIN'), [query('status').optional().isIn(['PENDING', 'APPROVED', 'REJECTED']), validate], asyncHandler(controller.managerChanges));
router.post('/:id/decision', requireAuth, requireRole('ADMIN'), [param('id').isMongoId(), body('decision').isIn(['APPROVE', 'REJECT']), validate], asyncHandler(controller.decideManagerChange));
export default router;
