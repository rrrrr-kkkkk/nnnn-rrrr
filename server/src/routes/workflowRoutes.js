import { Router } from 'express';
import { body, param } from 'express-validator';
import * as controller from '../controllers/approvalController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.get('/', requireAuth, requireRole('ADMIN'), asyncHandler(controller.workflows));
router.get('/:id', requireAuth, requireRole('ADMIN'), [param('id').isMongoId(), validate], asyncHandler(controller.workflow));
router.post('/', requireAuth, requireRole('ADMIN'), [body('type').isIn(['LEAVE', 'WFH', 'EXPENSE']), body('steps').isArray({ min: 1 }), validate], asyncHandler(controller.createWorkflow));
router.put('/:id', requireAuth, requireRole('ADMIN'), [param('id').isMongoId(), body('type').isIn(['LEAVE', 'WFH', 'EXPENSE']), body('steps').isArray({ min: 1 }), validate], asyncHandler(controller.updateWorkflow));
export default router;
