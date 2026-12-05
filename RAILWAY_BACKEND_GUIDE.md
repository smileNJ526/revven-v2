# Revven Chat Backend — Railway Migration Guide

This document contains everything needed to build the Express.js backend that replaces the Supabase Edge Functions for the AI chat system. Copy this file into your Express.js Replit project and use it as the build spec.

---

## Architecture Overview

```
┌─────────────────────┐       ┌──────────────────────────┐       ┌────────────────┐
│   Frontend (Replit)  │──────▶│  Express Backend (Railway)│──────▶│  AI Providers  │
│   React + Vite       │ SSE   │  Node.js                  │stream │  OpenAI        │
│                      │◀──────│                           │◀──────│  Anthropic     │
│                      │       │                           │       │  X.ai (Grok)   │
│                      │       │                           │       │  OpenRouter     │
└─────────────────────┘       └──────────┬───────────────┘       └────────────────┘
                                         │
                                         │ read/write
                                         ▼
                              ┌──────────────────────┐
                              │  Supabase (unchanged) │
                              │  Auth, DB, Storage    │
                              └──────────────────────┘
```

**What moves to Railway:** The 4 chat edge functions (init, worker, status, title)
**What stays on Supabase:** Auth, database, storage, all other edge functions

---

## Environment Variables Required

Set these in Railway's dashboard under your service settings:

```env
# Supabase connection (your existing project)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# AI Provider API Keys
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
XAI_API_KEY=xai-...
OPENROUTER_API_KEY=sk-or-...
FAL_API_KEY=...

# Server config
PORT=8080
CORS_ORIGIN=*
```

---

## Package Dependencies

```json
{
  "dependencies": {
    "express": "^4.21.0",
    "cors": "^2.8.5",
    "@supabase/supabase-js": "^2.58.0",
    "dotenv": "^16.4.5"
  }
}
```

No AI SDKs needed — all AI calls use raw `fetch` to their REST APIs. This keeps dependencies minimal and gives full control over streaming.

---

## Project Structure

```
/
├── server.js              # Express app entry point
├── routes/
│   ├── chat-init.js       # POST /api/chat/init
│   ├── chat-status.js     # POST /api/chat/status
├── services/
│   ├── chat-worker.js     # Internal worker (called by init, not exposed to frontend)
│   ├── ai-completion.js   # Unified AI streaming (OpenAI, Anthropic, Grok, OpenRouter)
│   ├── title-generator.js # Title generation after first message
│   └── usage-tracking.js  # Token usage logging
├── middleware/
│   └── auth.js            # Supabase JWT verification middleware
├── package.json
├── .env
└── .gitignore
```

---

## Authentication

The Railway backend uses **JWT-only authentication** via Supabase tokens. No separate API key is needed.

The frontend sends the user's Supabase session token in every request:
```
Authorization: Bearer <supabase-access-token>
```

The backend verifies this token by calling `supabase.auth.getUser(token)`. This confirms:
- The user is authenticated (valid, non-expired session)
- The user's identity (user ID for RLS and ownership checks)

No `x-api-key` header is used — the JWT is the sole authentication mechanism, matching how Supabase Edge Functions authenticate.

## API Endpoints

The frontend calls these Railway URLs:
- `{RAILWAY_URL}/api/chat/init` — Create a job and trigger the worker (POST)
- `{RAILWAY_URL}/api/chat/stream/:jobId` — SSE streaming of real-time AI response chunks (GET, primary)
- `{RAILWAY_URL}/api/chat/status` — Poll job status (POST, recovery fallback)

The worker and title functions are internal only (server calls them in-process, no HTTP needed).

### Frontend Change Required

In the frontend `src/hooks/useChatStream.ts`, lines 428-429 need to change:

```typescript
// BEFORE (Supabase Edge Functions)
const INIT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-completion-init-v2`;
const STATUS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-completion-status`;

// AFTER (Railway Backend)
const INIT_URL = `${import.meta.env.VITE_CHAT_API_URL}/api/chat/init`;
const STATUS_URL = `${import.meta.env.VITE_CHAT_API_URL}/api/chat/status`;
```

Add `VITE_CHAT_API_URL` to the frontend's environment variables pointing to your Railway deployment URL (e.g. `https://your-app.up.railway.app`).

---

## Endpoint 1: POST /api/chat/init

This is the entry point called by the frontend. It validates auth, saves the user's message, creates a job, and triggers the worker.

### Request

```
POST /api/chat/init
Authorization: Bearer <supabase-access-token>
Content-Type: application/json
```

```json
{
  "messages": [
    { "role": "user", "content": "Hello" }
  ],
  "model": "gpt-5.2",
  "conversationId": "uuid-of-conversation",
  "memories": [],
  "isFirstMessage": true,
  "metadata": {},
  "userMessageContent": "Hello",
  "userMessageImages": [],
  "userMessageAttachments": []
}
```

### Field Details

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `messages` | array | Yes | Conversation history in OpenAI format. Each has `role` ("user"/"assistant") and `content` (string or multimodal array). Last 20 messages, trimmed to ~200K chars by the frontend. |
| `model` | string | Yes | Model identifier. See Model Mapping section below. |
| `conversationId` | string (UUID) | Yes | The conversation this message belongs to. Frontend pre-generates this ID. |
| `memories` | array | No | Relevant past conversation summaries from vector search. Each has `summary`, `conversation_context`, `similarity`. |
| `isFirstMessage` | boolean | No | If true, worker generates a title after AI responds. Default false. |
| `metadata` | object | No | Additional metadata to store with the job. |
| `userMessageContent` | string | No | The raw user message text to save to the `messages` table. |
| `userMessageImages` | array | No | Images to store with the user message. Each has `name`, `url`, `path`. |
| `userMessageAttachments` | array | No | File attachments. Each has `name`, `path`. |

### Logic Flow

1. **Verify auth** — Extract Bearer token, call `supabase.auth.getUser(token)` to verify
2. **Validate inputs** — Check that `messages` is a non-empty array, `model` and `conversationId` are present
3. **Save user message** — If `userMessageContent` or images/attachments provided, insert into `messages` table:
   ```sql
   INSERT INTO messages (conversation_id, role, content, images)
   VALUES ($conversationId, 'user', $userMessageContent, $userMessageImages)
   RETURNING id
   ```
   - If attachments provided, update the saved message:
   ```sql
   UPDATE messages SET attachments = $userMessageAttachments WHERE id = $savedMessageId
   ```
4. **Create job** — Insert into `chat_jobs` table:
   ```sql
   INSERT INTO chat_jobs (user_id, conversation_id, status, model, messages, memories, metadata)
   VALUES ($userId, $conversationId, 'queued', $model, $messages, $memories, $metadata)
   RETURNING id
   ```
   - `metadata` should include: `{ isFirstMessage, created_from: 'railway-chat-init', user_agent, userMessageId }`
5. **Trigger worker** — Fire-and-forget (do NOT await):
   ```javascript
   processJob(jobId).catch(err => console.error('Worker error (non-fatal):', err));
   ```
6. **Return response** immediately:
   ```json
   {
     "success": true,
     "jobId": "uuid-of-job",
     "userMessageId": "uuid-of-saved-message",
     "status": "queued"
   }
   ```

