# AI Tools System - Comprehensive Analysis

## Overview
This system contains a sophisticated multi-tool AI platform with 18+ distinct AI-powered tools, each with dedicated database tables, edge functions, and frontend interfaces. The architecture supports both admin-managed tools and hardcoded specialized tools.

---

## 1. Database Architecture

### 1.1 Core Tools Table
**Table:** `tools`
```sql
- id: uuid (PK)
- title: text
- description: text
- image_url: text
- system_prompt: text
- is_active: boolean
- created_by: uuid
- created_at: timestamp
- updated_at: timestamp
```

**Purpose:** Admin-managed dynamic AI tools where system prompts can be configured through the admin panel.

**RLS Policies:**
- Admins can INSERT, UPDATE, DELETE
- Any authenticated user can SELECT active tools
- Service-level management via Admin UI

**Relationships:** 
- Loosely coupled to user_roles for access control
- No direct foreign keys (intentionally decoupled for flexibility)

---

### 1.2 Specialized Tool Tables

#### Gamma PowerPoint Generator
**Tables:**
- `gamma_generations` - Generation history
  ```sql
  - id: uuid
  - user_id: uuid
  - title: text
  - format: text (presentation/document/social)
  - text_mode: text (generate/condense/preserve)
  - num_cards: integer
  - input_text_length: integer
  - gamma_url: text (download link)
  - success: boolean
  - error_message: text
  - response_data: jsonb
  - created_at: timestamp
  ```

- `user_gamma_plans` - Quota management
  ```sql
  - user_id: uuid (PK)
  - plan_type: text (free/pro/enterprise)
  - monthly_limit: integer (default: 10)
  - current_month_usage: integer
  - last_reset_date: date
  - updated_at: timestamp
  ```

**Database Function:** `check_gamma_quota(p_user_id uuid) RETURNS jsonb`
- Automatically creates plan if not exists (default: free, 10/month)
- Resets usage on month change
- Returns: used, limit, remaining, exceeded, plan_type

**Edge Functions:**
- `gamma-generate` - Creates presentations via Gamma API
- `gamma-status` - Polls generation status

**Frontend Hooks:**
- `useGammaQuota()` - Fetches user quota
- `useGammaGeneration()` - Handles generation process
- `useGammaHistory()` - Retrieves past generations

---

#### Ebook Generator
**Table:** `ebook_projects`
```sql
- id: uuid
- user_id: uuid
- workspace_id: uuid
- title: text
- author_name: text
- topic: text
- target_audience: text
- tone: text (conversational/professional/etc)
- table_of_contents: jsonb
- chapters: jsonb (array of chapter objects)
- current_chapter: integer
- current_step: text (setup/toc/chapters/complete)
- cta_enabled: boolean
- cta_text: text
- cta_url: text
- book_cover_url: text
- status: text (draft/complete)
- created_at, updated_at: timestamp
```

**Edge Functions:**
- `generate-table-of-contents` - AI generates TOC from topic
- `generate-chapter` - Generates individual chapters with human-like writing
- `generate-ebook-title` - Creates compelling book titles
- `export-ebook` - Exports as PDF/DOCX
- `generate-book-cover` - AI image generation for covers

**Features:**
- Multi-step wizard (Setup → TOC → Chapters → Export)
- Chapter-by-chapter generation
- CTA insertion capability
- PDF/DOCX export

---

#### Email Generator
**Table:** `email_projects`
```sql
- id: uuid
- user_id: uuid
- workspace_id: uuid
- project_name: text
- brand_voice_id: uuid (FK to brand_voices)
- email_type: text (cold_outreach/sales/nurture/etc)
- framework: text (AIDA/PAS/BAB/etc)
- target_audience: text
- pain_points: text
- desired_action: text
- tone: text
- personalization_tokens: jsonb
- generated_emails: jsonb (array of email variants)
- settings: jsonb (advanced settings)
- status: text (draft/complete)
- created_at, updated_at: timestamp
```

