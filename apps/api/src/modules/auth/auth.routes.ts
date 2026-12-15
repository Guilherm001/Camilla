import { Router } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@loja/shared';
import { requireAuth } from '../../middlewares/auth.js';
import {
  forgotPasswordRateLimit,
  loginRateLimit,
  registerRateLimit,
  resetPasswordRateLimit,
} from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import * as controller from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/register', registerRateLimit, validateBody(registerSchema), controller.register);
authRouter.post('/login', loginRateLimit, validateBody(loginSchema), controller.login);
authRouter.post('/logout', controller.logout);
authRouter.get('/me', requireAuth, controller.me);
authRouter.get('/options', controller.options);
authRouter.post(
  '/forgot-password',
  forgotPasswordRateLimit,
  validateBody(forgotPasswordSchema),
  controller.forgotPassword,
);
authRouter.post(
  '/reset-password',
  resetPasswordRateLimit,
  validateBody(resetPasswordSchema),
  controller.resetPassword,
);
