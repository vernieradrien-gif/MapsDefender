import { defineConfig } from 'vitest/config';

// Base des chemins : "./" (relatif) en local et pour Capacitor plus tard ;
// le workflow GitHub Pages fournit BASE_PATH=/<nom-du-dépôt>/.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Les parties complètes simulées dépassent 5 s sur un PC lent.
    testTimeout: 30_000,
  },
});
