# Application Review Checklist

## Overview
This is a comprehensive checklist for reviewing the Revven application - a prompt engineering and AI tools platform with user management, authentication, and subscription tiers.

---

## 1. Authentication & User Management

### 1.1 Authentication Flow
- [ ] **Sign Up Process**
  - Users sign up with email/password
  - Auto-confirm email is enabled (check Supabase auth settings)
  - Profile is created automatically on sign up
  - Test: Create a new account and verify profile creation in `profiles` table

- [ ] **Sign In Process**
  - Email/password authentication
  - Session management via Supabase
  - Test: Sign in with existing credentials

- [ ] **Password Reset**
  - Route: `/reset-password`
  - Test: Request password reset and complete flow

- [ ] **Protected Routes**
  - All authenticated routes wrapped in `<ProtectedRoute>`
  - Redirects to landing page if not authenticated
  - Shows loading spinner during auth check
  - Test: Try accessing protected routes while logged out

### 1.2 User Roles System
- [ ] **Role Architecture**
  - Roles stored in `user_roles` table (NOT in profiles)
  - Role enum: `app_role` with values: 'admin', 'moderator', 'user', 'elite_member'
  - Security definer function: `has_role(user_id, role)` for role checking
  - Test: Query user_roles table to see role assignments

- [ ] **Role Checking**
  - Function: `has_role(_user_id uuid, _role app_role)` returns boolean
  - Used in RLS policies throughout the database
  - NEVER check roles client-side (security vulnerability)
  - Test: Verify role checks are server-side only

- [ ] **Admin Role**
  - Can manage all invite codes
  - Can create/update/delete tools
  - Can view all invite requests
  - Can manage top prompts
  - Can view waitlist
  - Test: Verify admin can access Admin page at `/admin`

- [ ] **Elite Member Role**
  - Access to Tools page (`/tools`)
  - Can view public prompts in Community
  - Can create elite invite codes
  - Test: Verify elite member access to restricted features

### 1.3 Profile Management
- [ ] **Profile Table Structure**
  - `id` (uuid, references auth.users)
  - `email` (text, required)
  - `display_name` (text, optional)
  - `avatar_url` (text, optional)
  - `available_invites` (integer, default 5)
  - `total_prompts_transformed` (integer, default 0)
  - `affiliate_link` (text, optional)
  - `referrer_affiliate_link` (text, optional)
  - `is_admin` (boolean, DEPRECATED - use user_roles instead)

- [ ] **Profile RLS Policies**
  - Users can view their own profile
  - Users can update their own profile
  - Users can insert their own profile
  - ⚠️ WARNING: "Block anonymous access to profiles" policy allows ALL authenticated users to view all profiles (security issue)

- [ ] **profiles_with_roles View**
  - Combines profile data with role information
  - Includes `is_elite` calculated field
  - Used for checking user permissions
  - Test: Query this view to see user role aggregations

---

## 2. Application Pages & Routes

### 2.1 Public Routes
- [ ] **Landing Page** (`/`)
  - Marketing/home page
  - Test: Access without authentication

- [ ] **Beta Page** (`/beta`)
  - Beta program information
  - Test: Access and review content

- [ ] **Pro Page** (`/pro`)
  - Pro membership information
  - Test: Access and review content

- [ ] **Shared Prompt** (`/share/:slug`)
  - Public sharing of prompts via slug
  - Test: Create shared prompt and access via slug

- [ ] **Reset Password** (`/reset-password`)
  - Password reset flow
  - Test: Complete password reset

### 2.2 Protected Routes (Require Authentication)
- [ ] **Welcome Page** (`/welcome`)
  - First-time user onboarding
  - Test: Check if shown to new users

- [ ] **Dashboard** (`/dashboard`)
  - Main user dashboard
  - Overview of user activity
  - Test: Verify data displays correctly

- [ ] **My Prompts** (`/my-prompts`)
  - User's personal prompt library
  - CRUD operations on user's prompts
  - Test: Create, read, update, delete prompts

- [ ] **Library** (`/library`)
  - Browse top/featured prompts
  - Access to prompt templates
  - Test: Browse and interact with library content

- [ ] **Community** (`/community`)
  - Public prompts shared by users
  - Only accessible to elite members
  - Test: Verify elite member can access, regular user cannot

