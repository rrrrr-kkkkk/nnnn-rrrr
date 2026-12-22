import { Router } from 'express';
import { body, param } from 'express-validator';
import * as controller from '../controllers/approvalController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.get('/', requireAuth, asyncHandler(controller.users));
router.put('/:id', requireAuth, requireRole('ADMIN'), [param('id').isMongoId(), body('role').isIn(['EMPLOYEE', 'MANAGER', 'HR', 'ADMIN']), body('leaveBalance').isNumeric(), validate], asyncHandler(controller.updateUser));
export default router;
