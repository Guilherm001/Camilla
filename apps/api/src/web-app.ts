import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';

/**
 * Em produção, a própria API entrega o site (a pasta apps/web/dist do build).
 * Site e API ficam no mesmo endereço: o cookie de login funciona sem CORS
 * e basta um serviço na hospedagem.
 *
 * - /assets/*: arquivos com o "hash" no nome (mudam a cada build), cache longo;
 * - qualquer outra página (/produtos, /minha-conta...) recebe o index.html e o
 *   React Router decide o que mostrar. /api e /uploads ficam de fora.
 */
export function serveWebApp(app: Express, distDir: string) {
  const root = path.resolve(distDir);
  const indexHtml = path.join(root, 'index.html');
  if (!existsSync(indexHtml)) {
    throw new Error(`WEB_DIST_DIR: não encontrei ${indexHtml}. Rode o build do site antes.`);
  }

  app.use(
    '/assets',
    express.static(path.join(root, 'assets'), {
      index: false,
      fallthrough: false, // arquivo que não existe: 404, e não o index.html
      immutable: true,
      maxAge: '1y',
    }),
  );
  // Favicon, imagens e fontes da pasta public (nomes fixos: cache curto)
  app.use(express.static(root, { index: false, dotfiles: 'deny', maxAge: '1h' }));

  app.get(/^\/(?!api(?:\/|$)|uploads(?:\/|$)).*/, (_req, res) => {
    // O index.html nunca fica em cache: assim o navegador sempre pega o build novo
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });
}
