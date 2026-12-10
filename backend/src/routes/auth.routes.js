import express from 'express';
import { login, logout, getMe, refreshToken, changePassword } from '../controllers/auth.controller.js';
import { loginSchema, changePasswordSchema } from '../validators/auth.js';
import { validate } from '../middleware/validate.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { authenticate } from '../middleware/authenticate.js';

const router = express.Router();

// Public routes with rate limiting
router.post('/login', authRateLimiter, validate(loginSchema), login);
// Unauthenticated: rate limited so refresh tokens cannot be brute forced.
router.post('/refresh', authRateLimiter, refreshToken);

// Protected routes
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getMe);
router.post('/change-password', authenticate, validate(changePasswordSchema), changePassword);

export default router;