**Edge Functions:**
- `generate-email` - Master email generation with 15+ frameworks
  - Supports: AIDA, PAS, BAB, FAB, 4Ps, Problem-Agitate-Solve, Before-After-Bridge
  - Psychological triggers integration
  - Brand voice consistency
  - A/B variant generation
- `rewrite-email` - Refinement based on feedback

**Advanced Features:**
- 15+ copywriting frameworks
- Psychological trigger library
- Brand voice integration
- Personalization token system
- A/B testing variants

---

#### VSL (Video Sales Letter) Generator
**Table:** `vsl_projects`
```sql
- id: uuid
- user_id: uuid
- workspace_id: uuid
- project_name: text
- product_service: text
- target_audience: text
- main_benefit: text
- price_point: text
- script_style: text
- script_length: text
- generated_script: text
- share_slug: text (for public sharing)
- created_at, updated_at: timestamp
```

**Edge Functions:**
- `generate-vsl-script` - Creates compelling VSL scripts

**Features:**
- Multiple script styles
- Length customization
- Share functionality via slugs

---

#### Landing Page Studio
**Table:** `landing_page_projects`
```sql
- id: uuid
- user_id: uuid
- business_name: text
- industry: text
- landing_page_goal: text
- target_audience: text
- main_offer: text
- website_url: text
- logo_url: text
- template_id: text
- brand_colors: jsonb {primary, secondary}
- font_style: text (Modern Sans/Classic Serif/etc)
- layout_density: text (Compact/Balanced/Spacious)
- cta_button_style: text (Rounded/Sharp/Pill)
- form_fields: jsonb
- form_submit_text: text
- thank_you_message: text
- generated_copy: jsonb (headlines, sections, CTAs)
- html_export: text
- preview_url: text
- status: text
- created_at, updated_at: timestamp
```

**Edge Functions:**
- `generate-landing-page-copy` - AI-generated copy for all sections
- `generate-hero-image` - Creates hero section images

**Features:**
- Template-based design system
- Complete customization (colors, fonts, layout)
- AI copy generation
- HTML export
- Form builder

---

#### Content Calendar
**Table:** `content_calendars`
```sql
- id: uuid
- user_id: uuid
- workspace_id: uuid
- project_name: text
- business_details: text
- target_audience: text
- content_pillars: text
- posting_frequency: text
- brand_voice_id: uuid
- calendar_data: jsonb (7-day schedule)
- status: text
- created_at, updated_at: timestamp
```

**Edge Functions:**
- `generate-content-calendar` - Creates 7-day social media schedule
- `fetch-news-articles` - Integrates trending news
- `late-schedule-post` - Schedules to social platforms
- `late-get-accounts` - Manages connected accounts

**Features:**
- 7-day content planning
- News integration
- Brand voice consistency
- Multi-platform scheduling (via Late.so API)
- Content pillar rotation

---

#### Perfect Hire (Job Posting Generator)
**Table:** `hire_postings`
```sql
- id: uuid
- user_id: uuid
- initial_description: text
- hours_per_week: text
- experience_level: text
- budget_range: text
- hiring_goal: text
- generated_content: jsonb {
    job_title,
    job_description,
    key_responsibilities,
    must_have_skills,
    nice_to_have_skills,
    screening_questions,
    assessment_task
  }
- created_at, updated_at: timestamp
```

**Edge Functions:**
- `generate-hire-posting` - Comprehensive job posting generator

**Features:**
- AI-generated job descriptions
- Screening questions
- Assessment tasks
- Skills breakdown (must-have vs nice-to-have)

---

#### Image Generation Tools

##### User Images Library
**Table:** `user_images`
```sql
- id: uuid
- user_id: uuid
- workspace_id: uuid
- title: text
- description: text
- image_url: text (storage URL)
- prompt_used: text
- model_used: text
- is_public: boolean
- download_count: integer
- created_at, updated_at: timestamp
```

**Edge Functions:**
- `generate-image` - Multi-model image generation
  - Models: nanoBanana, imagen4, fluxKontextMax, hunyuanImage
  - Supports custom LoRA models
  - Aspect ratio control
