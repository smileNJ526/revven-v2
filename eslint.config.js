import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist",
      "coverage",
      "build",
      ".git",
      "node_modules",
      "artifacts", // mockup-sandbox is a standalone app with its own tooling
      "*.config.js",
      "*.config.ts",
      "supabase/functions/**/*",  // Ignore all Supabase edge functions
      "tailwind.config.ts",       // Ignore tailwind config
      "vitest.config.ts",         // Ignore vitest config
      "src/components/ui/**/*",   // Ignore Shadcn UI components
    ]
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "off",  // Disable - common in API integrations
      "react-hooks/exhaustive-deps": "off",  // Disable - developers manage dependencies
    },
  },

  // ── v2/shared: strict type-checked zone (contract: src/v2/ARCHITECTURE.md) ──
  {
    files: ["src/v2/**/*.{ts,tsx}", "src/shared/**/*.{ts,tsx}", "tests/v2/**/*.{ts,tsx}"],
    extends: [...tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "react-hooks/exhaustive-deps": "error", // base block turns this off; v2 re-enables it
    },
  },

  // ── v2 import boundary: only @/v2/*, @/shared/*, ./siblings, npm packages ──
  // (the test tree additionally gets @tests/v2/* for its shared helpers)
  {
    files: ["src/v2/**/*.{ts,tsx}", "tests/v2/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/pages/*", "@/pages/**",
                "@/components/*", "@/components/**",
                "@/layouts/*", "@/layouts/**",
                "@/hooks/*", "@/hooks/**",
                "@/contexts/*", "@/contexts/**",
                "@/integrations/*", "@/integrations/**",
                "@/lib/*", "@/lib/**",
                "@/utils/*", "@/utils/**",
                "@/config/*", "@/config/**",
                "@/data/*", "@/data/**",
                "@/types/*", "@/types/**",
                "@/test/*", "@/test/**",
              ],
              message:
                "v2 imports only @/v2/*, @/shared/*, or npm packages. v1 kernel code is reached via @/shared facades (see src/v2/ARCHITECTURE.md).",
            },
            {
              group: ["../*", "../**"],
              message:
                "No parent-relative imports in v2 — use the @/v2/* or @/shared/* alias so the import boundary stays enforceable.",
            },
          ],
        },
      ],
    },
  },

  // ── shared facades: kernel-only re-exports — never UI, never v2 ──
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/pages/**", "@/components/**", "@/layouts/**", "@/v2/**"],
              message: "Facades re-export UI-free kernel modules only — never UI, never v2.",
            },
          ],
        },
      ],
    },
  },

  // ── v1 reverse boundary: v1 must not depend on v2 or the v2-facing facades ──
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/v2/**", "src/shared/**", "src/App.tsx"], // App.tsx mounts the lazy /v2 route
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/v2/**", "@/shared/**", "@tests/**"],
              message:
                "v1 code must not depend on v2, the v2-facing facades, or the v2 test tree.",
            },
          ],
        },
      ],
    },
  },
);
