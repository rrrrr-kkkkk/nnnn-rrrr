import { Router } from 'express';
import { body, param } from 'express-validator';
import * as controller from '../controllers/approvalController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.get('/', requireAuth, requireRole('MANAGER'), asyncHandler(controller.delegations));
router.post('/', requireAuth, requireRole('MANAGER'), [body('delegateId').isMongoId(), body('startAt').isISO8601(), body('endAt').isISO8601(), validate], asyncHandler(controller.createDelegation));
router.post('/:id/revoke', requireAuth, requireRole('MANAGER'), [param('id').isMongoId(), validate], asyncHandler(controller.revokeDelegation));
export default router;
