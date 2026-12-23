import { Router } from 'express';
import { body, param, query } from 'express-validator';
import * as controller from '../controllers/approvalController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.get('/inbox', requireAuth, requireRole('MANAGER', 'HR', 'ADMIN'), [query('search').optional().isString().isLength({ max: 100 }), query('type').optional().isIn(['LEAVE', 'WFH', 'EXPENSE']), validate], asyncHandler(controller.approvalInbox));
router.post('/:id/decision', requireAuth, [param('id').isMongoId(), body('action').isIn(['APPROVE', 'REJECT', 'SEND_BACK']), body('comment').optional().isString().isLength({ max: 1000 }), validate], asyncHandler(controller.decideRequest));
router.post('/:id/resubmit', requireAuth, requireRole('EMPLOYEE', 'MANAGER', 'HR'), [param('id').isMongoId(), body('title').optional().isString().isLength({ min: 2, max: 120 }), body('reason').optional().isString().isLength({ min: 3, max: 1000 }), validate], asyncHandler(controller.resubmitRequest));
export default router;
