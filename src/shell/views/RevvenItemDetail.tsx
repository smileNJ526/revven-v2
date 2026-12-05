/**
 * RevvenItemDetail — the client's terminal fallback view.
 *
 * Mounted whenever the resolver can't hand an item to a real view:
 *   - the kernel returned no view_component_id (no CCM opener for this type)
 *   - the component is client-hosted but bundled in a different client
 *   - a system-hosted bundle resolved to nothing
 *
 * It is deliberately a debug surface, not a product surface. It renders what
 * the kernel actually said about the item so an unrouted item is diagnosable
 * on sight — which canonical it asked for, which host, which framework. When
 * a type starts falling back unexpectedly, the answer is on this screen.
 *
 * Every client needs one of these. Compass's is ItemDetailView.
 */
import { type ReactElement } from 'react'
import { FileQuestion } from 'lucide-react'
import type { OpenEnvelope } from '@ai4b-team/fsaos-gateway-sdk'

interface RevvenItemDetailProps {
  envelope: OpenEnvelope
  onOpenItem?: (path: string) => void
}

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string
  value?: string | null
  mono?: boolean
}): ReactElement {
  return (
    <div className="flex items-start gap-3 py-1.5">
      <span className="w-32 shrink-0 text-xs text-muted-foreground">{label}</span>
      <span
        className={`min-w-0 flex-1 break-all text-xs text-foreground ${mono ? 'font-mono' : ''}`}
      >
        {value ?? '(none)'}
      </span>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }): ReactElement {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  )
}

export function RevvenItemDetail({ envelope, onOpenItem }: RevvenItemDetailProps): ReactElement {
  const { render, compatible_components } = envelope

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-background p-5">
      <header className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
          <FileQuestion size={20} />
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-base font-medium text-foreground">
            {envelope.item_name ?? 'Untitled item'}
          </h2>
          <p className="truncate font-mono text-xs text-muted-foreground">{envelope.item_path}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            No Revven view is bound to this item — showing kernel detail.
          </p>
        </div>
      </header>

      <Section title="Item">
        <DetailRow label="ID" value={envelope.item_id} mono />
        <DetailRow label="Path" value={envelope.item_path} mono />
        <DetailRow label="Name" value={envelope.item_name} />
        <DetailRow label="Type" value={envelope.item_type} />
      </Section>

      {render && (
        <Section title="Render directive">
          <DetailRow label="Mode" value={render.render_mode} />
          <DetailRow label="Component ID" value={render.view_component_id} mono />
          <DetailRow label="Component Path" value={render.view_component_path} mono />
          <DetailRow label="Framework" value={render.framework} />
          <DetailRow label="Host" value={render.host} />
        </Section>
      )}

      {compatible_components && compatible_components.length > 0 && (
        <Section title="Compatible openers">
          <ul className="space-y-1">
            {compatible_components.map((c) => (
              <li key={c.component_id}>
                <button
                  type="button"
                  disabled={!onOpenItem}
                  onClick={() => onOpenItem?.(envelope.item_path ?? '')}
                  className="w-full truncate rounded-lg px-2 py-1 text-left font-mono text-xs text-foreground hover:bg-muted disabled:cursor-default disabled:hover:bg-transparent"
                >
                  {c.path}
                  <span className="ml-2 text-muted-foreground">({c.host})</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {envelope.content != null && (
        <Section title="Content">
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-muted-foreground">
            {JSON.stringify(envelope.content, null, 2)}
          </pre>
        </Section>
      )}
    </div>
  )
}