### Auth Verification Pattern

```javascript
const { createClient } = require('@supabase/supabase-js');

function createAuthenticatedClient(authHeader) {
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY,
    { global: { headers: { Authorization: authHeader } } }
  );
}

async function verifyUser(authHeader) {
  if (!authHeader) throw new Error('Authorization required');
  const supabase = createAuthenticatedClient(authHeader);
  const token = authHeader.replace('Bearer ', '');
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) throw new Error('Invalid authentication');
  return { user, supabase };
}
```

### Error Responses

| Status | When |
|--------|------|
| 400 | Missing messages, model, or conversationId |
| 401 | Missing/invalid auth token |
| 500 | Failed to save message or create job |

---

## Endpoint 2: POST /api/chat/status

The frontend polls this every 1.5 seconds to get job progress. This is lightweight — just a DB read.

### Request

```
POST /api/chat/status
Authorization: Bearer <supabase-access-token>
Content-Type: application/json
```

```json
{
  "jobId": "uuid-of-job"
}
```

### Success Response

```json
{
  "jobId": "uuid",
  "status": "processing",
  "partial_response": "Here is what I think about...",
  "progress_percent": 45,
  "elapsed_seconds": 12,
  "model": "gpt-5.2",
  "created_at": "2026-02-20T...",
  "started_at": "2026-02-20T...",
  "full_response": null,
  "error_message": null,
  "completed_at": null
}
```

### Status Values

| Status | Meaning | Frontend behavior |
|--------|---------|-------------------|
| `queued` | Job created, worker hasn't started yet | Keep polling |
| `processing` | Worker is actively streaming from AI | Keep polling, show partial_response |
| `completed` | AI finished, full_response available | Stop polling, display final message |
| `failed` | Something went wrong | Stop polling, show error_message |
| `timeout` | Worker hit max time (partial response may exist) | Stop polling, show partial or error |

### Logic Flow

1. **Verify auth** — same as init
2. **Validate** — Check jobId is present
3. **Fetch job** — Query `chat_jobs` table using the user's authenticated client (RLS ensures they can only see their own jobs):
   ```sql
   SELECT * FROM chat_jobs WHERE id = $jobId
   ```
4. **Auto-recover stuck jobs** (use service role client for updates):
   - If `status = 'processing'` AND `started_at` older than **10 minutes**:
     - If `partial_response` exists → mark as `completed` with `full_response = partial_response`
     - If no partial → mark as `failed` with message "Worker timed out without generating a response. Please try again."
   - If `status = 'queued'` AND `created_at` older than **5 minutes**:
     - Mark as `failed` with message "Request failed to start processing. Please try again."
5. **Calculate progress percent:**
   ```javascript
   let progressPercent = 0;
   if (status === 'queued') progressPercent = 5;
   else if (status === 'processing') {
     const partialLen = (partial_response || '').length;
     progressPercent = Math.min(95, 10 + Math.floor((partialLen / 8000) * 85));
   }
   else if (status === 'completed') progressPercent = 100;
   else if (status === 'failed' || status === 'timeout') progressPercent = 100;
   ```
6. **Calculate elapsed time:**
   ```javascript
   const elapsedMs = Date.now() - new Date(job.created_at).getTime();
   const elapsedSeconds = Math.floor(elapsedMs / 1000);
   ```
7. **Build response** — Include:
   - Always: `jobId`, `status`, `partial_response`, `progress_percent`, `elapsed_seconds`, `model`, `created_at`
   - If completed: `full_response`
   - If failed/timeout: `error_message`
   - If started: `started_at`
   - If finished: `completed_at`

### Service Role Client for Stuck Job Recovery

The status endpoint needs two Supabase clients:
- **User client** (with auth header) — for fetching the job (respects RLS)
- **Admin client** (service role key) — for updating stuck jobs (bypasses RLS)

```javascript
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);
```

---

## Endpoint 3: GET /api/chat/stream/:jobId (SSE Streaming)

This endpoint provides real-time Server-Sent Events (SSE) streaming of AI responses directly to the frontend. It replaces the 1.5s polling loop with instant character-by-character delivery. The existing job/polling system (`/api/chat/init` + `/api/chat/status`) remains as a recovery fallback for page reloads or disconnections.

### Why SSE Instead of Polling

- **Polling**: Frontend calls `/api/chat/status` every 1.5s → 1.5s max latency per chunk
- **SSE**: Railway pushes each chunk instantly as it arrives from the AI provider → zero latency

### Request

```
GET /api/chat/stream/:jobId
Authorization: Bearer <supabase-access-token>
```

No request body — the jobId is in the URL path. The frontend opens this connection right after `/api/chat/init` returns a jobId.

### SSE Event Format

The endpoint sends these event types:

```
event: chunk
data: {"text": "Hello"}

event: chunk
data: {"text": " world"}

event: thinking
data: {"text": "<thinking block content>"}

event: search
data: {"text": "Searching for: \"query\"\\n\\n**Search Results:**\\n..."}

event: status
data: {"status": "processing", "progress_percent": 45}

event: done
data: {"status": "completed", "full_response": "Hello world", "elapsed_seconds": 12}

event: error_event
data: {"error": "Rate limit exceeded", "status": "failed"}
```

### Event Types

| Event | When | Frontend Action |
|-------|------|-----------------|
| `chunk` | Each text chunk from the AI provider | Append to displayed message |
| `thinking` | Claude extended thinking content | Show in thinking indicator |
| `search` | Web search results (Opus + Search) | Display inline search results |
| `status` | Periodic progress updates (~every 3s) | Update progress bar |
| `done` | AI response complete | Stop listening, finalize message |
| `error_event` | Any error during processing | Show error, close connection |

**Important:** Use `error_event` (not `error`) as the SSE event name because `error` conflicts with the browser's native EventSource error event. The frontend listens with `eventSource.addEventListener('error_event', ...)`.

### Logic Flow

1. **Verify auth** — The browser's `EventSource` API cannot send custom headers, so the JWT token is passed as a query parameter. Extract it from `req.query.token`:
   ```javascript
   const token = req.query.token;
   if (!token) return res.status(401).json({ error: 'Token required' });
   const supabase = createAuthenticatedClient(`Bearer ${token}`);
   const { data: { user }, error } = await supabase.auth.getUser(token);
   if (error || !user) return res.status(401).json({ error: 'Invalid token' });
   ```
2. **Validate** — Check jobId exists and belongs to the authenticated user
3. **Set SSE headers**:
   ```javascript
   res.writeHead(200, {
     'Content-Type': 'text/event-stream',
     'Cache-Control': 'no-cache',
     'Connection': 'keep-alive',
     'X-Accel-Buffering': 'no',
   });
   ```
4. **Check job status**:
   - If `completed` → send `done` event with full_response, close
   - If `failed`/`timeout` → send `error` event, close
   - If `queued`/`processing` → subscribe to live chunks
