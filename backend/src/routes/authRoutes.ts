import { Router } from 'express';
import {
  changePassword,
  changePasswordSchema,
  getMe,
  login,
  loginSchema,
  logout,
  register,
  registerSchema,
} from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiter';
import { validateBody } from '../middleware/validate';

const router = Router();

router.post('/login', authLimiter, validateBody(loginSchema), login);
router.post('/register', authLimiter, validateBody(registerSchema), register);
router.get('/me', authenticate, getMe);
router.post('/logout', logout);
router.post('/change-password', authenticate, validateBody(changePasswordSchema), changePassword);

export default router;
