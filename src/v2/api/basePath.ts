/**
 * @file The v2 mount point — a dependency-free leaf constant.
 * @layer api
 *
 * Allowed imports: none (leaf — imports nothing so anything may depend on it).
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Lives in the lowest layer so BOTH the v1 router (src/App.tsx, which mounts
 * `${V2_BASE}/*`) and every v2 link builder can derive the base path from ONE
 * constant — without App.tsx importing routes.tsx, which would eagerly pull the
 * v2 page modules into the main bundle and defeat the lazy /v2 code-split.
 */

/**
 * Mount point for the whole v2 subtree. The foundation is served in parallel at
 * `/v2next` while the original `/v2` UI stays live; at the final cutover this
 * single constant flips to `/v2`. It is the ONE place the base path is defined —
 * the router mounts `${V2_BASE}/*` and every in-app v2 link derives from it
 * (via `v2Path` in routes.tsx for static paths, or directly for dynamic paths
 * like tool slugs), so moving the mount never requires touching individual links.
 */
export const V2_BASE = "/v2next";
