/**
 * RevvenChatView — adapter between the Open Envelope and RevsFsaosChat.
 *
 * The kernel routes chat items to canonical /root/system/views/chat. Compass
 * answers that with ChannelView; Revven answers it with RevsFsaosChat. Same
 * UUID, same kernel directive, different implementation.
 *
 * RevsFsaosChat has its own prop shape and is not envelope-aware, so this
 * file exists to translate. It is the only place that knows about both.
 *
 * ── Known limitation (read before extending) ───────────────────────────
 * RevsFsaosChat selects its own channel via pickChannel() — it always lands
 * on `revven-agent` regardless of which channel item the kernel opened. So
 * opening channel A and channel B currently render the same conversation.
 * That's correct while revven-agent is the user's only channel in this app,
 * and wrong the moment it isn't. Fixing it means teaching RevsFsaosChat to
 * accept a channel path; do that before adding a second channel, not after.
 *
 * What this adapter does handle: opening a *message* item resumes that
 * thread rather than starting a new one.
 */
import { type ReactElement } from 'react'
import type { OpenEnvelope } from '@ai4b-team/fsaos-gateway-sdk'
import { RevsFsaosChat } from '@/components/v2/revs/RevsFsaosChat'

interface RevvenChatViewProps {
  envelope: OpenEnvelope
  /** Escape hatch: force a thread root regardless of the envelope. */
  threadRootId?: string | null
  threadRootText?: string
}

/**
 * Pull the thread root out of the envelope.
 *
 * A message item is a thread root -> resume it. A channel item (or anything
 * else) -> null, which starts a fresh thread.
 */
function threadRootFromEnvelope(envelope: OpenEnvelope): {
  rootId: string | null
  rootText: string | undefined
} {
  if (envelope.item_type !== 'message') return { rootId: null, rootText: undefined }

  const content = envelope.content as Record<string, unknown> | null | undefined
  const text = typeof content?.message === 'string' ? content.message : undefined

  return { rootId: envelope.item_id ?? null, rootText: text }
}

export function RevvenChatView({
  envelope,
  threadRootId,
  threadRootText,
}: RevvenChatViewProps): ReactElement {
  const derived = threadRootFromEnvelope(envelope)

  // Explicit passthrough wins over anything derived from the envelope — the
  // mounting surface knows things the envelope doesn't.
  const rootId = threadRootId !== undefined ? threadRootId : derived.rootId
  const rootText = threadRootText ?? derived.rootText

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <RevsFsaosChat threadRootId={rootId} threadRootText={rootText} />
    </div>
  )
}
