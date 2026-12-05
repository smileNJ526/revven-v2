/**
 * DynamicComponentHost — loads and mounts system-hosted (remote) components.
 *
 * When the kernel resolves an opener with host:"system", ItemRenderer
 * delegates here. The SDK's useComponent hook fetches the IIFE bundle from
 * the edge CDN, evaluates it, and returns the React component.
 *
 * Revven's edge base is already configured — bootFsaos() sets
 * window.__FSAOS_CONFIG__.edgeBaseUrl to the dispatch worker, which is what
 * useComponent reads. No extra wiring needed.
 *
 * Bundle resolution:
 *   The bundle lives at the ITEM's VFS path, not the opener's. The opener is
 *   the renderer; the item is the thing being rendered.
 *   useComponent fetches {edgeBaseUrl}/{itemPath}/__bundle.js
 */
import { type ReactElement } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useComponent, type OpenEnvelope } from '@ai4b-team/fsaos-gateway-sdk'
import { RevvenItemDetail } from '@/shell/views/RevvenItemDetail'

interface DynamicComponentHostProps {
  /**
   * VFS path hint — the opener's path when called from ItemRenderer's
   * remote-load case. The actual bundle path always comes from
   * envelope.item_path; this is only a last-resort fallback.
   */
  path?: string
  /** The full Open Envelope for the item being rendered */
  envelope: OpenEnvelope
}

export function DynamicComponentHost({ path, envelope }: DynamicComponentHostProps): ReactElement {
  const bundlePath = envelope.item_path ?? path ?? ''
  const { Component, loading, error } = useComponent(bundlePath)

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-background">
        <Loader2 size={20} className="animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Loading component…</p>
        <p className="font-mono text-xs text-muted-foreground/70">{bundlePath}</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-background px-6">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <AlertTriangle size={20} />
        </span>
        <p className="text-sm font-medium text-foreground">Failed to load component</p>
        <p className="max-w-md text-center text-xs text-muted-foreground">{error.message}</p>
        <p className="font-mono text-xs text-muted-foreground/70">{bundlePath}</p>
      </div>
    )
  }

  if (!Component) {
    return <RevvenItemDetail envelope={envelope} />
  }

  // System-hosted FSAOS components take the envelope as `item` by convention.
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
      <Component item={envelope} />
    </div>
  )
}