- [ ] **Leaderboard** (`/leaderboard`)
  - Rankings of top prompt creators
  - Test: Verify leaderboard displays correctly

- [ ] **Invites** (`/invites`)
  - Manage invite codes
  - Create new invite codes (if user has available invites)
  - View invite usage
  - Test: Create invite code and track usage

- [ ] **Profile** (`/profile`)
  - Edit user profile information
  - Manage account settings
  - Test: Update profile fields and verify changes

- [ ] **Admin** (`/admin`)
  - Admin dashboard (admin role only)
  - Manage users, invites, waitlist
  - Test: Verify only admins can access

- [ ] **App Designer** (`/app-designer`)
  - Special feature (review implementation)
  - Test: Access and test functionality

### 2.3 Hidden/Special Routes
- [ ] **Creator** (`/creator`)
  - Content creation interface
  - Test: Access and verify functionality

- [ ] **Tools** (`/tools`)
  - AI tools directory (elite members only)
  - Displays active tools from database
  - Test: Verify elite member can view tools

- [ ] **Tool Detail** (`/tools/:id`)
  - Individual tool interface
  - Chat interface with system prompts
  - Test: Select tool and test chat functionality

- [ ] **404 Not Found** (`*`)
  - Catch-all for undefined routes
  - Test: Access non-existent route

---

## 3. Core Features

### 3.1 Prompt Engineering System

#### Prompts Table
- [ ] **Table Structure**
  - `id` (uuid, primary key)
  - `user_id` (uuid, owner)
  - `original_prompt` (text, required)
  - `enhanced_prompt` (text, required)
  - `title` (text, optional)
  - `category` (text, optional)
  - `complexity_level` (text, optional)
  - `usage_notes` (text, optional)
  - `techniques_used` (jsonb, optional)
  - `image_url` (text, optional)
  - `is_public` (boolean, default false)
  - `share_slug` (text, unique for sharing)
  - `copy_count` (integer, tracks usage)
  - `rating_sum`, `rating_count`, `average_rating` (rating system)
  - `created_at` (timestamp)

- [ ] **RLS Policies**
  - Users can view their own prompts
  - Users can insert/update/delete their own prompts
  - Elite members can view public prompts
  - Test: Create prompt as user, verify visibility

- [ ] **Prompt Features**
  - Create new prompts with AI enhancement
  - Edit existing prompts
  - Delete prompts
  - Share prompts publicly (generates share_slug)
  - Copy prompts from community
  - Rate prompts
  - Test: Full CRUD cycle + sharing

#### Top Prompts
- [ ] **Table Structure**
  - Admin-curated featured prompts
  - Same fields as prompts but admin-managed
  - `is_featured` flag
  - `view_count` tracking
  - `created_by_admin_id` for attribution

- [ ] **RLS Policies**
  - Anyone can view (public)
  - Only admins can insert/update/delete
  - Test: Verify public can view, only admin can modify

#### Prompt Ratings
- [ ] **Table Structure**
  - `id` (uuid)
  - `prompt_id` (uuid, references prompts)
  - `user_id` (uuid, rater)
  - `rating` (integer, 1-5)
  - Unique constraint on (user_id, prompt_id)

- [ ] **RLS Policies**
  - Anyone can view ratings
  - Users can insert/update their own ratings
  - Test: Rate a prompt multiple times, verify only one rating exists

#### Custom Categories
- [ ] **Table Structure**
  - User-defined prompt categories
  - `name` (text, required)
  - `color` (text, optional)
  - `user_id` (owner)

- [ ] **RLS Policies**
  - Users can CRUD their own categories
  - Test: Create custom category and use with prompts

### 3.2 Tools System

#### Tools Table
- [ ] **Table Structure**
  - `id` (uuid, primary key)
  - `title` (text, required)
  - `description` (text, optional)
  - `system_prompt` (text, required - defines tool behavior)
  - `image_url` (text, optional)
  - `is_active` (boolean, controls visibility)
  - `created_by` (uuid, creator)
  - `created_at`, `updated_at` (timestamps)

- [ ] **RLS Policies**
  - Anyone can view active tools
  - Only admins can create/update/delete tools
  - Test: Verify tool creation requires admin role

- [ ] **Tool Features**
  - AI chat interface powered by system prompts
  - Edge function: `tool-chat` handles conversations
  - Test: Open tool, send messages, verify responses