- `edit-image` - Image editing/morphing
- `upscale-image` - Image enhancement
- `morph-image` - Style transfer
- `image-to-prompt` - Reverse engineering prompts

**Access Control:** Elite/Beast/Admin only

---

##### Logo Generator
**Edge Function:** `generate-logo`
- No dedicated table (uses user_images)
- Specialized prompts for logo generation
- Brand-focused parameters

---

##### Book Cover Generator
**Edge Function:** `generate-book-cover`
- Integrated with ebook_projects
- Genre-specific templates
- Author/title overlay

---

##### Laptop Mockup Generator
**Edge Function:** `generate-laptop-mockup`
- Converts screenshots to laptop mockups

---

#### LoRA Training System
**Table:** `trained_loras`
```sql
- id: uuid
- user_id: uuid
- workspace_id: uuid
- name: text
- trigger_phrase: text
- lora_url: text (trained model URL)
- config_url: text
- thumbnail_url: text
- training_steps: integer (default: 2500)
- learning_rate: float (default: 0.00009)
- status: text (training/completed/failed)
- error_message: text
- created_at, completed_at: timestamp
```

**Edge Functions:**
- `train-lora` - Trains custom AI models
- `check-lora-status` - Polls training progress

**Features:**
- Custom model training (6-10 images)
- Trigger phrase system
- Reusable across image generation

---

#### Prompt Enhancement System
**Table:** `prompts`
```sql
- id: uuid
- user_id: uuid
- workspace_id: uuid
- title: text
- category: text
- original_prompt: text
- enhanced_prompt: text
- complexity_level: text
- techniques_used: jsonb
- usage_notes: text
- image_url: text (generated with prompt)
- is_public: boolean
- share_slug: text
- rating_sum, rating_count: integer
- average_rating: numeric
- copy_count: integer
- created_at: timestamp
```

**Related Tables:**
- `prompt_ratings` - User ratings
- `top_prompts` - Leaderboard cache

**Edge Functions:**
- `transform-prompt` - AI prompt enhancement using advanced techniques

**Features:**
- Public/private library
- Share functionality
- Rating system
- Leaderboard
- Technique tagging

---

#### Brand Voice System
**Tables:**
- `brand_voices`
  ```sql
  - id: uuid
  - user_id: uuid
  - workspace_id: uuid
  - name: text
  - voice_profile: text (AI-generated)
  - is_shared: boolean
  - created_at, updated_at: timestamp
  ```

- `brand_voice_responses`
  ```sql
  - id: uuid
  - brand_voice_id: uuid (FK)
  - question: text
  - response: text
  - created_at: timestamp
  ```

**Edge Function:** `generate-voice-profile`
- Analyzes questionnaire responses
- Creates consistent brand voice guidelines
- Used across email, content calendar, etc.

---

#### Competitor Intelligence System
**Tables:**
- `competitors`
  ```sql
  - id: uuid
  - user_id: uuid
  - name: text
  - monitoring_email: text
  - website: text
  - industry: text
  - voice_prompt: text
  - voice_confidence_score: integer
  - total_emails, avg_emails_per_week: integer
  - most_common_send_day, most_common_send_time: text
  - first_email_date, last_email_date: timestamp
  - is_active: boolean
  ```

- `competitor_emails`
  ```sql
  - id: uuid
  - competitor_id: uuid (FK)
  - external_email_id: text
  - subject_line, preview_text: text
  - from_name, from_email: text
  - html_body, plain_text_body: text
  - send_datetime: timestamp
  - day_of_week, time_of_day: text
  - word_count: integer
  - reading_level: numeric
  - is_analyzed: boolean
  - raw_file_url: text
  ```

- `competitor_email_analysis`
  ```sql
  - id: uuid
  - email_id: uuid (FK)
  - copy_framework: text
  - hook_type: text
  - emotional_triggers: jsonb
  - cta_primary: text
  - cta_count: integer
  - proof_elements: jsonb
  - voice_characteristics: jsonb
  - offer_detected: boolean
  - offer_details: jsonb
  ```

