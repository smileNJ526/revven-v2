# Railway Backend: Return assistantMessageId in Done Event

## Problem

When the AI response finishes, the frontend assigns a temporary `done-*` ID to the assistant message. The real database UUID only arrives when the frontend re-fetches messages from the DB (1.5–5 seconds later). During that gap, clicking "Remember" on a message fails because the temporary ID doesn't exist in the `messages` table (foreign key constraint on `remembered_messages`/`chat_memory`).

## Solution

Include the assistant message's database UUID in the SSE `done` event so the frontend can use the real ID immediately.

## What to Change

In the Railway worker that handles chat completion (`chat-completion-worker` or equivalent), after saving the assistant message to the `messages` table, include the saved message's `id` in the SSE `done` event payload.

### Current done event format:

```json
{
  "status": "done",
  "full_response": "The AI's complete response text..."
}
```

### New done event format:

```json
{
  "status": "done",
  "full_response": "The AI's complete response text...",
  "assistantMessageId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
}
```

### Implementation steps:

1. In the worker function, after the AI response is complete and saved to the `messages` table via Supabase insert, capture the returned row's `id`
2. Include that `id` as `assistantMessageId` in the SSE `done` event data

### Example (pseudocode):

```javascript
// After AI completes, save to messages table
const { data: savedMessage, error } = await supabase
  .from('messages')
  .insert({
    conversation_id: conversationId,
    role: 'assistant',
    content: fullResponse,
    // ... other fields
  })
  .select('id')
  .single();

// Emit done event WITH the message ID
emitSSE('done', {
  status: 'done',
  full_response: fullResponse,
  assistantMessageId: savedMessage?.id || null
});
```

## Frontend (Already Done)

The frontend changes are already implemented:
- `useChatStream.ts`: Reads `data.assistantMessageId` from the `done` SSE event and swaps the temp ID immediately
- `ChatMessage.tsx`: Shows "Message is still saving — please try again in a moment" for `done-*` prefix IDs (fallback if Railway hasn't been updated yet)
- If `assistantMessageId` is present in the done event, the message gets its real ID instantly with no delay
- If not present (Railway not yet updated), falls back to re-fetching messages from DB after 1.5 seconds