#### Tool Implementation
- [ ] **Frontend (Tool.tsx)**
  - Chat interface
  - Message history
  - System prompt integration
  - Test: Full conversation flow

- [ ] **Backend (supabase/functions/tool-chat)**
  - Receives messages and tool context
  - Calls AI with system prompt
  - Returns AI responses
  - Test: Monitor edge function logs

### 3.3 Invite System

#### Invite Codes Table
- [ ] **Table Structure**
  - `id` (uuid)
  - `code` (text, unique invite code)
  - `created_by` (uuid, creator)
  - `membership_tier` ('basic' or 'elite')
  - `max_uses` (integer, usage limit)
  - `use_count` (integer, current usage)
  - `is_active` (boolean)
  - `notes` (text, optional)
  - `used_at`, `used_by` (deprecated, use invite_code_usage)

- [ ] **RLS Policies**
  - Admins can view/create/update all codes
  - Users can view their own codes
  - Users can create basic codes (if available_invites > 0)
  - Admins and elite members can create elite codes
  - Test: Create invite as user, verify available_invites decrements

#### Invite Code Usage
- [ ] **Table Structure**
  - `id` (uuid)
  - `invite_code_id` (uuid, references invite_codes)
  - `user_id` (uuid, who used the code)
  - `used_at` (timestamp)

- [ ] **RLS Policies**
  - Users can view their own usage
  - Admins can view all usage
  - No INSERT policy (handled server-side)
  - Test: Use invite code, verify usage record created

#### Invite Requests
- [ ] **Table Structure**
  - `id` (uuid)
  - `user_id` (uuid, requester)
  - `message` (text, optional)
  - `status` ('pending', 'approved', 'rejected')
  - `resolved_by` (uuid, admin who resolved)
  - `resolved_at` (timestamp)

- [ ] **RLS Policies**
  - Users can view their own requests
  - Users can create requests
  - Admins can view/update all requests
  - Test: Create invite request, admin approves/rejects

### 3.4 Waitlist System

#### Waitlist Table
- [ ] **Table Structure**
  - `id` (uuid)
  - `email` (text, required)
  - `created_at` (timestamp)

- [ ] **RLS Policies**
  - Anyone can join (insert)
  - ⚠️ Admins can view (uses deprecated is_admin field)
  - Test: Join waitlist without authentication

- [ ] **Security Issues**
  - Admin check uses profiles.is_admin (deprecated)
  - Should use has_role(auth.uid(), 'admin'::app_role)
  - Test: Verify admin can view waitlist

---

## 4. Backend Services (Edge Functions)

### 4.1 AI Content Generation
- [ ] **generate-content**
  - Purpose: AI content generation
  - Test: Trigger from appropriate UI

- [ ] **generate-app-prompt**
  - Purpose: Generate prompts for app creation
  - Test: Verify functionality

- [ ] **transform-prompt**
  - Purpose: Transform/enhance user prompts
  - Used in prompt creation flow
  - Test: Create new prompt and verify enhancement

- [ ] **image-to-prompt**
  - Purpose: Generate prompts from images
  - Test: Upload image and generate prompt

### 4.2 Image Generation
- [ ] **generate-image**
  - Purpose: General image generation
  - Test: Generate image from prompt

- [ ] **generate-hero-image**
  - Purpose: Hero image generation
  - Test: Generate hero image

- [ ] **generate-laptop-mockup**
  - Purpose: Create laptop mockups
  - Test: Generate mockup

### 4.3 Video Generation
- [ ] **generate-video**
  - Purpose: Video content generation
  - Test: Generate video

### 4.4 Tool Chat
- [ ] **tool-chat**
  - Purpose: Power the AI tools chat interface
  - Receives: tool_id, messages array
  - Returns: AI responses based on tool's system_prompt
  - Test: Chat with a tool, monitor logs

### 4.5 App Creation
- [ ] **create-lovable-app**
  - Purpose: Create Lovable applications
  - Test: Trigger app creation flow

### 4.6 External Integrations
- [ ] **sync-ghl-contact**
  - Purpose: Sync contacts with GoHighLevel
  - ⚠️ Security: URL validation implemented (whitelist: services.leadconnectorhq.com, hooks.leadconnectorhq.com)
  - Requires: GHL_WEBHOOK_URL secret
  - Test: Verify webhook validation works

