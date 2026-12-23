import { Router } from 'express';
import { body, query } from 'express-validator';
import * as controller from '../controllers/authController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = Router();
const passwordRule = body('password').isString().isLength({ min: 8 }).withMessage('Use at least 8 characters.').matches(/(?=.*\d)(?=.*[^A-Za-z0-9])/).withMessage('Add at least one number and one symbol.');

router.post('/register', [body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Enter your full name.'), body('email').isEmail().withMessage('Enter a valid email address.'), passwordRule, validate], asyncHandler(controller.register));
router.get('/email-availability', [query('email').isEmail().withMessage('Enter a valid email address.'), validate], asyncHandler(controller.checkEmail));
router.post('/login', [body('email').isEmail().withMessage('Enter a valid email address.'), body('password').isString().notEmpty().withMessage('Enter your password.'), validate], asyncHandler(controller.login));
router.get('/me', requireAuth, asyncHandler(controller.me));
router.post('/logout', requireAuth, asyncHandler(controller.logout));
export default router;
