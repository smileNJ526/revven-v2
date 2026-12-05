/**
 * @file Shared facade: brand-voice question metadata.
 * @layer shared — the strangler-fig seam between v1 and v2.
 *
 * Re-exports UI-free v1 kernel data from its CURRENT v1 location so v2 has a
 * stable import surface. When v1 is later moved or rewritten, only the
 * re-export path inside this file changes — no v2 file is ever touched.
 *
 * `BRAND_VOICE_QUESTIONS` is the ordered list of brand-voice interview
 * questions; each carries the `module` a response belongs to, used to group a
 * saved brand voice into themed context blocks.
 *
 * Rules:
 * - Re-exports ONLY. No logic, no state, no side effects, no new abstractions.
 * - Kernel-only: never re-export anything that imports UI (pages/components/layouts).
 * - v2 imports this as `@/shared/brand-voice-questions`; v1 keeps importing the original directly.
 */
export { BRAND_VOICE_QUESTIONS } from "@/data/brand-voice-questions";
export type { BrandVoiceQuestion } from "@/data/brand-voice-questions";
