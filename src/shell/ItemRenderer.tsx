/**
 * ItemRenderer — kernel-driven component resolver.
 *
 * The single entry point for rendering any VFS item through the CCM
 * (Component-Content Mapping) pipeline. When Revven needs to display an item,
 * it mounts ItemRenderer with the item's VFS path and nothing else.
 *
 * Resolution algorithm:
 *
 *   1. useOpen(path) -> kernel returns the Open Envelope.
 *   2. Framework gate: non-React components are refused.
 *   3. "Open With": if specified, validate against the kernel's
 *      compatible_components list; only mount if the kernel authorized it.
 *   4. Default resolution:
 *      a. view_component_id null -> no CCM opener -> detail fallback.
 *      b. RUNTIME_CACHE lookup by UUID:
 *         - HIT                -> mount the cached component.
 *         - MISS + host:client -> belongs to another client -> fallback.
 *         - MISS + host:system -> load remote bundle via DynamicComponentHost.
 *
 * The kernel is the authority. This component never decides what opens what —
 * it executes the kernel's render directive. Code executes declarations.
 *
 * Ported from Compass. The only Revven-specific parts are buildNativeProps
 * and the Tailwind tokens in the render states.
 */
import { useMemo, type ReactElement } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useOpen, type OpenEnvelope, type ComponentOpener } from '@ai4b-team/fsaos-gateway-sdk'
import { RUNTIME_CACHE } from '@/shell/runtime-cache'
import { PATH_TO_COMPONENT } from '@/shell/path-to-component'
import { RevvenItemDetail } from '@/shell/views/RevvenItemDetail'
import { DynamicComponentHost } from '@/shell/DynamicComponentHost'

/* ── Types ──────────────────────────────────────────────────────────── */

interface ItemRendererProps {
  /** VFS path of the item to open */
  path: string
  /**
   * "Open With" — VFS path of the preferred opener component. Validated
   * against the kernel's compatible_components list; falls back to the
   * default resolution if the kernel didn't authorize it.
   */
  openWith?: string
  /** Callback when the user clicks a child / related item */
  onOpenItem?: (path: string) => void
  /**
   * Passthrough props from the mounting surface (route, dialog, tab).
   * Forwarded directly to the resolved component and spread last, so the
   * surface can override any derived prop.
   */
  passthrough?: Record<string, unknown>
}

/* ── Resolved state types ───────────────────────────────────────────── */

type Resolved =
  | { type: 'loading' }
  | { type: 'error'; message: string }
  | { type: 'null-component'; envelope: OpenEnvelope }
  | { type: 'unsupported-framework'; framework: string; envelope: OpenEnvelope }
  | { type: 'cache-hit'; Component: React.ComponentType<any>; envelope: OpenEnvelope }
  | { type: 'remote-load'; componentPath: string; envelope: OpenEnvelope }
  | { type: 'fallback'; reason: string; envelope: OpenEnvelope }

/* ── Host discrimination ───────────────────────────────────────────── */

/**
 * The SDK documents `host` as "client" | "remote"; the Compass port used
 * "system" for the same concept. Accept both so the resolver keeps working
 * whichever token the kernel emits.
 */
export function isRemoteHost(host: string | null | undefined): boolean {
  return host === 'remote' || host === 'system'
}

/* ── Props adapter ─────────────────────────────────────────────────── */

/**
 * Build the props object handed to a native (client-hosted) component.
 *
 * Revven's own convention — deliberately narrower than Compass's. Every
 * native view gets the envelope and a navigation callback; anything a
 * specific view needs beyond that comes through `passthrough` from the
 * mounting surface, not from guesses made here.
 *
 *   envelope    — the full Open Envelope (always)
 *   item        — alias for envelope (system-hosted components expect `item`)
 *   itemPath    — convenience accessor, same as envelope.item_path
 *   onOpenItem  — child navigation callback
 */
function buildNativeProps(
  envelope: OpenEnvelope,
  onOpenItem?: (path: string) => void,
  passthrough?: Record<string, unknown>,
): Record<string, unknown> {
  return {
    envelope,
    item: envelope,
    itemPath: envelope.item_path ?? '',
    onOpenItem,
    ...(passthrough ?? {}),
  }
}

