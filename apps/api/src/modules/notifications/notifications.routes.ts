import { Router, type Request, type Response } from 'express';
import { AppError, conflict } from '../../lib/errors.js';
import { ConsoleNotifier, seller } from '../../lib/seller-notifier.js';
import { TEST_MESSAGE } from './seller-messages.js';

/** /api/admin/notifications — situação do aviso no WhatsApp e mensagem de teste. */
export const adminNotificationsRouter = Router();

adminNotificationsRouter.get('/', (_req: Request, res: Response) => {
  res.json({
    whatsapp: seller.notifier !== null,
    // Desenvolvimento sem as chaves: a mensagem só aparece no terminal da API
    simulated: seller.notifier instanceof ConsoleNotifier,
  });
});

adminNotificationsRouter.post('/test', async (_req: Request, res: Response) => {
  if (!seller.notifier) {
    throw conflict('O aviso no WhatsApp ainda não está configurado.');
  }
  try {
    await seller.notifier.send(TEST_MESSAGE);
  } catch (error) {
    console.error('[aviso] teste falhou:', error instanceof Error ? error.message : error);
    throw new AppError(
      502,
      'O WhatsApp não aceitou a mensagem. Confira o número e a chave do CallMeBot e tente de novo.',
    );
  }
  res.json({ sent: true });
});
