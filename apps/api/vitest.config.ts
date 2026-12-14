import { defineConfig } from 'vitest/config';
import { testEnv } from './tests/test-env.js';

export default defineConfig({
  test: {
    env: testEnv,
    globalSetup: './tests/global-setup.ts',
    // Os arquivos de teste dividem o mesmo banco: rodam um de cada vez.
    fileParallelism: false,
  },
});