/* ── Component ──────────────────────────────────────────────────────── */

export function ItemRenderer({ path, openWith, onOpenItem, passthrough }: ItemRendererProps): ReactElement {
  // Step 1: kernel_open_item via the SDK
  const { data: envelope, isLoading, error } = useOpen(path)

  // Steps 2-4: resolve a component from the envelope
  const resolved: Resolved = useMemo((): Resolved => {
    if (error) return { type: 'error', message: (error as Error).message ?? 'Unknown error' }
    if (isLoading || !envelope) return { type: 'loading' }
    if (!envelope.render) return { type: 'null-component', envelope }

    const { render, compatible_components } = envelope

    // Framework gate
    if (render.framework && render.framework !== 'react') {
      return { type: 'unsupported-framework', framework: render.framework, envelope }
    }

    // ── "Open With" resolution ────────────────────────────────────────
    if (openWith) {
      if (compatible_components?.length) {
        const preferred: ComponentOpener | undefined = compatible_components.find(
          (c) => c.path === openWith
        )
        if (preferred) {
          const Cached = RUNTIME_CACHE.get(preferred.component_id)
          if (Cached) {
            return { type: 'cache-hit', Component: Cached, envelope }
          }
          if (isRemoteHost(preferred.host) && preferred.path) {
            return { type: 'remote-load', componentPath: preferred.path, envelope }
          }
        }
      }

      // Local escape hatch: the user explicitly asked for this opener and we
      // have it bundled, even if the kernel hasn't registered it yet. Lets a
      // new Revven view be developed before its canonical exists on the VFS.
      const LocalComponent = PATH_TO_COMPONENT[openWith]
      if (LocalComponent) {
        return { type: 'cache-hit', Component: LocalComponent, envelope }
      }
    }

    // ── Default resolution ────────────────────────────────────────────
    if (!render.view_component_id) {
      return { type: 'null-component', envelope }
    }

    const Cached = RUNTIME_CACHE.get(render.view_component_id)
    if (Cached) {
      return { type: 'cache-hit', Component: Cached, envelope }
    }

    if (isRemoteHost(render.host) && render.view_component_path) {
      return { type: 'remote-load', componentPath: render.view_component_path, envelope }
    }

    if (render.host === 'client') {
      // Client-hosted but not bundled here — this one belongs to Compass (or
      // another client). Expected, not an error.
      return {
        type: 'fallback',
        reason: `Client-hosted component ${render.view_component_id} is not bundled in Revven.`,
        envelope,
      }
    }

    return { type: 'null-component', envelope }
  }, [envelope, isLoading, error, openWith])

  // ── Render ──────────────────────────────────────────────────────────
  switch (resolved.type) {
    case 'loading':
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-background">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Opening…</p>
        </div>
      )

    case 'error':
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-background px-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle size={20} />
          </span>
          <p className="text-sm font-medium text-foreground">Failed to open item</p>
          <p className="max-w-md text-center text-xs text-muted-foreground">{resolved.message}</p>
          <p className="font-mono text-xs text-muted-foreground/70">{path}</p>
        </div>
      )

    case 'unsupported-framework':
      return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-2xl bg-background px-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-500/10 text-amber-500">
            <AlertTriangle size={20} />
          </span>
          <p className="text-sm font-medium text-foreground">Unsupported framework</p>
          <p className="text-xs text-muted-foreground">
            This component requires <code className="font-mono">{resolved.framework}</code> but this
            client only supports React.
          </p>
        </div>
      )

    case 'null-component':
      return <RevvenItemDetail envelope={resolved.envelope} onOpenItem={onOpenItem} />

    case 'fallback':
      return <RevvenItemDetail envelope={resolved.envelope} onOpenItem={onOpenItem} />

    case 'cache-hit': {
      const { Component, envelope: env } = resolved
      const nativeProps = buildNativeProps(env, onOpenItem, passthrough)
      return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <Component {...nativeProps} />
        </div>
      )
    }

    case 'remote-load':
      return <DynamicComponentHost path={resolved.componentPath} envelope={resolved.envelope} />

    default:
      return <RevvenItemDetail envelope={(resolved as any).envelope} onOpenItem={onOpenItem} />
  }
}