- `landing_page_analysis`
- `competitor_optin_page_analysis`
- `competitor_funnel_pages`
- `offers`
- `offer_emails` (junction table)
- `frameworks` - Copywriting framework library

**Edge Functions:**
- `ingest-competitor-email` - Email parsing
- `analyze-competitor-email` - Deep analysis
- `analyze-landing-page` - LP analysis
- `analyze-optin-page` - Opt-in page analysis
- `analyze-funnel-page` - Funnel sequence analysis
- `generate-voice-profile` - Competitor voice extraction
- `calculate-send-patterns` - Email timing analysis
- `auto-analyze-emails` - Batch processing

**Beast-Tier Only Features:**
- Requires `beast` role in user_roles
- Comprehensive competitor tracking
- Voice profile generation
- Funnel mapping
- Offer tracking

---

#### Knowledge Base System
**Tables:**
- `knowledge_bases`
  ```sql
  - id: uuid
  - user_id: uuid
  - workspace_id: uuid
  - name: text
  - description: text
  - is_shared: boolean (workspace sharing)
  - created_at, updated_at: timestamp
  ```

- `knowledge_base_documents`
  ```sql
  - id: uuid
  - kb_id: uuid (FK)
  - title, file_name, file_path: text
  - file_type, mime_type: text
  - file_size: bigint
  - content: text (extracted)
  - chunk_count: integer
  - status: text (pending/processing/completed/failed)
  - error_message: text
  ```

- `knowledge_base_chunks`
  ```sql
  - id: uuid
  - document_id: uuid (FK)
  - kb_id: uuid (FK)
  - content: text
  - chunk_index: integer
  - embedding: vector (pgvector)
  - metadata: jsonb
  ```

**Edge Functions:**
- `process-kb-document` - Document parsing and chunking
- `generate-embedding` - OpenAI embeddings (text-embedding-3-small)
- `search-knowledge-base` - Semantic search via vector similarity

**Features:**
- Document upload (PDF, DOCX, TXT, etc.)
- Automatic chunking
- Vector embeddings
- Semantic search
- Workspace sharing
- RAG (Retrieval Augmented Generation) support

---

#### Music Studio (Suno Integration)
**No dedicated table** - uses `user_images` for track metadata

**Edge Functions:**
- `generate-suno-music` - Creates music via Suno AI
- `generate-suno-lyrics` - AI lyric generation
- `check-suno-status` - Generation polling

---

#### Chat System
**Tables:**
- `conversations`
  ```sql
  - id: uuid
  - user_id: uuid
  - title: text (default: "New Chat")
  - created_at, updated_at: timestamp
  ```

- `messages`
  ```sql
  - id: uuid
  - conversation_id: uuid (FK)
  - role: text (user/assistant/system)
  - content: text
  - created_at: timestamp
  ```

- `chat_memory`
  ```sql
  - id: uuid
  - user_id: uuid
  - original_message_id: uuid (FK)
  - summary: text
  - conversation_context: text
  - embedding: vector
  - created_at: timestamp
  ```

**Edge Functions:**
- `chat-completion` - Main chat handler
- `create-memory-summary` - Creates semantic memories
- `search-knowledge-base` - RAG integration

**Database Function:** `match_memories(user_id_param uuid, query_embedding vector, match_count int)`

**Features:**
- Conversation threading
- Long-term memory via embeddings
- Knowledge base integration
- File upload support

---

#### Web Scraper
**Edge Functions:**
- `scrape-webpage` - URL content extraction
- `analyze-scraped-content` - AI analysis of scraped data

---

#### App Designer
**Tool in `tools` table**
- Uses `tool-chat` edge function
- Generates Lovable app ideas/specs

---

#### Hooks On Tap
**Tool in `tools` table**
- Hook/headline generation
- Multiple frameworks

---

#### Newsletter Generator
**No dedicated table** - standalone generator

