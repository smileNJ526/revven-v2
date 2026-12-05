/**
 * ItemDialog — the ephemeral mounting surface for VFS items.
 *
 * Same contract as V2ItemPage, no URL. For previewing an item from inside an
 * existing page without navigating away — a result in header search, an
 * attachment in a chat message, a row in a table.
 *
 * Usage: mount <ItemDialogProvider> once high in the tree (inside the
 * QueryClientProvider, since ItemRenderer's useOpen needs it), then anywhere
 * below it:
 *
 *   const { openItem } = useItemDialog()
 *   openItem('/root/accounts/abc/files/deck.pptx')
 *
 * Child navigation stays inside the dialog — clicking through to a child
 * item swaps the dialog's contents rather than dumping the user onto a route.
 * If a preview should become permanent, link to itemRoute() instead.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ItemRenderer } from '@/shell'

interface OpenItemOptions {
  /** VFS path of a preferred opener; validated by the kernel. */
  openWith?: string
  /** Props forwarded to the resolved view (see buildNativeProps). */
  passthrough?: Record<string, unknown>
  /** Dialog header text. Defaults to the path. */
  title?: string
}

interface ItemDialogState extends OpenItemOptions {
  path: string
}

interface ItemDialogContextValue {
  openItem: (path: string, options?: OpenItemOptions) => void
  closeItem: () => void
  /** The item currently open in the dialog, or null. */
  current: ItemDialogState | null
}

const ItemDialogContext = createContext<ItemDialogContextValue | null>(null)

/**
 * Access the item dialog. Throws if used outside the provider — a loud
 * failure at mount beats a silent no-op click in production.
 */
export function useItemDialog(): ItemDialogContextValue {
  const ctx = useContext(ItemDialogContext)
  if (!ctx) throw new Error('useItemDialog must be used inside <ItemDialogProvider>')
  return ctx
}

export function ItemDialogProvider({ children }: { children: ReactNode }): ReactElement {
  const [state, setState] = useState<ItemDialogState | null>(null)

  const openItem = useCallback((path: string, options?: OpenItemOptions) => {
    setState({ path, ...(options ?? {}) })
  }, [])

  const closeItem = useCallback(() => setState(null), [])

  // Child clicks swap the dialog's item in place — the preview stays a
  // preview instead of becoming navigation.
  const handleOpenItem = useCallback((childPath: string) => {
    setState((prev) => (prev ? { path: childPath } : { path: childPath }))
  }, [])

  const value = useMemo<ItemDialogContextValue>(
    () => ({ openItem, closeItem, current: state }),
    [openItem, closeItem, state],
  )

  return (
    <ItemDialogContext.Provider value={value}>
      {children}
      <Dialog open={state != null} onOpenChange={(open) => !open && closeItem()}>
        <DialogContent className="flex h-[85vh] max-w-4xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="shrink-0 border-b border-border px-5 py-3">
            <DialogTitle className="truncate text-sm font-medium">
              {state?.title ?? state?.path ?? 'Item'}
            </DialogTitle>
          </DialogHeader>
          {state && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <ItemRenderer
                key={state.path}
                path={state.path}
                openWith={state.openWith}
                onOpenItem={handleOpenItem}
                passthrough={{ ...(state.passthrough ?? {}), onClose: closeItem }}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </ItemDialogContext.Provider>
  )
}
