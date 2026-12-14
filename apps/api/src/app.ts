import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/error-handler.js';
import { accountRouter } from './modules/account/account.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';

export const app = express();

app.use(helmet()); // cabeçalhos HTTP de segurança
app.use(cors({ origin: env.WEB_ORIGIN, credentials: true })); // só o nosso front pode chamar a API
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser()); // lê os cookies da requisição (req.cookies)

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/me', accountRouter);

app.use('/api', notFoundHandler);
app.use(errorHandler); // sempre por último
