/**
 * shell/ — Revven's FSAOS client shell.
 *
 * Everything needed to render a VFS item by path. Two mounting surfaces:
 *
 *   permanent / linkable  -> pages/V2ItemPage.tsx  (route /v2/item/*)
 *   ephemeral / preview   -> ItemDialogProvider + useItemDialog()
 *
 * Both are thin wrappers around the same ItemRenderer call.
 *
 * ItemRenderer, DynamicComponentHost and runtime-cache are shared machinery
 * ported from Compass — keep them in sync. path-to-component.ts and
 * native-component-uuids.json are Revven's own and are meant to diverge.
 */
export { ItemRenderer } from './ItemRenderer'
export { DynamicComponentHost } from './DynamicComponentHost'
export { ItemDialogProvider, useItemDialog } from './ItemDialog'
export { RUNTIME_CACHE, isComponentAvailable, getComponent } from './runtime-cache'
export { PATH_TO_COMPONENT } from './path-to-component'
export { RevvenItemDetail } from './views/RevvenItemDetail'
export { RevvenChatView } from './views/RevvenChatView'
