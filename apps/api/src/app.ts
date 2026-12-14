import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/error-handler.js';
import { accountRouter } from './modules/account/account.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { publicCategoriesRouter } from './modules/categories/categories.routes.js';
import { publicProductsRouter } from './modules/products/products.routes.js';

export const app = express();

app.use(helmet()); // cabeçalhos HTTP de segurança
app.use(cors({ origin: env.WEB_ORIGIN, credentials: true })); // só o nosso front pode chamar a API
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser()); // lê os cookies da requisição (req.cookies)

// Fotos dos produtos. `dotfiles: deny` e `index: false` evitam expor arquivos
// ocultos ou listar o conteúdo da pasta.
app.use(
  '/uploads',
  express.static(path.resolve(env.UPLOADS_DIR), {
    index: false,
    dotfiles: 'deny',
    maxAge: '7d', // o navegador guarda em cache (o nome do arquivo nunca se repete)
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  }),
);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/me', accountRouter);
app.use('/api/categories', publicCategoriesRouter);
app.use('/api/products', publicProductsRouter);
app.use('/api/admin', adminRouter);

app.use('/api', notFoundHandler);
app.use(errorHandler); // sempre por último