- [ ] **sync-ghl-waitlist**
  - Purpose: Sync waitlist with GoHighLevel
  - Test: Add waitlist entry, verify sync

---

## 5. Security Review

### 5.1 Critical Security Issues
- [ ] **❌ Profile Access Policy**
  - Issue: "Block anonymous access to profiles" policy actually allows ALL authenticated users to view all profiles
  - Location: `profiles` table RLS
  - Current: `USING (true)` - allows everyone
  - Fix Needed: Remove this policy or change to `USING (auth.uid() = id)`
  - Impact: HIGH - Privacy violation

- [ ] **⚠️ Waitlist Admin Access**
  - Issue: Uses deprecated `profiles.is_admin` field
  - Location: `waitlist` table RLS policy "Admins can view waitlist"
  - Should Use: `has_role(auth.uid(), 'admin'::app_role)`
  - Impact: MEDIUM - Admin access may fail

- [ ] **✅ Webhook URL Validation**
  - Location: `sync-ghl-contact` edge function
  - Status: FIXED - Domain whitelist and HTTPS validation implemented
  - Test: Try using non-whitelisted domain

### 5.2 Role-Based Access Control (RBAC)
- [ ] **Role Storage**
  - ✅ Roles stored in separate `user_roles` table (correct)
  - ✅ Uses security definer function `has_role()`
  - ✅ Function prevents RLS recursion
  - Test: Verify role checks work across all features

- [ ] **Admin Checks**
  - Review all admin-only features
  - Ensure all use `has_role(auth.uid(), 'admin'::app_role)`
  - NEVER check client-side storage
  - Test: Try accessing admin features as regular user

- [ ] **Elite Member Checks**
  - Tools page requires elite membership
  - Community page requires elite membership
  - Check: `has_role(auth.uid(), 'elite_member'::app_role)`
  - Test: Access as non-elite user

### 5.3 RLS Policy Audit
- [ ] **User Data Isolation**
  - Prompts: ✅ Users can only access their own
  - Custom Categories: ✅ Users can only access their own
  - Profiles: ❌ All authenticated users can view all profiles
  - Invite Codes: ✅ Users can only view their own
  - Test: Try accessing another user's data

- [ ] **Public Data Access**
  - Top Prompts: ✅ Public read access (intended)
  - Tools: ✅ Public read for active tools (intended)
  - Waitlist: ✅ Public insert (intended)
  - Test: Access without authentication

- [ ] **Privileged Operations**
  - All admin operations use `has_role()`: Review each
  - No INSERT policies bypass checks: Verify
  - Update/delete restricted to owners: Verify
  - Test: Attempt privileged operations as regular user

### 5.4 Authentication Security
- [ ] **Session Management**
  - Uses Supabase auth (secure)
  - Auto-confirm email enabled (check if intended)
  - Test: Session expiration and refresh

- [ ] **Password Security**
  - Handled by Supabase (bcrypt)
  - Password reset flow secure
  - Test: Password reset with valid/invalid tokens

### 5.5 Data Validation
- [ ] **Input Validation**
  - Check all forms for validation
  - SQL injection prevented (using Supabase client)
  - XSS prevention in user-generated content
  - Test: Submit malicious input

- [ ] **Rate Limiting**
  - Check if implemented on edge functions
  - Consider adding for expensive operations
  - Test: Rapid-fire requests

---

## 6. Database Schema Review

### 6.1 Data Integrity
- [ ] **Foreign Keys**
  - Review all relationships
  - Ensure cascading deletes where appropriate
  - Test: Delete user, verify cleanup

- [ ] **Constraints**
  - Unique constraints (email, share_slug, etc.)
  - Check constraints for data validation
  - Not null constraints on required fields
  - Test: Violate constraints, verify error handling

- [ ] **Indexes**
  - Review for performance
  - Common query patterns indexed
  - Test: Check slow query log

### 6.2 Data Consistency
- [ ] **Rating Calculations**
  - `rating_sum`, `rating_count`, `average_rating` updated correctly
  - Consider database triggers for automatic updates
  - Test: Rate prompt, verify aggregates

- [ ] **Invite Count Management**
  - `available_invites` decrements on code creation
  - `use_count` on invite_codes increments
  - Test: Full invite lifecycle

