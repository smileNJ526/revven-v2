/**
 * @file Shared facade: browser image helpers (format conversion + download).
 * @layer shared — the strangler-fig seam between v1 and v2.
 *
 * Re-exports UI-free v1 kernel code from its CURRENT v1 location so v2 has a
 * stable import surface. When v1 is later moved or rewritten, only the
 * re-export paths inside this file change — no v2 file is ever touched.
 *
 * `downloadImage(url, filename, format)` converts an image and triggers a
 * browser download (mobile-aware). It touches only browser APIs — no UI.
 *
 * Rules:
 * - Re-exports ONLY. No logic, no state, no side effects, no new abstractions.
 * - Kernel-only: never re-export anything that imports UI (pages/components/layouts).
 * - v2 imports this as `@/shared/image-utils`; v1 keeps importing the original directly.
 * - Everything re-exported here is transitively typechecked by tsconfig.v2.json
 *   (strict) — keep the surface minimal (YAGNI) and the kernel strict-clean.
 */
export { downloadImage } from "@/lib/image-utils";