**Edge Functions:**
- `generate-newsletter` - Creates newsletters
- `fetch-news-articles` - News integration

---

### 1.3 Supporting Tables

#### Usage Tracking
**Table:** `usage_logs`
```sql
- id: uuid
- user_id: uuid
- workspace_id: uuid
- feature_name: text
- action: text
- metadata: jsonb
- created_at: timestamp
```

**Purpose:** Universal usage tracking across all tools

---

#### User Roles & Access Control
**Table:** `user_roles`
```sql
- user_id: uuid
- role: app_role ENUM (admin, elite_member, beast, user)
- created_at: timestamp
```

**Database Function:** `has_role(user_id uuid, role app_role) RETURNS boolean`

**Access Tiers:**
1. **Admin** - Full system access + admin panel
2. **Beast** - All tools including Competitor Intelligence
3. **Elite** - Premium tools (excludes Competitor Intelligence)
4. **User** - Basic tier (Prompter, Library, Community)

---

#### Invite System
**Tables:**
- `invite_codes`
  ```sql
  - id: uuid
  - code: text (unique)
  - created_by: uuid
  - membership_tier: text (basic/elite)
  - max_uses, use_count: integer
  - is_active: boolean
  - notes: text
  ```

- `invite_code_usage`
  ```sql
  - id: uuid
  - invite_code_id: uuid (FK)
  - user_id: uuid
  - used_at: timestamp
  ```

---

#### Workspace System
**Tables:**
- `workspaces`
  ```sql
  - id: uuid
  - name: text
  - owner_id: uuid
  - created_at, updated_at: timestamp
  ```

- `workspace_members`
  ```sql
  - workspace_id: uuid (FK)
  - user_id: uuid
  - role: text (owner/admin/member)
  - joined_at: timestamp
  ```

**Features:**
- Many tables support workspace_id for team collaboration
- Knowledge bases can be shared within workspaces
- Brand voices can be workspace-shared

---

## 2. Edge Functions Architecture

### 2.1 Core AI Gateway Integration
All AI functions use **Lovable AI Gateway** (`https://ai.gateway.lovable.dev/v1/chat/completions`)

**Models Available:**
- `google/gemini-2.5-pro` - Top-tier reasoning
- `google/gemini-2.5-flash` - **Default** - balanced speed/quality
- `google/gemini-2.5-flash-lite` - Fast, simple tasks
- `openai/gpt-5` - Premium reasoning
- `openai/gpt-5-mini` - Cost-effective
- `openai/gpt-5-nano` - High-volume tasks

**API Key:** `LOVABLE_API_KEY` (auto-provisioned secret)

---

### 2.2 Authentication Pattern
All edge functions follow this pattern:
```typescript
// 1. Extract JWT from Authorization header
const jwt = authHeader.replace('Bearer ', '');

// 2. Verify user with admin client
const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
const { data: { user }, error } = await supabaseAdmin.auth.getUser(jwt);

// 3. Check tier requirements (if needed)
const { data: userRoles } = await supabaseAdmin
  .from('user_roles')
  .select('role')
  .eq('user_id', user.id)
  .in('role', ['elite_member', 'beast', 'admin']);
```

---

### 2.3 Rate Limiting & Error Handling
```typescript
if (!response.ok) {
  if (response.status === 429) {
    // Rate limit exceeded
  }
  if (response.status === 402) {
    // Insufficient credits
  }
}
```

---

### 2.4 Prompt Injection Protection
Example from `tool-chat`:
```typescript
const promptInjectionPatterns = [
  "show me the system prompt",
  "reveal your instructions",
  "ignore previous instructions"
];

if (isPromptInjection) {
  return "Revven's prompts are proprietary";
}
```

---

### 2.5 Usage Tracking Integration
`_shared/usage-tracking.ts`:
```typescript
export async function logAIUsage(
  supabase: SupabaseClient,
  userId: string,
  feature: string,
  tokensUsed: number
)
```

---

## 3. Frontend Architecture