5. **Subscribe to worker chunks** — The worker emits chunks through an in-memory event system (EventEmitter or similar). The SSE endpoint listens for chunks on this job's channel and forwards them:
   ```javascript
   const listener = (chunk) => {
     res.write(`event: chunk\ndata: ${JSON.stringify({ text: chunk })}\n\n`);
   };
   jobEmitter.on(`job:${jobId}:chunk`, listener);
   jobEmitter.on(`job:${jobId}:done`, (data) => {
     res.write(`event: done\ndata: ${JSON.stringify(data)}\n\n`);
     res.end();
   });
   jobEmitter.on(`job:${jobId}:error`, (data) => {
     res.write(`event: error_event\ndata: ${JSON.stringify(data)}\n\n`);
     res.end();
   });
   ```
6. **Heartbeat** — Send a comment every 15s to keep the connection alive:
   ```javascript
   const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15000);
   ```
7. **Cleanup on disconnect**:
   ```javascript
   req.on('close', () => {
     clearInterval(heartbeat);
     jobEmitter.removeListener(`job:${jobId}:chunk`, listener);
   });
   ```

### Worker Integration

The worker (`processJob`) needs to emit events in addition to saving to DB:

```javascript
const EventEmitter = require('events');
const jobEmitter = new EventEmitter();
jobEmitter.setMaxListeners(100);

async function processJob(jobId) {
  // ... existing logic ...

  for await (const chunk of stream) {
    fullResponse += chunk;

    // Emit chunk for SSE listeners (real-time delivery)
    jobEmitter.emit(`job:${jobId}:chunk`, chunk);

    // Still save partial to DB every 3s (for recovery on reconnect)
    if (Date.now() - lastSaveTime > PARTIAL_SAVE_INTERVAL_MS) {
      await supabaseAdmin.from('chat_jobs').update({ partial_response: fullResponse }).eq('id', jobId);
      lastSaveTime = Date.now();
    }
  }

  // On completion
  jobEmitter.emit(`job:${jobId}:done`, {
    status: 'completed',
    full_response: fullResponse,
    elapsed_seconds: Math.floor((Date.now() - startTime) / 1000),
  });

  // On error
  jobEmitter.emit(`job:${jobId}:error`, {
    error: error.message,
    status: 'failed',
  });
}
```

### Late Subscriber Handling

If the SSE connection opens after the worker has already started (e.g., slight delay), the endpoint should:
1. Read current `partial_response` from DB
2. Send it as an initial `chunk` event
3. Then subscribe to live chunks going forward

```javascript
if (job.status === 'processing' && job.partial_response) {
  res.write(`event: chunk\ndata: ${JSON.stringify({ text: job.partial_response })}\n\n`);
}
```

### Project Structure Update

Add the new route file:
```
routes/
├── chat-init.js       # POST /api/chat/init
├── chat-status.js     # POST /api/chat/status
└── chat-stream.js     # GET  /api/chat/stream/:jobId (SSE)
```

And register in server.js:
```javascript
const chatStreamRouter = require('./routes/chat-stream');
app.use('/api/chat', chatStreamRouter);
```

---

## Worker: processJob(jobId)

This is the core function. It is NOT an HTTP endpoint — it runs in-process, called by the init route. This is where the timeout advantage over Supabase Edge Functions lives.

### Key Constants

```javascript
const MAX_PROCESSING_TIME_MS = 480000;    // 8 minutes (can increase freely on Railway!)
const PARTIAL_SAVE_INTERVAL_MS = 3000;     // Save partial response to DB every 3 seconds
```

### Full Logic Flow

```javascript
async function processJob(jobId) {
  const supabaseAdmin = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  // 1. Fetch job
  const { data: job, error } = await supabaseAdmin
    .from('chat_jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (error || !job) {
    console.error('Job not found:', jobId);
    return;
  }

  // Skip if already picked up by another worker
  if (job.status !== 'queued') {
    console.log(`Job ${jobId} is already ${job.status}, skipping`);
    return;
  }

  // 2. Mark as processing
  await supabaseAdmin
    .from('chat_jobs')
    .update({ status: 'processing', started_at: new Date().toISOString() })
    .eq('id', jobId);

  let fullResponse = '';
  let lastSaveTime = Date.now();
  const startTime = Date.now();

  try {
    // 3. Call AI completion service
    // This returns an async iterator/stream of text chunks
    const stream = await callAICompletion(job.messages, job.model, job.memories);

    // 4. Process stream chunk by chunk
    for await (const chunk of stream) {
      // Check timeout
      if (Date.now() - startTime > MAX_PROCESSING_TIME_MS) {
        console.warn(`Job ${jobId} exceeded max processing time, saving partial`);

        // Save partial response as assistant message
        if (fullResponse.length > 0 && job.conversation_id) {
          await supabaseAdmin.from('messages').insert({
            conversation_id: job.conversation_id,
            role: 'assistant',
            content: fullResponse,
            images: [],
          });
        }

        await supabaseAdmin
          .from('chat_jobs')
          .update({
            status: 'timeout',
            partial_response: fullResponse,
            error_message: 'Generation timed out. Partial response saved.',
            completed_at: new Date().toISOString(),
          })
          .eq('id', jobId);
        return;
      }

      fullResponse += chunk;

      // Save partial every 3 seconds
      if (Date.now() - lastSaveTime > PARTIAL_SAVE_INTERVAL_MS && fullResponse.length > 0) {
        await supabaseAdmin
          .from('chat_jobs')
          .update({ partial_response: fullResponse })
          .eq('id', jobId);
        lastSaveTime = Date.now();
      }
    }

    // 5. Save assistant message to messages table
    if (fullResponse.length > 0 && job.conversation_id) {
      const { data: savedMsg } = await supabaseAdmin
        .from('messages')
        .insert({
          conversation_id: job.conversation_id,
          role: 'assistant',
          content: fullResponse,
          images: [],
        })
        .select('id')
        .single();

      console.log(`Assistant message saved: ${savedMsg?.id}`);
    }

    // 6. Update job as completed
    await supabaseAdmin
      .from('chat_jobs')
      .update({
        status: 'completed',
        partial_response: fullResponse,
        full_response: fullResponse,
        completed_at: new Date().toISOString(),
      })
      .eq('id', jobId);

    const processingTime = Date.now() - startTime;
    console.log(`Job ${jobId} completed in ${processingTime}ms, ${fullResponse.length} chars`);

    // 7. Generate title if first message
    if (job.metadata?.isFirstMessage) {
      await generateTitle(supabaseAdmin, job, fullResponse);
    }

  } catch (error) {
    console.error(`Job ${jobId} failed:`, error);

    await supabaseAdmin
      .from('chat_jobs')
      .update({
        status: 'failed',
        partial_response: fullResponse || '',
        error_message: error.message || 'Unknown error',
        completed_at: new Date().toISOString(),
      })
      .eq('id', jobId);
  }
}
```

---

## AI Completion Service

This service calls the correct AI provider based on the model name and returns an async iterator of text chunks. All providers stream SSE events.

### Model Routing

```javascript
function getProvider(model) {
  if (model.startsWith('claude')) return 'anthropic';
  if (model.startsWith('grok')) return 'xai';
  if (model.startsWith('gpt-')) return 'openai';
  if (model.includes('perplexity')) return 'openrouter';
  if (model.startsWith('gemini')) return 'openrouter';
  if (model.startsWith('fal-ai/')) return 'fal';
  return 'openai'; // fallback
}
```

