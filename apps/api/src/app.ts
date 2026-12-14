import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';

export const app = express();

app.use(helmet()); // cabeçalhos HTTP de segurança
app.use(cors({ origin: env.WEB_ORIGIN, credentials: true })); // só o nosso front pode chamar a API
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});
