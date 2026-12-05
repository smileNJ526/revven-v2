/**
 * V2ItemPage — the permanent, linkable mounting surface for VFS items.
 *
 * Route: /v2/item/*  where the splat is the item's VFS path.
 *
 *   /v2/item/root/accounts/abc/revven-agent
 *     -> ItemRenderer path="/root/accounts/abc/revven-agent"
 *
 * The leading slash is stripped from the URL and re-added, because a route
 * splat can't hold a path that starts with "/". Everything after /v2/item/
 * is the VFS path verbatim — no encoding, no id lookup. The URL *is* the
 * path, which is what makes an open shareable.
 *
 * "Open With" rides in a query param, since it's an override of the kernel's
 * default rather than part of the item's identity:
 *
 *   /v2/item/root/foo/bar?with=/root/system/views/text-editor
 *
 * This page knows nothing about item types. It hands the path to the kernel
 * and mounts whatever comes back. Adding a new view never touches this file.
 */
import { useCallback, type ReactElement } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'

import V2Layout from '@/components/v2/V2Layout'
import { ItemRenderer } from '@/shell'

/** Build the /v2/item URL for a VFS path. Use this instead of hand-joining. */
export function itemRoute(vfsPath: string, openWith?: string): string {
  const trimmed = vfsPath.replace(/^\/+/, '')
  const base = `/v2/item/${trimmed}`
  return openWith ? `${base}?with=${encodeURIComponent(openWith)}` : base
}

export default function V2ItemPage(): ReactElement {
  const params = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()

  // react-router puts the splat under the "*" key.
  const splat = params['*'] ?? ''
  const vfsPath = splat ? `/${splat.replace(/^\/+/, '')}` : ''
  const openWith = search.get('with') ?? undefined

  // Child navigation replaces the current item rather than stacking, so the
  // browser back button behaves the way the URL implies it should.
  const handleOpenItem = useCallback(
    (childPath: string) => {
      navigate(itemRoute(childPath))
    },
    [navigate],
  )

  if (!vfsPath) {
    return (
      <V2Layout>
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-2">
          <p className="text-sm font-medium text-foreground">No item path</p>
          <p className="text-xs text-muted-foreground">
            This route needs a VFS path, e.g. /v2/item/root/system/views/chat
          </p>
        </div>
      </V2Layout>
    )
  }

  return (
    <V2Layout>
      <div className="flex min-h-[70vh] flex-col">
        <ItemRenderer
          key={vfsPath}
          path={vfsPath}
          openWith={openWith}
          onOpenItem={handleOpenItem}
        />
      </div>
    </V2Layout>
  )
}