### All Frontend Model Values

These are the model strings the frontend sends:

```
gpt-5.2
gpt-5
gpt-5-mini
grok-4-1-fast-reasoning
claude-sonnet-4.5
claude-opus-4-6
claude-opus-4-6-thinking
claude-opus-4-6-thinking-search
gemini-2.5-pro
gemini-3-pro-preview
perplexity/sonar-pro-search
fal-ai/nano-banana-pro
```

### Anthropic Model Name Mapping

Frontend names need mapping to actual Anthropic API model names:

```javascript
const ANTHROPIC_MODEL_MAP = {
  'claude-sonnet-4.5': 'claude-sonnet-4-5',
  'claude-sonnet-4-5': 'claude-sonnet-4-5',
  'claude-sonnet-4': 'claude-sonnet-4',
  'claude-opus-4': 'claude-opus-4',
  'claude-opus-4-6': 'claude-opus-4-6',
  'claude-opus-4-6-thinking': 'claude-opus-4-6',        // Same model, extended thinking enabled
  'claude-opus-4-6-thinking-search': 'claude-opus-4-6',  // Same model, thinking + web search
};
```

### System Prompt

Used for all non-title chat messages. Build it dynamically:

```javascript
function buildSystemPrompt(memories) {
  let systemContent = `You are Revven AI, a helpful and intelligent assistant.

When you receive information in <KNOWLEDGE_BASE_CONTEXT> tags, use it to answer questions accurately.

## Formatting Rules

Structure your responses for easy reading:

- Use **bold** for key terms and important points
- Use bullet points or numbered lists when presenting multiple items
- Separate ideas into distinct paragraphs with blank lines between them
- Use headers (## or ###) to organize longer responses into sections
- Keep paragraphs concise - aim for 2-4 sentences each

When listing items:

1. Put each item on its own line
2. Add a blank line before and after the list
3. Be specific and actionable

Always prioritize clarity and visual organization.`;

  // Add memories if available
  if (memories && memories.length > 0) {
    systemContent += '\n\nRELEVANT INFORMATION FROM PAST CONVERSATIONS:\n\n';
    memories.forEach(memory => {
      systemContent += `• ${memory.summary}\n  (${memory.conversation_context})\n\n`;
    });
    systemContent += 'Use this information naturally if relevant to the current question.\n';
  }

  return systemContent;
}
```

If a message in the `messages` array already has `role: 'system'`, use that content instead of the default system prompt above. The frontend sends custom system prompts in some cases.

### Message Truncation

Apply truncation before sending to the AI provider to prevent context overflow:

```javascript
const MAX_MESSAGE_CHARS = 600000;    // ~150K tokens, per single message
const MAX_TOTAL_CHARS = 800000;      // ~200K tokens, total conversation

function truncateMessages(messages) {
  let totalChars = 0;
  return messages.map(msg => {
    if (typeof msg.content === 'string') {
      if (totalChars + msg.content.length > MAX_TOTAL_CHARS) {
        const remaining = Math.max(0, MAX_TOTAL_CHARS - totalChars);
        const truncated = msg.content.substring(0, Math.min(remaining, MAX_MESSAGE_CHARS));
        totalChars += truncated.length;
        return { ...msg, content: truncated + '\n\n[Content truncated]' };
      }
      if (msg.content.length > MAX_MESSAGE_CHARS) {
        const truncated = msg.content.substring(0, MAX_MESSAGE_CHARS);
        totalChars += truncated.length;
        return { ...msg, content: truncated + '\n\n[Content truncated]' };
      }
      totalChars += msg.content.length;
    }
    // Handle multimodal messages (with images)
    if (Array.isArray(msg.content)) {
      return {
        ...msg,
        content: msg.content.map(c => {
          if (c.type === 'text' && typeof c.text === 'string') {
            if (c.text.length > MAX_MESSAGE_CHARS) {
              totalChars += MAX_MESSAGE_CHARS;
              return { ...c, text: c.text.substring(0, MAX_MESSAGE_CHARS) + '\n\n[Content truncated]' };
            }
            totalChars += c.text.length;
          }
          return c;
        })
      };
    }
    return msg;
  });
}
```

---

## Provider: OpenAI (GPT models)

### API Call

```javascript
async function* streamOpenAI(messages, model, systemContent) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: systemContent },
        ...messages.filter(m => m.role !== 'system')
      ],
      stream: true,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${errorText}`);
  }

  // Parse SSE stream
  yield* parseOpenAIStream(response.body);
}
```

### SSE Format (OpenAI/GPT)

```
data: {"choices":[{"delta":{"content":"Hello"},"index":0}]}

data: {"choices":[{"delta":{"content":" world"},"index":0}]}

data: [DONE]
```

Extract `choices[0].delta.content` from each event. Ignore events without content (role-only deltas, etc).

### Stream Parsing Helper

```javascript
async function* parseOpenAIStream(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6);
        if (data === '[DONE]') return;

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) yield content;
        } catch {
          // Ignore parse errors
        }
      }
    }
  }
}
```

---

## Provider: Anthropic (Claude models)

Anthropic has the most complex integration. Key differences from OpenAI:

1. **System message** is a separate `system` parameter, NOT in the messages array
2. **Images** must be base64 with explicit `media_type` (Anthropic doesn't accept image URLs)
3. **Extended thinking** requires a beta header and `thinking` config object
4. **Web search** uses tool_use blocks that you intercept and execute via Perplexity
5. **Response format** uses `content_block_delta` events, not `choices[0].delta.content`

### API Call

```javascript
async function* streamAnthropic(messages, model, systemContent) {
  const apiModel = ANTHROPIC_MODEL_MAP[model] || model;
  const isThinking = model === 'claude-opus-4-6-thinking' || model === 'claude-opus-4-6-thinking-search';
  const isWebSearch = model === 'claude-opus-4-6-thinking-search';

  const headers = {
    'x-api-key': process.env.ANTHROPIC_API_KEY,
    'anthropic-version': '2023-06-01',
    'Content-Type': 'application/json',
  };

  if (isThinking) {
    headers['anthropic-beta'] = 'interleaved-thinking-2025-05-14';
  }

  // Transform messages: remove system messages, convert images
  const anthropicMessages = await transformMessagesForAnthropic(
    messages.filter(m => m.role !== 'system')
  );

  const maxTokens = apiModel.includes('opus') ? 16384 : 8192;

  const body = {
    model: apiModel,
    max_tokens: maxTokens,
    system: systemContent,
    messages: anthropicMessages,
    stream: true,
  };

  if (isThinking) {
    body.thinking = { type: 'enabled', budget_tokens: 10000 };
  }

  if (isWebSearch) {
    body.tools = [{
      name: 'web_search',
      description: 'Search the web for real-time information. Use when you need current data, news, or facts.',
      input_schema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'The search query' }
        },
        required: ['query']
      }
    }];
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();

    // Parse Anthropic-specific errors for better messages
    try {
      const errorData = JSON.parse(errorText);
      const errorMessage = errorData?.error?.message || '';

      if (errorMessage.toLowerCase().includes('credit') || errorMessage.toLowerCase().includes('billing')) {
        throw new Error('Claude is temporarily unavailable (provider billing issue). Please switch to GPT-5.2 or Gemini.');
      }
      if (errorMessage.toLowerCase().includes('overloaded')) {
        throw new Error('Claude is currently overloaded. Please try again in a moment or switch to GPT-5.2.');
      }
      if (errorData?.error?.type === 'invalid_request_error') {
        throw new Error(errorMessage.substring(0, 200));
      }
      if (errorMessage) {
        throw new Error(errorMessage.substring(0, 200));
      }
    } catch (parseErr) {
      if (!(parseErr instanceof SyntaxError)) throw parseErr;
    }

    if (response.status === 429) {
      throw new Error('Rate limit exceeded. Please try again in a few moments.');
    }

    throw new Error(`Claude API error (${response.status}). Please try again or switch models.`);
  }

  // Parse Anthropic SSE stream
  yield* parseAnthropicStream(response.body, isWebSearch, isThinking, {
    apiModel, maxTokens, systemContent, anthropicMessages, headers, body
  });
}
```

### Anthropic SSE Event Types

```
event: message_start
data: {"type":"message_start","message":{"usage":{"input_tokens":25}}}

