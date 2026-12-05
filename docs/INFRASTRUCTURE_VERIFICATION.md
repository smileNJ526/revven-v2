# Infrastructure Verification & Regression Prevention Guide

## Overview

This document outlines the infrastructure verification and regression prevention system designed to catch issues before they reach production.

## Problem Solved

Regressions can occur from:
1. Database migrations breaking existing queries
2. Storage RLS policies being lost after migrations
3. Edge functions failing silently after updates
4. Schema changes breaking API contracts

## Solution Components

### 1. Regression Test Suite

**Edge Function:** `/functions/v1/regression-test`

Comprehensive test suite that validates:
- Database table structure and accessibility
- Storage bucket existence and configuration
- RLS policy integrity
- Edge function deployment status
- Critical database functions

**Usage:**
```tsx
import { useRegressionTest } from '@/hooks/useRegressionTest';

const { runTests, isLoading, result } = useRegressionTest();
await runTests();
```

### 2. Idempotent Storage Policies

All storage policies use the `DROP POLICY IF EXISTS` + `CREATE POLICY` pattern:
```sql
DROP POLICY IF EXISTS "policy_name" ON storage.objects;
CREATE POLICY "new_policy_name" ON storage.objects ...
```

### 3. Infrastructure Health Check

**Function:** `public.check_storage_infrastructure()`

Returns JSON report of bucket and policy status.

**Edge Function:** `/functions/v1/admin-health-check`

### 4. React Hooks for Admin Panel

- `useRegressionTest()` - Run full regression suite
- `useInfrastructureHealthCheck()` - Quick infrastructure check

## Critical Infrastructure Registry

### Required Storage Buckets

| Bucket | Public | Purpose |
|--------|--------|---------|
| avatars | true | User profile images |
| chat-documents | false | Chat file uploads |
| chat-images | true | Chat image attachments |
| knowledge-base-docs | false | KB document storage |
| landing-page-logos | true | LP logo uploads |
| lora-training | false | LoRA training data |
| music-tracks | true | Generated music files |
| prompt-images | true | Generated images |
| user-images | true | User image library |
| user-library | false | Private user files |
| user-uploads | true | General uploads |

### Critical Database Tables

| Table | Purpose |
|-------|---------|
| profiles | User profiles |
| prompts | User prompts |
| conversations | Chat conversations |
| messages | Chat messages |
| knowledge_bases | Knowledge bases |
| campaigns | Email campaigns |
| landing_page_projects | Landing pages |
| ebook_projects | E-books |
| user_images | Image library |
| user_videos | Video library |

### Critical Edge Functions

| Function | Auth Required |
|----------|---------------|
| chat-completion | Yes |
| generate-image | Yes |
| generate-video | Yes |
| transform-prompt | Yes |
| process-document | Yes |
| search-knowledge-base | Yes |
| serve-landing-page | No |

## Pre-Deployment Checklist

Before any deployment:

- [ ] Run regression tests from Admin Panel
- [ ] Verify all tests pass (0 failures)
- [ ] Review any warnings
- [ ] Check edge function logs for errors
- [ ] Test critical user flows manually

## Post-Migration Checklist

After database migrations:

- [ ] Run regression tests immediately
- [ ] Verify storage buckets exist
- [ ] Check RLS policies are intact
- [ ] Test file uploads in affected features
- [ ] Verify database functions work

## Troubleshooting

### Test failures

1. Check specific test name and message
2. Review edge function logs
3. Verify database connectivity
4. Check for recent migration issues

### "Failed to upload" errors

1. Run infrastructure health check
2. Verify bucket exists
3. Check RLS policies for bucket
4. Ensure user path matches policy

### Edge function not responding

1. Check function is in config.toml
2. Verify function was deployed
3. Review function logs
4. Check for syntax errors in function code
