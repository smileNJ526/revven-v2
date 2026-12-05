/**
 * v2 theme context + hooks.
 *
 * Extracted from `ToolShell` so components can read the current v2 theme WITHOUT
 * importing ToolShell's side effects (the `@fontsource/*` fonts and the global
 * `v2-theme.css`). Legacy v1 pages that embed a shared component (e.g. the
 * Content Calendar rendered at `/content-calendar`) import these hooks from here
 * and therefore stay free of any v2 bundle weight.
 *
 * `ToolShell` is the only place that provides this context (via
 * `V2ThemeContext.Provider`); everywhere else consumes it read-only.
 */
import { createContext, useContext } from "react";

export interface V2ThemeContextValue {
  /** Whether dark mode is currently active. */
  isDark: boolean;
  /** True only when rendered inside a ToolShell (false on the legacy v1 pages). */
  inShell: boolean;
}

export const V2ThemeContext = createContext<V2ThemeContextValue>({
  isDark: false,
  inShell: false,
});

/** Read the ToolShell's current theme (for portaled content that needs `dark`). */
export function useV2Theme(): V2ThemeContextValue {
  return useContext(V2ThemeContext);
}

/**
 * Class name for portaled content (Select/Dialog/Popover/Tooltip Content, which
 * render at <body>, outside the ToolShell's `.v2-theme` wrapper). Applying it
 * re-scopes the portal to the v2 theme + current dark mode so dropdowns and
 * dialogs don't fall back to the app's light global theme.
 *
 * Returns `undefined` when NOT inside a ToolShell (e.g. the legacy v1 pages),
 * so shared components rendered there keep their original styling untouched.
 */
export function useV2PortalClass(): string | undefined {
  const { isDark, inShell } = useContext(V2ThemeContext);
  if (!inShell) return undefined;
  return `v2-theme${isDark ? " dark" : ""}`;
}