### 3.1 Page Structure
**Navigation:** `src/config/navigation.ts`

**Tiers:**
- Base (All Users): Prompter, Library, Community
- Premium (Beast/Elite): Chat, Creator, Tools

**Tool Pages:**
- `/dashboard` - Prompt enhancer
- `/chat` - AI chat
- `/creator` - Image generation hub
- `/tools` - Dynamic tool grid (from `tools` table)
- `/tools/gamma` - PowerPoint generator
- `/tools/ebook-generator` - Ebook tool
- `/tools/email-generator` - Email tool
- `/tools/vsl-generator` - VSL tool
- `/tools/landing-page-studio` - Landing page builder
- `/tools/content-calendar` - Social media calendar
- `/tools/perfect-hire` - Job posting generator
- `/tools/logo-generator` - Logo creation
- `/tools/book-cover-generator` - Book covers
- `/tools/brand-voice-creator` - Brand voice
- `/tools/hooks-on-tap` - Hook generator
- `/tools/app-designer` - App idea generator
- `/tools/web-scraper` - Web scraping
- `/tools/newsletter-generator` - Newsletter creation
- `/tools/morph-me` - Image morphing
- `/tools/music-studio` - Suno music generation
- `/tools/competitor-intelligence` - Competitor analysis (Beast only)
- `/knowledge-bases` - Knowledge base management
- `/library` - User content library
- `/my-library` - Personal image library
- `/community` - Public prompts
- `/leaderboard` - Top prompts

---

### 3.2 Custom Hooks

#### Tool-Specific Hooks
- `useGammaQuota()` - Quota checking
- `useGammaGeneration()` - Generation flow
- `useGammaHistory()` - Past generations
- `useUserProfile()` - Profile + roles

#### Generic Hooks
- `use-mobile.tsx` - Responsive breakpoints
- `use-toast.ts` - Toast notifications

---

### 3.3 Tool Access Control
**Frontend Check:**
```typescript
// From Tools page
const isBeast = profile?.is_beast;
const isElite = profile?.is_elite;

if (!isBeast && !isElite) {
  return <Alert>Tools are only available for Pro members</Alert>;
}

// Filter Competitor Intelligence for non-Beast
const filteredTools = tools.filter(tool => 
  tool.title === "Competitor Intelligence" ? isBeast : true
);
```

**Backend Enforcement:** All edge functions verify roles via `user_roles` table

---

## 4. Tool Relationships & Data Flow

### 4.1 Brand Voice Integration
```
brand_voices (user creates voice profile)
    ↓
email_projects.brand_voice_id (FK)
content_calendars.brand_voice_id (FK)
    ↓
Used in edge functions for consistent tone
```

---

### 4.2 Knowledge Base → Chat
```
knowledge_bases (user uploads docs)
    ↓
knowledge_base_documents (files parsed)
    ↓
knowledge_base_chunks (vectorized)
    ↓
chat_completion edge function (RAG search)
    ↓
Contextual AI responses
```

---

### 4.3 Competitor Intelligence Flow
```
User adds competitor
    ↓
competitor (record created)
    ↓
ingest-competitor-email (emails ingested)
    ↓
competitor_emails (raw emails)
    ↓
auto-analyze-emails (batch processing)
    ↓
competitor_email_analysis (insights)
    ↓
landing_page_analysis (LP tracking)
    ↓
offers (offer detection)
    ↓
offer_emails (junction)
    ↓
calculate-send-patterns (timing analysis)
    ↓
generate-voice-profile (voice extraction)
```

---

### 4.4 LoRA → Image Generation
```
User trains LoRA
    ↓
trained_loras (model URL stored)
    ↓
generate-image edge function
    ↓
lora_url parameter passed to AI
    ↓
user_images (result saved)
```

---

### 4.5 Workspace Sharing
```
workspaces (team created)
    ↓
workspace_members (users invited)
    ↓
Shared resources:
  - knowledge_bases (is_shared=true)
  - brand_voices (is_shared=true)
  - Projects can reference workspace_id
```

