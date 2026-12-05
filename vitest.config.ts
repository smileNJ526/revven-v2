import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

export default defineConfig({
  plugins: [react()] as any,
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    // Hermetic dummy env for tests. The Supabase client (src/integrations/supabase/client.ts)
    // and other modules read import.meta.env.VITE_* at import time, so without these the
    // suite depends on a local .env / real secrets — which are absent in CI, where
    // createClient() throws "supabaseUrl is required" and whole suites fail to collect.
    // These are throwaway placeholders; tests that exercise network behaviour mock it.
    env: {
      VITE_SUPABASE_URL: 'https://stub.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'stub-publishable-key',
      VITE_SUPABASE_PROJECT_ID: 'stub-project',
      VITE_CHAT_API_URL: 'https://stub.local/chat',
      VITE_V2_ACCESS_CODE: 'test-access-code',
    },
    include: [
      'src/test/**/*.test.{ts,tsx}',
      'tests/v2/**/*.test.{ts,tsx}', // v2 tests live outside src, mirroring src/v2
    ],
    css: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'json-summary', 'html'],
      include: [
        'src/components/**/*.{ts,tsx}',
        'src/lib/**/*.{ts,tsx}',
        'src/hooks/**/*.{ts,tsx}',
        'src/contexts/**/*.{ts,tsx}',
        'src/App.tsx',
        'src/v2/**/*.{ts,tsx}',
      ],
      exclude: [
        'node_modules/',
        'src/test/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/mockData',
        '**/*.type.ts',
        'src/main.tsx',
        'src/vite-env.d.ts',
        'src/assets/**',
        'src/components/ui/**', // Shadcn UI components - external library
        'src/integrations/**', // External integrations like Supabase
        'src/hooks/use-toast.ts', // Toast hook - comes from Shadcn UI
      ],
      all: true,
      thresholds: {
        lines: 3,
        functions: 1,
        branches: 1,
        statements: 3,
        // v2 files are held to a real bar and leave the global (v1) threshold
        // pool — the v1 numbers above are unaffected.
        'src/v2/**/*.{ts,tsx}': {
          lines: 70,
          functions: 70,
          branches: 60,
          statements: 70,
        },
      },
    } as any,
  },
  resolve: {
    alias: {
      '@tests': path.resolve(__dirname, './tests'),
      '@': path.resolve(__dirname, './src'),
    },
  },
});