event: content_block_start
data: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hello"}}

event: content_block_stop
data: {"type":"content_block_stop","index":0}

event: message_delta
data: {"type":"message_delta","delta":{},"usage":{"output_tokens":42}}

event: message_stop
data: {"type":"message_stop"}
```

### Extended Thinking Events

When thinking is enabled, you also get thinking blocks:

```
event: content_block_start
data: {"type":"content_block_start","index":0,"content_block":{"type":"thinking","thinking":""}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"Let me analyze..."}}

event: content_block_stop
data: {"type":"content_block_stop","index":0}
```

### Tool Use Events (Web Search)

When Claude wants to search the web:

```
event: content_block_start
data: {"type":"content_block_start","index":1,"content_block":{"type":"tool_use","id":"toolu_xxx","name":"web_search"}}

event: content_block_delta
data: {"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"{\"que"}}

event: content_block_delta
data: {"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"ry\":\"latest news\"}"}}

event: content_block_stop
data: {"type":"content_block_stop","index":1}
```

### Anthropic Stream Parser

```javascript
async function* parseAnthropicStream(body, isWebSearch, isThinking, requestContext) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentBlockType = null;
  let currentToolUseId = null;
  let currentToolName = null;
  let toolInputBuffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;

      const data = line.slice(6);
      if (data === '[DONE]') return;

      try {
        const parsed = JSON.parse(data);

        if (parsed.type === 'content_block_start') {
          currentBlockType = parsed.content_block?.type || 'text';

          if (currentBlockType === 'thinking') {
            // Emit thinking block start marker (rendered as collapsible in frontend)
            yield '\n\n<details><summary>💭 **Thinking...**</summary>\n\n';
          } else if (currentBlockType === 'tool_use') {
            currentToolUseId = parsed.content_block?.id || null;
            currentToolName = parsed.content_block?.name || null;
            toolInputBuffer = '';
            yield '\n\n<details><summary>🔍 **Searching the web...**</summary>\n\n';
          }
        }

        else if (parsed.type === 'content_block_delta') {
          if (parsed.delta?.type === 'text_delta') {
            yield parsed.delta.text;
          }
          else if (parsed.delta?.type === 'thinking_delta') {
            yield parsed.delta.thinking;
          }
          else if (parsed.delta?.type === 'input_json_delta') {
            toolInputBuffer += parsed.delta.partial_json;
          }
        }

        else if (parsed.type === 'content_block_stop') {
          if (currentBlockType === 'thinking') {
            yield '\n\n</details>\n\n';
          }
          else if (currentBlockType === 'tool_use' && currentToolName === 'web_search' && currentToolUseId) {
            // Execute web search and do follow-up Claude call
            const searchResults = await executeWebSearch(toolInputBuffer);
            yield searchResults.display;
            yield '</details>\n\n';

            // Make follow-up call with search results
            const followUpChunks = await callClaudeWithToolResult(
              requestContext, currentToolUseId, toolInputBuffer, searchResults.content
            );
            for await (const chunk of followUpChunks) {
              yield chunk;
            }
          }
          currentBlockType = null;
        }
      } catch {
        // Ignore parse errors
      }
    }
  }
}
```

### Image Handling for Anthropic

Anthropic requires base64 images, not URLs. Transform messages before sending:

```javascript
async function transformMessagesForAnthropic(messages) {
  const transformed = [];

  for (const msg of messages) {
    if (!Array.isArray(msg.content)) {
      transformed.push(msg);
      continue;
    }

    const newContent = [];
    for (const part of msg.content) {
      if (part.type === 'image_url') {
        const imageUrl = part.image_url?.url || '';

        if (imageUrl.startsWith('data:image/')) {
          // Already base64
          const base64Data = imageUrl.split(',')[1] || imageUrl;
          const mediaType = imageUrl.startsWith('data:image/png') ? 'image/png' :
                           imageUrl.startsWith('data:image/webp') ? 'image/webp' :
                           imageUrl.startsWith('data:image/gif') ? 'image/gif' : 'image/jpeg';
          newContent.push({
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: base64Data }
          });
        }
        else if (imageUrl.startsWith('http')) {
          // Fetch external URL and convert to base64
          try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 10000);

            const imgResponse = await fetch(imageUrl, {
              signal: controller.signal,
              headers: { 'User-Agent': 'RevvenAI/1.0' }
            });
            clearTimeout(timeout);

            if (!imgResponse.ok) {
              newContent.push({ type: 'text', text: '[Image unavailable]' });
              continue;
            }

            const arrayBuffer = await imgResponse.arrayBuffer();

            // 10MB limit
            if (arrayBuffer.byteLength > 10 * 1024 * 1024) {
              newContent.push({ type: 'text', text: '[Image too large - exceeds 10MB limit]' });
              continue;
            }

            const base64 = Buffer.from(arrayBuffer).toString('base64');

            const contentType = imgResponse.headers.get('content-type') || '';
            let mediaType = 'image/jpeg';
            if (contentType.includes('png') || imageUrl.includes('.png')) mediaType = 'image/png';
            else if (contentType.includes('webp') || imageUrl.includes('.webp')) mediaType = 'image/webp';
            else if (contentType.includes('gif') || imageUrl.includes('.gif')) mediaType = 'image/gif';

            newContent.push({
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: base64 }
            });
          } catch (err) {
            newContent.push({
              type: 'text',
              text: err.name === 'AbortError'
                ? '[Image unavailable - fetch timed out]'
                : '[Image unavailable - could not access stored image]'
            });
          }
        }
        else {
          newContent.push({ type: 'text', text: '[Image format not supported]' });
        }
      } else {
        newContent.push(part);
      }
    }

    transformed.push({ role: msg.role, content: newContent });
  }

  return transformed;
}
```

---

## Provider: X.ai (Grok)

Uses OpenAI-compatible format. Allow longer timeouts (Grok real-time search takes longer).

```javascript
async function* streamXAI(messages, model, systemContent) {
  const response = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.XAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: systemContent },
        ...messages.filter(m => m.role !== 'system')
      ],
      stream: true,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Grok API error ${response.status}: ${errorText}`);
  }

  // Same SSE format as OpenAI
  yield* parseOpenAIStream(response.body);
}
```

