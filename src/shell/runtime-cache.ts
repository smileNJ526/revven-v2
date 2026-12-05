/**
 * runtime-cache.ts — UUID-keyed runtime cache for CCM component resolution.
 *
 * Builds a Map<UUID, ComponentType> from the phonebook (path -> UUID) and the
 * path-to-component map (path -> Component). This is the single lookup table
 * used by ItemRenderer's resolver.
 *
 * Resolution contract:
 *   - Cache HIT              -> component is bundled in this client, mount it.
 *   - Cache MISS + host:client -> component belongs to another client, fallback.
 *   - Cache MISS + host:system -> fetch remote bundle via useComponent.
 *
 * NOTE: the filter below drops any phonebook entry with no corresponding
 * component. It does so silently — a UUID in the JSON with no mapping in
 * PATH_TO_COMPONENT never enters the cache and never raises. If a view
 * "isn't opening", check that pair first.
 *
 * Ported verbatim from Compass. Do not diverge — this file and ItemRenderer
 * are the shared machinery; only path-to-component.ts and the phonebook are
 * meant to differ between clients.
 */
import type { ComponentType } from 'react'
import uuids from './native-component-uuids.json'
import { PATH_TO_COMPONENT } from './path-to-component'

/**
 * RUNTIME_CACHE: Map<UUID, ComponentType<any>>
 *
 * The resolver's Step 2: look up by view_component_id (UUID).
 * Cache hits render immediately. Cache misses proceed to Step 3 (host check).
 */
export const RUNTIME_CACHE = new Map<string, ComponentType<any>>(
  Object.entries(uuids)
    .filter(([path]) => PATH_TO_COMPONENT[path] != null)
    .map(([path, uuid]) => [uuid as string, PATH_TO_COMPONENT[path]])
)

/**
 * Check if a component UUID is available in this client.
 * Used by "Open With" menus to filter out unavailable client-hosted components.
 */
export function isComponentAvailable(componentId: string): boolean {
  return RUNTIME_CACHE.has(componentId)
}

/**
 * Get a component by UUID from the runtime cache.
 * Returns undefined if not found (cache miss).
 */
export function getComponent(componentId: string): ComponentType<any> | undefined {
  return RUNTIME_CACHE.get(componentId)
}
