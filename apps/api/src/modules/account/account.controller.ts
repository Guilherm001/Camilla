import type { Request, Response } from 'express';
import type {
  AddressData,
  ChangeEmailInput,
  ChangePasswordInput,
  DeleteAccountInput,
  UpdateProfileData,
} from '@loja/shared';
import { clearSessionCookie, startSession } from '../../lib/session-cookie.js';
import * as accountService from './account.service.js';
import * as addressesService from './addresses.service.js';

// Todas estas rotas passam antes pelo requireAuth, então req.user sempre existe.
const userId = (req: Request) => req.user!.id;

export async function updateProfile(req: Request, res: Response) {
  const user = await accountService.updateProfile(userId(req), req.body as UpdateProfileData);
  res.json({ user });
}

export async function changeEmail(req: Request, res: Response) {
  const user = await accountService.changeEmail(userId(req), req.body as ChangeEmailInput);
  res.json({ user });
}

export async function changePassword(req: Request, res: Response) {
  await accountService.changePassword(userId(req), req.body as ChangePasswordInput);
  // As sessões antigas caíram; este aparelho recebe uma sessão nova e continua logado.
  await startSession(res, userId(req));
  res.status(204).end();
}

export async function deleteAccount(req: Request, res: Response) {
  await accountService.deleteAccount(userId(req), req.body as DeleteAccountInput);
  clearSessionCookie(res);
  res.status(204).end();
}

export async function listAddresses(req: Request, res: Response) {
  res.json({ addresses: await addressesService.listAddresses(userId(req)) });
}

export async function createAddress(req: Request, res: Response) {
  const address = await addressesService.createAddress(userId(req), req.body as AddressData);
  res.status(201).json({ address });
}

export async function updateAddress(req: Request<{ id: string }>, res: Response) {
  const address = await addressesService.updateAddress(
    userId(req),
    req.params.id,
    req.body as AddressData,
  );
  res.json({ address });
}

export async function deleteAddress(req: Request<{ id: string }>, res: Response) {
  await addressesService.deleteAddress(userId(req), req.params.id);
  res.status(204).end();
}