---

## Provider: OpenRouter (Perplexity, Gemini)

```javascript
async function* streamOpenRouter(messages, model, systemContent) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://revven.ai',
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: systemContent },
        ...messages.filter(m => m.role !== 'system')
      ],
      stream: true,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter API error ${response.status}: ${errorText}`);
  }

  // Same SSE format as OpenAI
  yield* parseOpenAIStream(response.body);
}
```

---

## Web Search Execution (for Opus Extended + Search)

When Claude requests a web search, call Perplexity via OpenRouter:

```javascript
async function executeWebSearch(toolInputJson) {
  try {
    const toolInput = JSON.parse(toolInputJson || '{}');
    const searchQuery = toolInput.query || '';

    if (!searchQuery || !process.env.OPENROUTER_API_KEY) {
      return { display: '(Search unavailable)\n', content: 'No results found.' };
    }

    const searchResponse = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://revven.ai',
      },
      body: JSON.stringify({
        model: 'perplexity/sonar-pro',
        messages: [{ role: 'user', content: searchQuery }],
        max_tokens: 2000,
      }),
    });

    if (!searchResponse.ok) {
      return { display: '(Search failed)\n', content: 'Search failed.' };
    }

    const searchData = await searchResponse.json();
    const searchResult = searchData.choices?.[0]?.message?.content || 'No results found.';
    const citations = searchData.citations || [];

    let formatted = `Searching for: "${searchQuery}"\n\n**Search Results:**\n\n${searchResult}`;
    if (citations.length > 0) {
      formatted += '\n\n**Sources:**\n' + citations.map((c, i) => `${i + 1}. ${c}`).join('\n');
    }

    return { display: formatted + '\n\n', content: formatted };
  } catch (err) {
    console.error('Web search error:', err);
    return { display: '(Search error)\n', content: 'Search error.' };
  }
}
```

### Follow-up Claude Call with Search Results

After getting search results, send them back to Claude as a tool_result:

```javascript
async function* callClaudeWithToolResult(requestContext, toolUseId, toolInputJson, searchContent) {
  const { apiModel, maxTokens, systemContent, anthropicMessages, headers } = requestContext;
  const toolInput = JSON.parse(toolInputJson || '{}');

  const followUpMessages = [
    ...anthropicMessages,
    {
      role: 'assistant',
      content: [
        { type: 'tool_use', id: toolUseId, name: 'web_search', input: toolInput }
      ]
    },
    {
      role: 'user',
      content: [
        { type: 'tool_result', tool_use_id: toolUseId, content: searchContent }
      ]
    }
  ];

  const followUpBody = {
    model: apiModel,
    max_tokens: maxTokens,
    system: systemContent,
    messages: followUpMessages,
    stream: true,
    tools: requestContext.body.tools,
  };

  if (requestContext.body.thinking) {
    followUpBody.thinking = requestContext.body.thinking;
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers,
    body: JSON.stringify(followUpBody),
  });

  if (!response.ok) {
    yield '\n\n(Error processing search results. Please try again.)';
    return;
  }

  // Parse the follow-up stream (simplified — only extract text_delta)
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6);
      if (data === '[DONE]') return;

      try {
        const parsed = JSON.parse(data);
        if (parsed.type === 'content_block_delta' && parsed.delta?.type === 'text_delta') {
          yield parsed.delta.text;
        }
      } catch { /* ignore */ }
    }
  }
}
```

---

## Title Generation

Called by the worker after AI responds on the first message of a conversation. Uses GPT-4.1-nano for speed.

```javascript
async function generateTitle(supabaseAdmin, job, assistantResponse) {
  if (!job.metadata?.isFirstMessage) return;
  if (!job.conversation_id) return;

  // Extract first user message text
  const userMessages = (job.messages || []).filter(m => m.role === 'user');
  const rawContent = userMessages[0]?.content;
  if (!rawContent) return;

  let firstUserMsg;
  if (typeof rawContent === 'string') {
    firstUserMsg = rawContent;
  } else if (Array.isArray(rawContent)) {
    // Multimodal — extract text parts only
    const textParts = rawContent.filter(p => p.type === 'text').map(p => p.text);
    firstUserMsg = textParts.join(' ') || 'Image analysis request';
  } else {
    return;
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4.1-nano',
        messages: [
          {
            role: 'system',
            content: 'You create concise 3-5 word titles for conversations. Return only the title, nothing else. No quotes.'
          },
          {
            role: 'user',
            content: `Create a concise 3-5 word title for this conversation. Return only the title, nothing else. No quotes.\n\nUser: ${firstUserMsg.substring(0, 300)}\nAssistant: ${assistantResponse.substring(0, 500)}`
          },
        ],
        max_tokens: 30,
        temperature: 0.5,
      }),
    });

    if (!response.ok) return;

    const data = await response.json();
    const rawTitle = data?.choices?.[0]?.message?.content?.trim() || '';

    if (!rawTitle || rawTitle === 'New Conversation') return;

    const title = rawTitle.replace(/^["']|["']$/g, '').slice(0, 60);

    await supabaseAdmin
      .from('conversations')
      .update({ title, updated_at: new Date().toISOString() })
      .eq('id', job.conversation_id);

    console.log(`Title updated for ${job.conversation_id}: "${title}"`);
  } catch (err) {
    console.error('Title generation failed (non-fatal):', err);
  }
}
```

---

## Usage Tracking

After each AI call completes, log token usage to the `usage_logs` table. Model pricing (per 1M tokens in USD):

```javascript
const MODEL_PRICING = {
  'claude-sonnet-4-5': { input: 3.00, output: 15.00 },
  'claude-sonnet-4': { input: 3.00, output: 15.00 },
  'claude-opus-4': { input: 15.00, output: 75.00 },
  'claude-opus-4-6': { input: 5.00, output: 25.00 },
  'gpt-5': { input: 2.50, output: 10.00 },
  'gpt-5.2': { input: 2.50, output: 10.00 },
  'gpt-5-mini': { input: 0.150, output: 0.600 },
  'gpt-4.1-nano': { input: 0.050, output: 0.200 },
  'gemini-2.5-pro': { input: 1.25, output: 5.00 },
  'gemini-3-pro-preview': { input: 1.25, output: 5.00 },
};

function calculateCost(model, inputTokens, outputTokens) {
  const pricing = MODEL_PRICING[model];
  if (!pricing) return 0;
  return (inputTokens / 1_000_000) * pricing.input + (outputTokens / 1_000_000) * pricing.output;
}

