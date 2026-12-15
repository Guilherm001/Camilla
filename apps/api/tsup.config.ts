import { defineConfig } from 'tsup';

// Build de produção da API: um arquivo só em dist/server.js.
// O pacote @loja/shared é TypeScript puro (sem build próprio), então entra junto no
// arquivo final; as outras dependências ficam em node_modules, como de costume.
export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  target: 'node22',
  noExternal: ['@loja/shared'],
  clean: true,
});
