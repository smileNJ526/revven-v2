/**
 * @file Shared facade: framework-free utility helpers (`cn` class-name merge).
 * @layer shared — the strangler-fig seam between v1 and v2.
 *
 * Re-exports UI-free v1 kernel code from its CURRENT v1 location so v2 has a
 * stable import surface. When v1 is later moved or rewritten, only the
 * re-export paths inside this file change — no v2 file is ever touched.
 *
 * Rules:
 * - Re-exports ONLY. No logic, no state, no side effects, no new abstractions.
 * - Kernel-only: never re-export anything that imports UI (pages/components/layouts).
 * - v2 imports this as `@/shared/utils`; v1 keeps importing the originals directly.
 * - Everything re-exported here is transitively typechecked by tsconfig.v2.json
 *   (strict) — keep the surface minimal (YAGNI) and the kernel strict-clean.
 */
export { cn } from "@/lib/utils";