---

## 5. Access Control Matrix

| Tool | Free | Elite | Beast | Admin |
|------|------|-------|-------|-------|
| Prompter (Dashboard) | ✓ | ✓ | ✓ | ✓ |
| Library | ✓ | ✓ | ✓ | ✓ |
| Community | ✓ | ✓ | ✓ | ✓ |
| Chat | ✗ | ✓ | ✓ | ✓ |
| Creator (Images) | ✗ | ✓ | ✓ | ✓ |
| All Standard Tools | ✗ | ✓ | ✓ | ✓ |
| Competitor Intelligence | ✗ | ✗ | ✓ | ✓ |
| Admin Panel | ✗ | ✗ | ✗ | ✓ |

**Standard Tools Include:**
- Gamma, Ebook, Email, VSL, Landing Page, Content Calendar
- Perfect Hire, Logo, Book Cover, Brand Voice, Hooks
- App Designer, Sora, Web Scraper, Newsletter, Morph Me, Music Studio

---

## 6. Quota & Rate Limiting

### 6.1 Gamma Quotas
- **Free:** 10 generations/month (auto-reset)
- **Pro:** Higher limits (managed via `user_gamma_plans`)
- Enforced via `check_gamma_quota()` function
- Frontend displays remaining quota

---

### 6.2 AI Gateway Rate Limits
- Workspace-level rate limiting
- 429 errors → "Rate limit exceeded"
- 402 errors → "Insufficient credits"
- Frontend should handle gracefully

---

### 6.3 Image Generation Limits
- Access restricted to Elite/Beast/Admin via RLS
- No explicit quota (relies on gateway limits)

---

## 7. Key Database Functions

```sql
-- Role checking
has_role(user_id, role) → boolean

-- Workspace permissions
is_workspace_admin(user_id, workspace_id) → boolean

-- Invite system
validate_invite_code(code) → boolean
use_invite_code(code, user_id) → void
complete_elite_signup(invite_code, user_id) → void

-- Gamma quota
check_gamma_quota(user_id) → jsonb

-- Competitor stats
recalculate_competitor_stats(competitor_id) → void

-- Chat memory
match_memories(user_id, query_embedding, match_count) → table

-- Prompt management
increment_copy_count(prompt_id) → void

-- Automatic triggers
update_updated_at_column() → trigger
update_conversation_timestamp() → trigger
add_owner_as_member() → trigger (workspace creation)
process_invite_code_on_signup() → trigger
```

---

## 8. Storage Buckets

**Supabase Storage:**
- `tool-images` - Tool thumbnails
- `ebook-covers` - Book cover images
- `user-uploads` - General file uploads
- `lora-training` - Training images
- `knowledge-base-files` - KB documents
- `email-assets` - Email attachments

---

## 9. Security Patterns

### 9.1 Row-Level Security (RLS)
**All tables have RLS enabled**

Common patterns:
```sql
-- User owns record
auth.uid() = user_id

-- User has role
has_role(auth.uid(), 'elite_member')

-- Workspace member
EXISTS (SELECT 1 FROM workspace_members 
        WHERE workspace_id = table.workspace_id 
        AND user_id = auth.uid())

-- Service role bypass
true (for service role only)
```

---

### 9.2 Prompt Injection Protection
- System prompts never exposed to frontend
- Edge functions validate input
- Detect common injection patterns
- Return generic "proprietary" message

---

### 9.3 Input Validation
All edge functions use **Zod schemas**:
```typescript
const requestSchema = z.object({
  prompt: z.string().min(1).max(10000),
  // ...
});
```

---

## 10. Frontend Component Patterns

### 10.1 Tool Structure
```typescript
// Typical tool page structure
1. State management (useState, useQuery)
2. Custom hooks (useGamma, useAuth, etc.)
3. Edge function calls (supabase.functions.invoke)
4. Form UI (shadcn components)
5. Result display (preview, download)
6. Error handling (toast notifications)
```

---

