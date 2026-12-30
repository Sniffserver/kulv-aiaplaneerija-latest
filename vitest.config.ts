import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    testTimeout: 30_000,
    setupFiles: ['./src/test/setup.ts'],
    include: [
      'src/**/*.{test,spec}.{ts,tsx}',
      'server.test.ts',
      'firestore.rules.test.ts',
      'firestore.rules.emulator.test.ts'
    ],
    exclude: [
      'e2e/**',
      'node_modules/**',
      'dist/**',
      // The Firestore emulator suite needs FIRESTORE_EMULATOR_HOST and deliberately
      // fails in CI without it. It has its own CI job (npm run test:rules:emulator
      // under firebase emulators:exec), so leave it out of the plain npm test /
      // test:coverage runs unless the emulator is available.
      ...(process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.npm_lifecycle_event === 'test:rules:emulator'
        ? []
        : ['firestore.rules.emulator.test.ts'])
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      include: [
        'src/logic/**/*.ts',
        'src/services/**/*.ts',
        'src/stores/**/*.ts',
        'src/server/**/*.ts',
        'src/context/**/*.{ts,tsx}',
        'src/lib/**/*.ts'
      ],
      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.d.ts',
        'src/main.tsx',
        'src/test/**'
      ],
      thresholds: {
        statements: 70,
        branches: 55,
        functions: 65,
        lines: 70,
        autoUpdate: false
      }
    }
  }
});
