import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { AppError, conflict } from '../../lib/errors.js';
import { ConsoleNotifier, seller } from '../../lib/seller-notifier.js';
import { validateBody } from '../../middlewares/validate.js';
import { TEST_EMAIL_MESSAGE, TEST_MESSAGE } from './seller-messages.js';

/** /api/admin/notifications — situação dos avisos (WhatsApp e e-mail) e mensagem de teste. */
export const adminNotificationsRouter = Router();

adminNotificationsRouter.get('/', (_req: Request, res: Response) => {
  res.json({
    whatsapp: seller.notifier !== null,
    // Desenvolvimento sem as chaves: a mensagem só aparece no terminal da API
    simulated: seller.notifier instanceof ConsoleNotifier,
    email: seller.email !== null,
  });
});

const CHANNELS = {
  whatsapp: {
    notifier: () => seller.notifier,
    message: TEST_MESSAGE,
    off: 'O aviso no WhatsApp ainda não está configurado.',
    failed:
      'O WhatsApp não aceitou a mensagem. Confira o número e a chave do CallMeBot e tente de novo.',
  },
  email: {
    notifier: () => seller.email,
    message: TEST_EMAIL_MESSAGE,
    off: 'O aviso por e-mail ainda não está configurado.',
    failed:
      'O e-mail não foi enviado. Confira a chave do Resend e se o e-mail é o mesmo da conta do Resend.',
  },
} as const;

const testSchema = z.object({
  channel: z.enum(['whatsapp', 'email']).default('whatsapp'),
});

adminNotificationsRouter.post(
  '/test',
  validateBody(testSchema),
  async (req: Request, res: Response) => {
    const { channel } = req.body as z.infer<typeof testSchema>;
    const config = CHANNELS[channel];
    const notifier = config.notifier();
    if (!notifier) throw conflict(config.off);
    try {
      await notifier.send(config.message);
    } catch (error) {
      console.error(
        `[aviso] teste (${channel}) falhou:`,
        error instanceof Error ? error.message : error,
      );
      throw new AppError(502, config.failed);
    }
    res.json({ sent: true });
  },
);
