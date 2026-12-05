/**
 * @file v2 root: token scope wrapper + the /v2 nested route table.
 * @layer app-shell
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * This is the ONLY default export in v2 (React.lazy in src/App.tsx needs it).
 * It is mounted INSIDE v1's provider tree (QueryClientProvider, next-themes
 * ThemeProvider, TooltipProvider, BrowserRouter, AuthProvider, CloneProvider,
 * CelebrationProvider, WorkspaceProvider are all already above this subtree) —
 * v2 must NEVER mount a second router, query client, theme provider, or
 * toaster. Toasts: `import { toast } from "sonner"` (already mounted globally).
 *
 * The `.v2-root` class is the design-token scope: everything inside picks up
 * the v2 values from styles/tokens.css; nothing outside is affected.
 */
import "./styles/tokens.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import type { ReactElement } from "react";
import { Route, Routes } from "react-router";
import { RequireAuth } from "@/v2/components/auth/RequireAuth";
import { V2Layout } from "@/v2/templates/shell/V2Layout";
import { NotFoundPage } from "@/v2/pages/NotFoundPage";
import { v2Routes } from "@/v2/routes";

/** Renders the registry inside the layout; do not add ad-hoc <Route>s here. */
export default function V2App(): ReactElement {
  return (
    <div className="v2-root min-h-screen bg-background text-foreground">
      <Routes>
        <Route element={<V2Layout />}>
          {v2Routes.map((route) => {
            const element = route.requiresAuth ? (
              <RequireAuth>{route.element}</RequireAuth>
            ) : (
              route.element
            );
            return route.path === "" ? (
              <Route key="index" index element={element} />
            ) : (
              <Route key={route.path} path={route.path} element={element} />
            );
          })}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </div>
  );
}
