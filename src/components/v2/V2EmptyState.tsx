/**
 * Canonical v2 empty-state component path.
 *
 * The implementation already lived in `states/V2States.tsx` and is used widely
 * across v2 pages; this module re-exports it so `@/components/v2/V2EmptyState`
 * resolves to the same component (props: icon, title, description?, action?).
 * Centered, token-based, consistent paddings.
 */
export { V2EmptyState, V2EmptyState as default } from "@/components/v2/states/V2States";
