import { Router } from 'express';
import {
  addressSchema,
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema,
} from '@loja/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { loginRateLimit } from '../../middlewares/rate-limit.js';
import { validateBody } from '../../middlewares/validate.js';
import * as controller from './account.controller.js';

// /api/me — o cliente gerenciando a própria conta (LGPD: ver, corrigir e excluir).
export const accountRouter = Router();

accountRouter.use(requireAuth); // todas as rotas daqui exigem login

accountRouter.patch('/', validateBody(updateProfileSchema), controller.updateProfile);

// Ações que pedem a senha atual: senhas erradas contam no mesmo limite do login.
accountRouter.patch(
  '/email',
  loginRateLimit,
  validateBody(changeEmailSchema),
  controller.changeEmail,
);
accountRouter.patch(
  '/password',
  loginRateLimit,
  validateBody(changePasswordSchema),
  controller.changePassword,
);
accountRouter.delete(
  '/',
  loginRateLimit,
  validateBody(deleteAccountSchema),
  controller.deleteAccount,
);

accountRouter.get('/addresses', controller.listAddresses);
accountRouter.post('/addresses', validateBody(addressSchema), controller.createAddress);
accountRouter.put('/addresses/:id', validateBody(addressSchema), controller.updateAddress);
accountRouter.delete('/addresses/:id', controller.deleteAddress);