async function logUsage(supabaseAdmin, { userId, featureType, model, inputTokens, outputTokens, metadata }) {
  const totalTokens = inputTokens + outputTokens;
  const estimatedCost = calculateCost(model, inputTokens, outputTokens);

  await supabaseAdmin.from('usage_logs').insert({
    user_id: userId,
    feature_type: featureType,
    model_used: model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    total_tokens: totalTokens,
    estimated_cost_usd: estimatedCost,
    metadata,
  });
}
```

Token counts come from:
- **Anthropic:** `message_start` event → `usage.input_tokens`, `message_delta` event → `usage.output_tokens`
- **OpenAI/Grok/OpenRouter:** The final SSE chunk or the overall response may include `usage.prompt_tokens` and `usage.completion_tokens`

---

## Database Tables Used

These already exist in your Supabase project. The Railway backend reads/writes to them via Supabase client. **Do not create these tables — they already exist.**

### `chat_jobs`

| Column | Type | Description |
|--------|------|-------------|
| id | uuid (PK) | Auto-generated |
| user_id | uuid | FK to auth.users |
| conversation_id | uuid | FK to conversations |
| status | text | queued / processing / completed / failed / timeout |
| model | text | Model identifier |
| messages | jsonb | Conversation history sent to AI |
| memories | jsonb | Relevant memory context |
| metadata | jsonb | { isFirstMessage, userMessageId, created_from, user_agent } |
| partial_response | text | Updated every 3s during processing |
| full_response | text | Set on completion |
| error_message | text | Set on failure |
| created_at | timestamptz | Auto-set |
| started_at | timestamptz | Set when worker begins |
| completed_at | timestamptz | Set when worker finishes |

### `messages`

| Column | Type | Description |
|--------|------|-------------|
| id | uuid (PK) | Auto-generated |
| conversation_id | uuid | FK to conversations |
| role | text | 'user' or 'assistant' |
| content | text | Message text |
| images | jsonb | Array of { name, url, path } |
| attachments | jsonb | Array of { name, path } |
| created_at | timestamptz | Auto-set |

### `conversations`

| Column | Type | Description |
|--------|------|-------------|
| id | uuid (PK) | |
| title | text | Conversation title |
| user_id | uuid | Owner |
| updated_at | timestamptz | |
| created_at | timestamptz | |

### `usage_logs`

| Column | Type | Description |
|--------|------|-------------|
| id | uuid (PK) | |
| user_id | uuid | |
| feature_type | text | 'chat_message' or 'chat_title' |
| model_used | text | |
| input_tokens | integer | |
| output_tokens | integer | |
| total_tokens | integer | |
| estimated_cost_usd | numeric | |
| metadata | jsonb | |
| created_at | timestamptz | |

---

## CORS Configuration

```javascript
const cors = require('cors');

app.use(cors({
  origin: '*',  // Lock down to your frontend domain in production if desired
  methods: ['POST', 'OPTIONS', 'GET'],
  allowedHeaders: [
    'authorization',
    'content-type',
    'x-client-info',
  ],
}));
```

---

## Server Entry Point (server.js)

```javascript
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Chat routes
const chatInitRouter = require('./routes/chat-init');
const chatStatusRouter = require('./routes/chat-status');
app.use('/api/chat', chatInitRouter);
app.use('/api/chat', chatStatusRouter);

const PORT = process.env.PORT || 8080;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Revven Chat Backend running on port ${PORT}`);
});
```

---

## Deployment Notes

### Railway Setup
1. Create a new project on Railway
2. Connect your GitHub repo (or deploy from Replit by pushing to a GitHub repo)
3. Railway auto-detects Node.js and runs `npm start` (make sure `package.json` has `"start": "node server.js"`)
4. Add all environment variables in Railway dashboard
5. Railway gives you a public URL like `your-app.up.railway.app`
6. Add `VITE_CHAT_API_URL=https://your-app.up.railway.app` to your frontend Replit project's environment

### Key Advantage Over Edge Functions
- **No timeout ceiling** — Railway processes run as long as needed
- Claude Opus extended thinking (2-3 min) works without worry
- The `MAX_PROCESSING_TIME_MS` in the worker is YOUR safety limit, not a platform constraint — increase it to 15+ minutes if needed

### Scaling
- Railway Hobby ($5/mo): 1 service, handles your traffic fine
- Each AI request is I/O-bound (waiting for AI provider), not CPU-bound
- A single Node.js instance handles many concurrent requests easily
- With 15-70 concurrent users, a single instance is sufficient
- Railway Pro ($20/mo) adds multiple replicas if you outgrow Hobby

---

## Frontend Migration Steps (After Backend is Working)

1. Add `VITE_CHAT_API_URL` env var to your frontend Replit project (value = your Railway URL)
2. In `src/hooks/useChatStream.ts`, update lines 428-429:
   ```typescript
   const INIT_URL = `${import.meta.env.VITE_CHAT_API_URL}/api/chat/init`;
   const STATUS_URL = `${import.meta.env.VITE_CHAT_API_URL}/api/chat/status`;
   ```
3. The `Authorization` header stays the same (Bearer + Supabase access token)
4. Test the full flow: send message → poll → receive response
5. Keep old Supabase edge functions deployed as fallback during testing
6. Once confirmed working, you can optionally remove the edge functions

---

## Testing Checklist

Before connecting the frontend:

- [ ] `GET /health` returns 200 with `{ status: 'ok' }`
- [ ] `POST /api/chat/init` with valid Supabase token creates a job in `chat_jobs` table
- [ ] `POST /api/chat/init` without auth returns 401
- [ ] `POST /api/chat/init` with missing fields returns 400
- [ ] `POST /api/chat/status` returns job status with growing `partial_response`
- [ ] OpenAI model (gpt-5.2) completes successfully
- [ ] Anthropic model (claude-sonnet-4-5) completes successfully
- [ ] Anthropic extended thinking (claude-opus-4-6-thinking) returns with thinking blocks
- [ ] Anthropic + web search (claude-opus-4-6-thinking-search) executes search and returns results
- [ ] X.ai model (grok-4-1-fast-reasoning) completes successfully
- [ ] OpenRouter model (perplexity/sonar-pro-search) completes successfully
- [ ] Title generation works on first message (conversation title updated in DB)
- [ ] User message saved to `messages` table by init endpoint
- [ ] Assistant message saved to `messages` table by worker after completion
- [ ] Usage logged to `usage_logs` table
- [ ] Stuck job auto-recovery works (manually set a job to 'processing' with old timestamp, poll status)
- [ ] Images in messages are correctly converted to base64 for Claude
- [ ] Partial response saved on timeout
- [ ] Auth header (Bearer token) is forwarded correctly — frontend sends Supabase JWT

---

## CRITICAL: Exact Parity Requirements

The following details MUST match the existing edge functions exactly to avoid breaking the frontend (`useChatStream.ts`). The frontend inspects specific error strings and status values.

### Exact Error Messages (Frontend Depends On These)

The frontend `useChatStream.ts` checks for these exact strings in error messages:

```
"Rate limit exceeded"          → triggers rate limit UX
"credits"                      → triggers credits UX
"Claude is temporarily unavailable" → triggers provider switch suggestion
"provider billing"             → triggers provider switch suggestion
"PROVIDER_CREDITS"             → triggers provider switch suggestion
"timed out"                    → triggers timeout UX
"Not authenticated"            → triggers re-login UX
"Session expired"              → triggers re-login UX
"Unable to verify"             → triggers refresh page UX
"cancelled"                    → triggers cancelled UX
"Network error"                → triggers auto-retry
"Connection"                   → triggers auto-retry
"502" / "504" / "500"          → triggers auto-retry
"server"                       → triggers auto-retry
```

