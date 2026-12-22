import { Router } from 'express';
import * as controller from '../controllers/approvalController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
router.get('/', requireAuth, asyncHandler(controller.leaveBalance));
export default router;
