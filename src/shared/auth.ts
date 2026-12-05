/**
 * @file Shared facade: authentication (session state + sign-out).
 * @layer shared — the strangler-fig seam between v1 and v2.
 *
 * Re-exports UI-free v1 kernel code from its CURRENT v1 location so v2 has a
 * stable import surface. When v1 is later moved or rewritten, only the
 * re-export paths inside this file change — no v2 file is ever touched.
 *
 * `useAuth()` exposes `{ user, session, loading, signOut }` and requires the
 * v1 `AuthProvider`, which is already mounted above the /v2 route subtree in
 * src/App.tsx — v2 must never mount its own auth provider.
 *
 * Rules:
 * - Re-exports ONLY. No logic, no state, no side effects, no new abstractions.
 * - Kernel-only: never re-export anything that imports UI (pages/components/layouts).
 * - v2 imports this as `@/shared/auth`; v1 keeps importing the originals directly.
 * - Everything re-exported here is transitively typechecked by tsconfig.v2.json
 *   (strict) — keep the surface minimal (YAGNI) and the kernel strict-clean.
 */
export { useAuth } from "@/contexts/AuthContext";
/** Supabase auth types, re-exported so v2 never imports supabase-js paths ad hoc. */
export type { User, Session } from "@supabase/supabase-js";