- [ ] **Timestamps**
  - `created_at` defaults to now()
  - `updated_at` triggers on update
  - Test: Create/update records, verify timestamps

---

## 7. Frontend Architecture

### 7.1 Component Structure
- [ ] **Navigation Component**
  - Responsive navigation
  - Role-based menu items
  - Test: Different user roles see different menus

- [ ] **Authentication Components**
  - AuthModal for login/signup
  - AuthContext for global auth state
  - ProtectedRoute wrapper
  - Test: Full auth flow

- [ ] **UI Components (Shadcn)**
  - Button, Card, Dialog, etc.
  - Consistent design system
  - Test: Component variants and states

### 7.2 State Management
- [ ] **React Query**
  - Used for server state
  - Caching and refetching
  - Test: Network tab for request deduplication

- [ ] **Context API**
  - AuthContext for user state
  - Test: User state persists across navigation

### 7.3 Routing
- [ ] **React Router**
  - All routes defined in App.tsx
  - Protected routes wrapped correctly
  - 404 handling
  - Test: Navigation between all pages

---

## 8. Configuration & Environment

### 8.1 Supabase Configuration
- [ ] **supabase/config.toml**
  - Auto-configured by Lovable Cloud
  - DO NOT edit manually
  - Review: Auth settings, database settings

- [ ] **Environment Variables (.env)**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
  - `VITE_SUPABASE_PROJECT_ID`
  - Auto-configured, DO NOT edit manually

- [ ] **Supabase Client (src/integrations/supabase/client.ts)**
  - Auto-generated
  - DO NOT edit manually
  - Test: Client connects successfully

- [ ] **Supabase Types (src/integrations/supabase/types.ts)**
  - Auto-generated from database schema
  - DO NOT edit manually
  - Update: Runs on database migrations

### 8.2 Secrets Management
- [ ] **Required Secrets**
  - Check if GHL_WEBHOOK_URL is configured (for GHL integration)
  - Check for any API keys needed by edge functions
  - Test: Edge functions don't fail due to missing secrets

---

## 9. Testing Checklist

### 9.1 User Flows
- [ ] **New User Onboarding**
  1. Sign up with email/password
  2. Profile created automatically
  3. Redirected to welcome page
  4. Receive 5 available invites
  5. Can navigate to dashboard

- [ ] **Prompt Creation Flow**
  1. Go to "My Prompts"
  2. Create new prompt
  3. AI enhances prompt
  4. Save to library
  5. Share publicly
  6. Access via share link

- [ ] **Invite Code Flow**
  1. User has available_invites > 0
  2. Navigate to Invites page
  3. Create invite code
  4. available_invites decrements
  5. Share code with someone
  6. New user signs up with code
  7. Membership tier applied
  8. Usage tracked in invite_code_usage

- [ ] **Tools Usage Flow** (Elite Members)
  1. Elite member navigates to /tools
  2. Sees active tools
  3. Clicks on a tool
  4. Opens chat interface
  5. Sends messages
  6. Receives AI responses based on system prompt

- [ ] **Admin Workflows**
  1. Admin creates top prompt
  2. Admin manages invite codes
  3. Admin views waitlist
  4. Admin creates/edits tools
  5. Admin resolves invite requests

### 9.2 Edge Cases
- [ ] **Authentication Edge Cases**
  - Expired session behavior
  - Multiple concurrent sessions
  - Sign out and revisit protected route

- [ ] **Data Edge Cases**
  - Create prompt with empty fields
  - Rate same prompt twice
  - Use invite code at max_uses
  - Create invite with 0 available_invites

- [ ] **UI Edge Cases**
  - Very long prompt text
  - Special characters in input
  - Mobile responsive behavior
  - Slow network conditions

### 9.3 Performance Testing
- [ ] **Page Load Times**
  - Dashboard loads < 2s
  - Library loads < 3s
  - Community loads < 3s

- [ ] **Database Queries**
  - No N+1 queries
  - Proper use of indexes
  - Monitor slow query log

- [ ] **Asset Loading**
  - Images optimized
  - Lazy loading where appropriate
  - Bundle size reasonable

---

## 10. Deployment & Monitoring

### 10.1 Deployment Checklist
- [ ] **Pre-Deployment**
  - All security issues resolved
  - Database migrations applied
  - Environment variables configured
  - Edge functions deployed

