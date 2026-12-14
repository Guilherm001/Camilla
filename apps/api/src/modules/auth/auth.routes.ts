import { Router } from 'express';
import { loginSchema, registerSchema } from '@loja/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { loginRateLimit, registerRateLimit } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import * as controller from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/register', registerRateLimit, validateBody(registerSchema), controller.register);
authRouter.post('/login', loginRateLimit, validateBody(loginSchema), controller.login);
authRouter.post('/logout', controller.logout);
authRouter.get('/me', requireAuth, controller.me);
