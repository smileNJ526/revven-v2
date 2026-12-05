# Revven - AI-Powered Content Generation Platform

## Overview
Revven is a comprehensive AI-powered content creation platform that helps users generate emails, videos, images, ebooks, social media content, newsletters, and more. Frontend-only React app that connects directly to the user's Supabase backend for auth, database, storage, and edge functions.

## Recent Changes
- **2026-07-20**: v2 UI restore + foundation policy
  - Live `/v2` restored to the original "Revven" v2 UI (`V2Shell` + ~18 tools) in `src/pages/v2` + `src/components/v2`, routed directly from `src/App.tsx`.
  - The `src/v2` + `src/shared` foundation is KEPT (dormant, not mounted) and remains the engineering standard — all foundation work follows the binding contract `src/v2/ARCHITECTURE.md`. Do not delete it.
- **2026-02-23**: Migrated chat AI backend from Supabase Edge Functions to Railway
  - Railway backend handles all 4 chat functions (init, worker, status, stream) — no timeout ceiling
  - Frontend sends requests to `VITE_CHAT_API_URL` (Railway) instead of Supabase edge functions
  - Removed `x-api-key` header — authentication is JWT-only via Supabase tokens
  - Added SSE streaming as primary response delivery (instant character-by-character via EventSource)
  - Polling (`/api/chat/status`) remains as automatic fallback if SSE fails to connect
  - New SSE endpoint: `GET /api/chat/stream/:jobId` with event types: chunk, thinking, search, status, done, error_event
  - Worker emits chunks via EventEmitter for real-time SSE delivery + saves partial to DB every 3s for recovery
  - RAILWAY_BACKEND_GUIDE.md contains full build spec for the Railway Express.js backend
- **2026-02-12**: Server-side message persistence (all saves happen in edge functions)
  - `chat-completion-init-v2` now saves user message to `messages` table (was frontend-side before)
  - `chat-completion-worker-v2` now saves assistant response to `messages` table after AI completes
  - Frontend no longer calls `saveMessage` for user or assistant messages during chat flow
  - Handles timeout case: partial responses also saved as assistant messages server-side
  - Removed frontend `recoverOrphanedJobs` — no longer needed since server persists everything
  - Flow: frontend sends message → init-v2 saves user msg + creates job → worker-v2 streams AI + saves assistant msg
  - If browser closes mid-request, both messages are still in the database when user returns
- **2026-02-12**: Server-side title generation (v2 edge functions)
  - Created `chat-completion-init-v2`, `chat-completion-worker-v2`, and `chat-completion-title` edge functions (all new, no modifications to existing deployed functions)
  - Worker-v2 generates conversation title server-side after AI response completes (first messages only)
  - `chat-completion-title` is a standalone non-streaming function that calls gpt-4.1-nano for fast title generation
  - Frontend calls init-v2 with `isFirstMessage` flag; no longer generates titles browser-side
  - Handles multimodal first messages (images) - extracts text parts for title generation
  - Frontend polls `loadConversations` at 3s and 8s after completion to pick up new titles
- **2026-02-12**: Switched chat from direct streaming to async polling pattern
  - Frontend now calls `chat-completion-init-v2` to create a job, then polls `chat-completion-status` every 1.5s
  - Worker edge function (`chat-completion-worker-v2`) streams from AI and saves partial_response to DB every 3s
  - Browser never holds a long-lived connection — resilient to network drops, page refreshes, tab closes
  - Abortable sleep in polling loop for instant cancellation response
  - Safety timeout aligned to 660s (slightly above 600s max poll duration)
  - Proper error mapping for 429/402/503/404 on init and status endpoints
  - Auto-recovery for stuck/failed jobs via status endpoint
- **2026-02-10**: Removed async job pattern from chat (RE-ENABLED on 2026-02-12 with improved polling)
  - Previously deleted `src/hooks/useAsyncChatJob.ts` — now polling is built directly into useChatStream.ts
  - Edge functions (chat-completion-init, chat-completion-worker, chat-completion-status) were preserved and are now active
- **2026-02-10**: Improved send message flow in useChatStream.ts
  - Added double-send guard (isThinkingRef) to prevent concurrent requests
  - Moved session check before DB writes (was after saving user message)
  - Gated conversation existence check with isFirstMessage (eliminates redundant DB query on every message)
  - Fixed retry/finally race condition with isRetryingRef (finally no longer wipes refs before retry executes)
  - Removed health check preflight before every streaming request (replaced with navigator.onLine check)
  - Extracted resetSendState helper to eliminate 6x duplicated state reset pattern
- **2026-02-10**: Refactored Chat.tsx monolith (1,850 lines) into modular hooks
  - Created `src/types/chat.ts` - Shared types (Message, Conversation, FailedMessage) and model constants
  - Created `src/hooks/useChatMessages.ts` - Conversations CRUD, messages CRUD, title generation
  - Created `src/hooks/useChatContext.ts` - Memory search, KB search, pending document processing, stuck job cleanup
  - Created `src/hooks/useChatStream.ts` - Streaming SSE, stall detection, auto-retry, abort control, async job coordination
  - Chat.tsx reduced from ~1,850 to ~240 lines (thin UI shell composing hooks)
  - ChatInput.tsx and SettingsModal.tsx now use shared model lists from types/chat.ts
  - Critical lesson: Never make Supabase data queries inside onAuthStateChange callbacks (internal session lock causes deadlock)
