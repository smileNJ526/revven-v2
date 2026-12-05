import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig(({ mode }) => ({
  plugins: [react()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "jspdf": path.resolve(__dirname, "./src/lib/stubs/jspdf-stub.ts"),
    },
  },
  root: path.resolve(__dirname, "."),
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
  },
  server: {
    host: "0.0.0.0",
    port: 5000,
    allowedHosts: true,
    watch: {
      // Keep the dev file-watcher under the container's inotify limit
      // (fs.inotify.max_user_watches, not raisable here). Watching these
      // non-source trees — Replit tooling/caches (including the large pnpm
      // store under .local/share/pnpm), install/build caches, and the separate
      // mockup-sandbox artifact — blows past the limit and crashes dev with
      // ENOSPC. vite already ignores node_modules and .git by default; the
      // rest are added here.
      ignored: [
        "**/.local/**",
        "**/.cache/**",
        "**/.config/**",
        "**/.upm/**",
        "**/artifacts/**",
        "**/dist/**",
        "**/.git/**",
      ],
    },
  },
}));
