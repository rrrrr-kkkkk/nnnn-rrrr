import { Router } from 'express';
import { param } from 'express-validator';
import * as controller from '../controllers/approvalController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.get('/', requireAuth, asyncHandler(controller.notifications));
router.post('/:id/read', requireAuth, [param('id').isMongoId(), validate], asyncHandler(controller.markNotificationRead));
export default router;
