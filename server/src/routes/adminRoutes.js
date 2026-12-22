import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.get('/health', requireAuth, requireRole('ADMIN'), (_req, res) => res.json({ message: 'Admin access granted.' }));
export default router;