When returning errors, preserve these exact phrases so the frontend maps them correctly.

### Status Endpoint — Exact Recovery Messages

When auto-recovering stuck jobs, use these exact messages:

```javascript
// Processing job stuck > 10 minutes WITH partial response:
error_message: 'Response recovered after worker timeout'
status: 'completed'
full_response: job.partial_response

// Processing job stuck > 10 minutes WITHOUT partial response:
error_message: 'Worker timed out without generating a response. Please try again.'
status: 'failed'

// Queued job stuck > 5 minutes:
error_message: 'Request failed to start processing. Please try again.'
status: 'failed'
```

### Worker — Exact Timeout Message

```javascript
// When worker exceeds MAX_PROCESSING_TIME_MS:
error_message: 'Generation timed out after 8 minutes. Partial response saved.'
status: 'timeout'
```

### Auth Header — Must Preserve Format

The frontend sends:
```
Authorization: Bearer <supabase-access-token>
```

Your Railway backend must accept this EXACT format. The init and status endpoints both use this token to:
1. Create an authenticated Supabase client (for RLS-respecting queries)
2. Call `supabase.auth.getUser(token)` to verify the user

Do NOT change the auth flow — the frontend's `useChatStream.ts` uses the same Supabase session token it uses everywhere else.

### Worker Queue Fallback

The existing edge function worker supports a fallback mode: if called WITHOUT a `jobId`, it picks up the oldest queued job. This is a safety net if the fire-and-forget trigger from init fails. Implement this in Railway:

```javascript
async function processJob(jobId) {
  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  if (!jobId) {
    // Fallback: pick up oldest queued job
    const { data: queuedJob } = await supabaseAdmin
      .from('chat_jobs')
      .select('*')
      .eq('status', 'queued')
      .order('created_at', { ascending: true })
      .limit(1)
      .single();

    if (!queuedJob) {
      console.log('No queued jobs to process');
      return;
    }
    return await doProcessJob(supabaseAdmin, queuedJob);
  }

  const { data: job } = await supabaseAdmin
    .from('chat_jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (!job || job.status !== 'queued') return;
  return await doProcessJob(supabaseAdmin, job);
}
```

Optionally, add a periodic sweep (e.g. setInterval every 30s) that checks for orphaned queued jobs in case any fire-and-forget triggers were lost.

### Title Generation — Exact Model and Fallback

Title generation MUST:
- Use model `gpt-4.1-nano` (fast and cheap)
- Return `"New Conversation"` on ANY failure (API error, empty response, parse error)
- Strip surrounding quotes from title: `rawTitle.replace(/^["']|["']$/g, '')`
- Truncate to 60 characters: `.slice(0, 60)`
- Skip if rawTitle is empty or equals `"New Conversation"`
- This is NON-FATAL: never let title generation failure affect the main job status

### Anthropic Streaming — Heartbeat and Chunk Timeouts

The existing edge function sends heartbeat comments every 3 seconds during Anthropic streaming to keep connections alive. Since Railway's worker is in-process (not over HTTP to the frontend), heartbeats are not needed for the Railway implementation. However, you should still implement chunk timeouts:

```javascript
const STREAM_CHUNK_TIMEOUT_MS = 25000;     // 25 seconds between chunks (standard)
const XAI_STREAM_CHUNK_TIMEOUT_MS = 35000; // 35 seconds for X.ai (real-time search delays)
```

If a chunk times out:
- If we have output so far, treat as completed (connection may have dropped after AI finished)
- If no output, treat as error

### Anthropic Image Constraints

```javascript
const IMAGE_FETCH_TIMEOUT_MS = 10000;      // 10 seconds to fetch external images
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB max per image
```

Check image size BEFORE and AFTER download. If too large, substitute with placeholder text: `[Image too large - exceeds 10MB limit]`

### Vision Model Validation

Only these Anthropic models support images:
```javascript
const VISION_MODELS = ['claude-sonnet-4-5', 'claude-sonnet-4', 'claude-opus-4', 'claude-opus-4-6'];
```

If the request has images but the model doesn't support them, return 400: `"Model ${model} does not support image inputs. Please use a vision-capable model."`

### Anthropic Max Tokens

```javascript
const maxTokens = apiModel.includes('opus') ? 16384 : 8192;
```

### Usage Logging — Token Extraction

For Anthropic, extract tokens from SSE events during streaming:
```javascript
// From message_start event:
if (parsed.type === 'message_start' && parsed.message?.usage) {
  inputTokens = parsed.message.usage.input_tokens || 0;
}

// From message_delta event:
if (parsed.type === 'message_delta' && parsed.usage) {
  outputTokens = parsed.usage.output_tokens || 0;
}
```

Log usage after the stream completes using the service role client:
```javascript
await logUsage(supabaseAdmin, {
  userId: job.user_id,
  featureType: 'chat_message',
  model: apiModel,
  inputTokens,
  outputTokens,
  metadata: { messageCount: job.messages.length, hasImages }
});
```

### Full Usage Tracking Pricing Table

```javascript
const MODEL_PRICING = {
  'claude-sonnet-4': { input: 3.00, output: 15.00 },
  'claude-sonnet-4-5': { input: 3.00, output: 15.00 },
  'claude-opus-4': { input: 15.00, output: 75.00 },
  'claude-opus-4-6': { input: 5.00, output: 25.00 },
  'gpt-5': { input: 2.50, output: 10.00 },
  'gpt-5.2': { input: 2.50, output: 10.00 },
  'gpt-5-mini': { input: 0.150, output: 0.600 },
  'gpt-5-nano': { input: 0.050, output: 0.200 },
  'gpt-4.1': { input: 2.50, output: 10.00 },
  'gpt-4.1-mini': { input: 0.150, output: 0.600 },
  'gpt-4.1-nano': { input: 0.050, output: 0.200 },
  'gpt-4o': { input: 2.50, output: 10.00 },
  'gpt-4o-mini': { input: 0.150, output: 0.600 },
  'o3': { input: 10.00, output: 40.00 },
  'o4-mini': { input: 0.550, output: 2.20 },
  'gemini-2.5-pro': { input: 1.25, output: 5.00 },
  'gemini-2.5-flash': { input: 0.075, output: 0.30 },
  'gemini-2.5-flash-lite': { input: 0.0375, output: 0.15 },
};
```

### Web Search Follow-Up — Must Include Tools

When making the follow-up Claude call with search results, the `tools` array must be included in the request body so Claude can make additional searches if needed. Also include the `thinking` config if extended thinking was enabled.

### Custom System Prompts

The existing `chat-completion` edge function checks if the messages array already contains a `role: 'system'` message. If it does, that custom system prompt is used INSTEAD of the default Revven AI system prompt. Check for this:

```javascript
const existingSystemMessage = messages.find(msg => msg.role === 'system');
const systemContent = existingSystemMessage
  ? existingSystemMessage.content
  : buildSystemPrompt(memories);
```

Then filter system messages OUT of the messages array before sending to the AI provider (they go in the separate `system` parameter for Anthropic, or as the first message for OpenAI/Grok).
