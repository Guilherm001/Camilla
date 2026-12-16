import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/error-handler.js';
import { redirectToCanonicalHost } from './middlewares/canonical-host.js';
import { noStore, sameOriginOnly } from './middlewares/security.js';
import { accountRouter } from './modules/account/account.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { homeRouter } from './modules/home/home.routes.js';
import { cartRouter } from './modules/cart/cart.routes.js';
import { ordersRouter } from './modules/orders/orders.routes.js';
import { shippingRouter } from './modules/shipping/shipping.routes.js';
import { webhooksRouter } from './modules/payments/webhooks.routes.js';
import { publicCategoriesRouter } from './modules/categories/categories.routes.js';
import { publicCollectionsRouter } from './modules/collections/collections.routes.js';
import { favoritesRouter } from './modules/products/favorites.routes.js';
import { couponsRouter } from './modules/coupons/coupons.routes.js';
import { publicProductsRouter } from './modules/products/products.routes.js';
import { serveWebApp } from './web-app.js';

export const app = express();

// Atrás de um proxy (hospedagem), usa o IP real do visitante que o proxy informa.
// Fica em 0 (desligado) em desenvolvimento: confiar sem proxy deixaria qualquer um forjar o IP.
app.set('trust proxy', env.TRUST_PROXY);

// Quem abre pelo endereço antigo do Render vai para o domínio oficial.
app.use(redirectToCanonicalHost);

// Cabeçalhos HTTP de segurança. A CSP diz de onde o site pode carregar coisas: além do
// próprio endereço, o ViaCEP (preenche o endereço pelo CEP) e as fotos do Cloudinary.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'connect-src': ["'self'", 'https://viacep.com.br'],
        'img-src': ["'self'", 'data:', 'https://res.cloudinary.com'],
      },
    },
  }),
);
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

app.use('/api', sameOriginOnly);

app.use('/api/auth', noStore, authRouter);
app.use('/api/me', noStore, accountRouter);
app.use('/api/categories', publicCategoriesRouter);
app.use('/api/collections', publicCollectionsRouter);
app.use('/api/products', publicProductsRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/home', homeRouter);
app.use('/api/cart', cartRouter);
app.use('/api/shipping', shippingRouter);
app.use('/api/orders', noStore, ordersRouter);
app.use('/api/coupons', noStore, couponsRouter);
app.use('/api/admin', noStore, adminRouter);
app.use('/api/webhooks', webhooksRouter);

app.use('/api', notFoundHandler);

// Produção: a API também entrega o site (WEB_DIST_DIR = pasta do build do front)
if (env.WEB_DIST_DIR) {
  serveWebApp(app, env.WEB_DIST_DIR, {
    origin: env.WEB_ORIGIN,
    googleSiteVerification: env.GOOGLE_SITE_VERIFICATION,
  });
}

app.use(errorHandler); // sempre por último