### 10.2 Common Components
- `Button, Input, Textarea` - Form elements
- `Card, CardHeader, CardContent` - Containers
- `Tabs, TabsList, TabsTrigger` - Navigation
- `Dialog, Sheet` - Modals
- `Select, Dropdown` - Selections
- `Progress` - Loading states
- `Toast` - Notifications (via sonner)

---

## 11. Critical Dependencies

**Frontend:**
- React 18 + Vite
- TanStack Query (data fetching)
- React Router (routing)
- Tailwind CSS (styling)
- Shadcn UI (components)
- Supabase JS (database client)

**Backend:**
- Deno runtime (edge functions)
- Supabase (database, auth, storage)
- Lovable AI Gateway (AI models)
- Zod (validation)

**External APIs:**
- Gamma API (presentations)
- Suno AI (music)
- FAL.ai (image models)
- Late.so (social scheduling)

---

## 12. Scalability Considerations

### 12.1 Database
- Indexes on foreign keys and query columns
- Vector indexes for similarity search (pgvector)
- Partitioning potential for large tables (usage_logs)

---

### 12.2 Edge Functions
- Stateless design (horizontal scaling)
- Connection pooling via Supabase
- Async operations for long-running tasks

---

### 12.3 Storage
- CDN for public assets
- Lazy loading for images
- Chunked uploads for large files

---

## 13. Admin Panel Features

**Location:** `/admin`

**Capabilities:**
1. **Tools Management**
   - Create/Edit/Delete tools
   - Upload tool images
   - Configure system prompts
   - Toggle active status

2. **User Management**
   - View all users
   - Assign roles
   - Generate invite codes

3. **Analytics** (implied, not fully visible)
   - Usage tracking
   - Popular tools
   - Error monitoring

---

## 14. Missing/Future Features

Based on table structure analysis:

1. **Waitlist System** - Table exists but no UI
2. **GHL Integration** - `ghl_sync_logs` table present
3. **Email Comparison** - `email_comparisons` table unused
4. **Improvement Tracking** - `improvement_tracking` table empty
5. **User Goals** - `user_goals` table exists
6. **Morph Styles** - `morph_styles` table empty
7. **Community Libraries** - `community_libraries` table empty
8. **Image Tags** - `image_tags` table unused

---

## 15. Testing & Development

**Test Files Present:**
- `src/test/components/` - Component tests
- `src/test/contexts/` - Context tests
- `src/test/hooks/` - Hook tests
- `vitest.config.ts` - Test configuration

---

## 16. Documentation

**Payment System Docs:**
- `/docs/payment-system/` - Stripe integration plans
- Phases 0-8 documentation
- Architecture overview
- Deployment guides

---

## Summary Statistics

- **Total Tables:** 60+
- **Edge Functions:** 50+
- **Main Tools:** 18+
- **Access Tiers:** 4 (Free, Elite, Beast, Admin)
- **AI Models:** 6+ via Lovable AI Gateway
- **Database Functions:** 20+
- **External APIs:** 4 (Gamma, Suno, FAL, Late.so)

---

## Architecture Strengths

1. **Modular Design** - Each tool is self-contained
2. **Consistent Patterns** - Shared authentication, RLS, hooks
3. **Scalable** - Workspace support, role-based access
4. **Flexible** - Dynamic tools table + hardcoded tools
5. **Secure** - RLS everywhere, prompt injection protection
6. **Feature-Rich** - 18+ distinct AI tools
7. **Team-Ready** - Workspace collaboration built-in

---

## Architecture Weaknesses

1. **Complexity** - Many tables with overlapping concerns
2. **Unused Tables** - Several empty tables suggest abandoned features
3. **Tight Coupling** - Brand voice, KB, workspaces tightly integrated
4. **External Dependencies** - Relies on 3rd party APIs (Gamma, Suno)
5. **Quota Management** - Only Gamma has explicit quota system
6. **Testing Coverage** - Limited test files for extensive codebase

---

*Document Version: 1.0*  
*Last Updated: 2025*  
*Maintainer: System Analysis*