- **2026-02-09**: Removed Express server backend - app now runs as a pure frontend connecting to Supabase
  - Removed server/ directory (Express, Drizzle ORM, storage layer, API routes)
  - Removed drizzle.config.ts and shared/ directory
  - Removed server-related packages (express, pg, drizzle-orm, etc.)
  - Updated Vite config for standalone dev server on port 5000
  - Updated deployment to static site
  - Updated tsconfig files to remove server/shared references

## Project Architecture
- **Frontend**: React 18 + TypeScript + Tailwind CSS + Shadcn UI
  - Located in `src/` directory
  - Uses `react-router-dom` for routing
  - Uses `@tanstack/react-query` for data fetching
  - Supabase client for auth, database, and storage (src/integrations/supabase/client.ts)
  - Chat system uses modular hooks (useChatMessages, useChatContext, useChatStream) instead of monolithic component
  - Chat uses SSE streaming as primary delivery (init → stream via EventSource), with polling as fallback
  - Shared types and model constants in `src/types/chat.ts`
- **Backend**: Railway (chat AI) + Supabase (everything else)
  - Chat AI requests go to Railway Express.js backend (no timeout ceiling)
  - Auth, database, storage handled by Supabase
  - Railway authenticates via Supabase JWT (no separate API key)
  - Supabase edge functions in `supabase/functions/` directory (non-chat functions)
- **Deployment**: Static site (Vite build output in `dist/`)

## v2 & Foundation Architecture
Two distinct "v2" worlds live in this repo — do not conflate them:

1. **Live `/v2` experience** — the original "Revven" v2 UI (`V2Shell` sidebar + theme + ~18 tools) in `src/pages/v2/*` and `src/components/v2/*`, routed directly from `src/App.tsx`. Built v1-style (shadcn `@/components/ui`, `@/hooks`, `@/integrations`); theme scoped via `.v2-theme` / `.v2-theme.dark` in `src/styles/v2-theme.css`.
2. **The foundation** — `src/v2/` + `src/shared/`: a strict, layered redesign substrate. Currently dormant (not mounted) but **kept, not deleted**. **Any work under `src/v2` or `src/shared` MUST follow the binding contract `src/v2/ARCHITECTURE.md` — read it first.** Non-negotiables (full spec in the contract):
   - `src/shared/*` is v2's ONLY door into v1 (facades = re-exports only). v2 never imports v1 paths directly; v1 never imports `@/v2` or `@/shared`. ESLint-enforced (`eslint.config.js`).
   - No second providers (router / query client / theme / toaster) — `/v2` renders inside v1's provider tree.
   - Strict TS: `npm run typecheck:v2` (`tsconfig.v2.json`) must pass; no `any`, no non-null `!`.
   - TDD: tests live in `tests/v2/` mirroring `src/v2` (`npm run test:v2`); coverage bar 70/70/60/70.
   - Design tokens ONLY from `src/v2/styles/tokens.css` (scoped to `.v2-root`); routes ONLY via `src/v2/routes.tsx`; named exports only; TSDoc file header on every file; no new npm deps without sign-off.
   - Feature pattern: `features/<name>/api.ts` (service, sole `@/shared/supabase` user) → `use<X>.ts` (React Query, `["v2", …]` keys) → presentational components; the page owns loading/error/empty.

## Key Features
- AI Chat with multiple models (Claude, GPT, Gemini)
- Email generation and competitor email analysis
- Video generation (Sora)
- Image generation and editing
- Ebook creation and publishing
- Landing page studio
- Brand voice creator
- Knowledge base management
- Social media content calendar
- Newsletter generator
- Music studio (Suno)
- Logo generator
- Coloring book generator
- Presentation generation (Gamma)

## Environment Variables
- VITE_SUPABASE_URL - Supabase project URL
- VITE_SUPABASE_PUBLISHABLE_KEY - Supabase anon/public key
- VITE_CHAT_API_URL - Railway backend URL for chat API (https://revvenbackendserver-production.up.railway.app)
- VITE_REVVEN_BACKEND_API_KEY - (deprecated, no longer sent) was API key for Railway backend

## Commands
- `npm run dev` - Start Vite dev server on port 5000
- `npm run build` - Build for production (static output in dist/)

## V2 Decisions
- **404 handling**: `/v2/*` renders `src/pages/V2NotFound.tsx` (v2-styled, standalone public page following the V2Privacy/V2ResetPassword pattern). Route is additive, placed after all `/v2` routes and before the global v1 `*` catch-all (which still renders v1 `NotFound` unchanged).
- **FSAOS demo flows (drop for v2)**: The v1 direct-link routes `/fsaos-migration-demo` and `/fsaos-flow-b` are meeting-demo prototypes that touch no real auth/data. A full `src/` grep shows nothing in the app links to them — only their own route registrations in `App.tsx`. Decision: DROP for v2 (no v2 equivalents created). The v1 pages/routes are left untouched.

## User Preferences
- Prefers using own Supabase backend instead of server-side code
- Follow the `src/v2` structured layout: `src/v2/ARCHITECTURE.md` is the binding contract for ALL `src/v2` / `src/shared` work — read it first and obey it. Keep the foundation in place; do not delete it or "improve past" its structure without explicit sign-off.
- Do not commit or push to the git remote (GitHub) without explicit confirmation — make changes locally and ask before pushing
- Every tool page must include a visible "Back" button (returns to the tools list / previous page)
- All pages must be mobile responsive