- [ ] **Post-Deployment**
  - Test all critical flows in production
  - Monitor error logs
  - Check database connections
  - Verify edge functions work

### 10.2 Monitoring
- [ ] **Application Monitoring**
  - Console errors
  - Network request failures
  - User authentication issues

- [ ] **Database Monitoring**
  - Query performance
  - Connection pool usage
  - Storage usage

- [ ] **Edge Function Monitoring**
  - Function invocations
  - Error rates
  - Execution times
  - Cold starts

---

## 11. Documentation & Maintenance

### 11.1 Code Documentation
- [ ] **Component Documentation**
  - Props documented
  - Complex logic explained
  - Test: Can another developer understand the code?

- [ ] **Database Documentation**
  - Table purposes clear
  - Column meanings documented
  - RLS policies explained

- [ ] **API Documentation**
  - Edge function contracts defined
  - Request/response formats documented
  - Error codes documented

### 11.2 Maintenance Tasks
- [ ] **Regular Updates**
  - Dependencies updated
  - Security patches applied
  - Database backups verified

- [ ] **Technical Debt**
  - Remove deprecated `is_admin` field from profiles
  - Migrate all admin checks to use has_role()
  - Fix profile access RLS policy
  - Refactor any duplicated code

---

## 12. Quick Reference

### Key Files to Review
```
src/
├── App.tsx                      # Main routing
├── contexts/AuthContext.tsx     # Auth state management
├── pages/                       # All page components
│   ├── Admin.tsx               # Admin dashboard
│   ├── Tools.tsx               # Tools directory
│   ├── Tool.tsx                # Individual tool
│   ├── MyPrompts.tsx           # User prompts
│   ├── Community.tsx           # Public prompts
│   └── ...
├── components/
│   ├── Navigation.tsx          # Main navigation
│   ├── AuthModal.tsx           # Login/signup
│   └── ProtectedRoute.tsx      # Route protection
supabase/
├── functions/                   # Edge functions
│   ├── tool-chat/              # Tool chat handler
│   ├── transform-prompt/       # Prompt enhancement
│   ├── sync-ghl-contact/       # GHL integration
│   └── ...
└── config.toml                  # Supabase config
```

### Database Tables Priority
1. **user_roles** - Role system (critical)
2. **profiles** - User data
3. **prompts** - Core feature
4. **tools** - Core feature
5. **invite_codes** - User growth
6. **top_prompts** - Content
7. **waitlist** - Marketing

### Critical Functions
- `has_role(user_id, role)` - Role checking
- Authentication via Supabase Auth
- Edge function: `tool-chat` - Powers AI tools

### Security Priorities
1. ❌ FIX: Profile access policy (HIGH)
2. ⚠️ FIX: Waitlist admin check (MEDIUM)
3. ✅ VERIFIED: Webhook URL validation (DONE)
4. Review all RLS policies
5. Audit all admin checks use has_role()

---

## Completion Checklist

### Phase 1: Security (CRITICAL)
- [ ] Fix profile access RLS policy
- [ ] Update waitlist admin check to use has_role()
- [ ] Audit all admin checks across application
- [ ] Test role-based access control thoroughly

### Phase 2: Functionality
- [ ] Test all user flows end-to-end
- [ ] Verify all edge functions work correctly
- [ ] Test error handling and edge cases
- [ ] Verify data consistency across features

### Phase 3: Performance
- [ ] Review database query performance
- [ ] Check bundle sizes and load times
- [ ] Test on slow networks
- [ ] Verify mobile responsiveness

### Phase 4: Documentation
- [ ] Document all features for users
- [ ] Update technical documentation
- [ ] Create admin guide
- [ ] Prepare deployment runbook

---

## Notes & Observations

### Deprecated Features
- `profiles.is_admin` field - replaced by user_roles system
- `invite_codes.used_at`, `used_by` - use invite_code_usage table

### Missing Features to Consider
- Rate limiting on expensive operations
- User activity logging
- Analytics integration
- Email notifications
- Content moderation for public prompts

### Performance Considerations
- Consider implementing pagination for large lists
- Add loading states for slow operations
- Optimize image loading
- Cache frequently accessed data

---

**Last Updated:** 2025-10-14
**Review Status:** Initial Draft
**Next Review Date:** [Set based on your schedule]