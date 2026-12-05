/**
 * path-to-component.ts — Static map from canonical VFS paths to Revven's
 * native React components.
 *
 * Each key is the VFS path of a canonical component item at
 * /root/system/views/<name>. Each value is the React component *this client*
 * uses to render items the kernel routes to that canonical.
 *
 * The UUIDs are shared across clients; the components are not. Compass maps
 * `/root/system/views/chat` to its ChannelView; Revven maps the same path to
 * RevvenChatView. The kernel emits one `view_component_id` per item type and
 * each client executes it its own way — the kernel never decides which client
 * is rendering.
 *
 * Consumed by runtime-cache.ts, which joins this map against the phonebook
 * (native-component-uuids.json) on path and emits the UUID-keyed cache.
 *
 * ── Adding a native view to this client ────────────────────────────────
 *   1. Add the canonical's UUID to native-component-uuids.json
 *      (copy from the reference list below — do NOT mint a new UUID for a
 *      canonical that already exists on the VFS)
 *   2. Add the path -> component mapping here
 *   3. The runtime cache picks it up at module load
 *
 * Miss either of the first two steps and the entry is silently dropped by
 * runtime-cache's filter — no error, the item just falls back to detail view.
 *
 * ── Canonical UUIDs not yet implemented in Revven ──────────────────────
 * Copy the pair into native-component-uuids.json when you build the view.
 *
 *   /root/system/views/agent-lab            aef5b220-1d2e-45e9-9c45-3d6455d3aee5
 *   /root/system/views/asset-viewer         067f5277-17ba-4220-8d1d-39b09b12e00e
 *   /root/system/views/channels             63b19c1f-5511-4476-b24e-af73ff1690db
 *   /root/system/views/folder               fe1f250e-fe61-4011-bfb6-d7ba12adf3bd
 *   /root/system/views/fractal-builder      6dffb2d3-22ae-48d3-bf2a-3b35e74ae44f
 *   /root/system/views/inbox                8ead7d17-f064-4bfd-a566-d1fab55a0b4b
 *   /root/system/views/item-table           481c2aef-b586-4a8f-a105-b79579dffd99
 *   /root/system/views/image-editor         c3a1f920-7e4b-4d8a-b5c2-9f1e6a3d7b04
 *   /root/system/views/docx-editor          dcefcae4-85be-4841-8927-e1af8c3b0029
 *   /root/system/views/text-editor          7e8d1c42-3a6b-4f90-9d21-5c0a8b7e4f10
 *   /root/system/views/inspector            2b5e0001-aaaa-4bbb-8ccc-000000000001
 *   /root/system/views/todo-list-card       c1a2b3c4-d5e6-4f78-9a0b-1c2d3e4f5a6b
 *   /root/system/views/todo-list-control    c1a2b3c4-d5e6-4f78-9a0b-1c2d3e4f5a7c
 *   /root/system/views/integration-card     5f10e374-a2fc-4189-9aad-afd7f84c9bc5
 *   /root/system/views/integration-control  6ea865a3-d43c-4218-8c2a-cc7866a43928
 *   /root/system/views/memory-card          d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a
 *   /root/system/views/work-board           800aa3c6-0044-47d4-b78e-398dd26affbb
 *
 * Revven-native views (ones Compass will never have) get their own canonical
 * items minted under the Revven fractal — /root/fractals/revven/views/<name> —
 * not under /root/system/views. Placement is identity.
 */
import type { ComponentType } from 'react'

import { RevvenChatView } from '@/shell/views/RevvenChatView'
import { RevvenItemDetail } from '@/shell/views/RevvenItemDetail'
import { DynamicComponentHost } from '@/shell/DynamicComponentHost'

/**
 * PATH_TO_COMPONENT maps canonical VFS paths -> Revven React components.
 *
 * Every component here receives the full OpenEnvelope as its `envelope` prop
 * (see buildNativeProps in ItemRenderer.tsx for the complete prop contract).
 */
export const PATH_TO_COMPONENT: Record<string, ComponentType<any>> = {
  '/root/system/views/chat': RevvenChatView,
  '/root/system/views/item-detail': RevvenItemDetail,
  // Deliberate: on a cache hit DynamicComponentHost receives buildNativeProps
  // ({ envelope, ... }, no explicit `path`). Its bundle path intentionally
  // comes from envelope.item_path — for items the kernel routes to the
  // component-host canonical, the bundle lives at the ITEM's path (see the
  // doc comment in DynamicComponentHost.tsx). `path` is only a fallback.
  '/root/system/views/component-host': DynamicComponentHost,
}
