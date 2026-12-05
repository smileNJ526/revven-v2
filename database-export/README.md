# Database Export Scripts

This directory contains a complete export of your database schema and structure.

## Overview

Your database contains **1,285 profiles**, **904 prompts**, **11 competitors**, **41 competitor emails**, and other data.

## Files

### 01-complete-schema.sql
Contains all table definitions (CREATE TABLE statements), indexes, and enables RLS.
**Run this FIRST** before any other scripts.

### 02-database-functions.sql
Contains all database functions used throughout the system.
**Run this SECOND** after the schema is created.

### 03-rls-policies.sql
Contains all Row Level Security policies for data protection.
**Run this THIRD** after functions are created.

### 04-generate-data-export.md
Contains detailed instructions and tools for exporting your data.
**READ THIS** for data export options.

## Import Order (CRITICAL)

```bash
# 1. Schema (tables, indexes)
psql your_database < 01-complete-schema.sql

# 2. Functions
psql your_database < 02-database-functions.sql

# 3. RLS Policies
psql your_database < 03-rls-policies.sql

# 4. Data (see 04-generate-data-export.md for options)
# Choose one of the recommended approaches
```

## Important Notes

### Prerequisites
- Target Supabase project must have `pgvector` extension enabled
- Run: `CREATE EXTENSION IF NOT EXISTS vector;`
- Must have `app_role` enum type defined

### Manual Steps Required
1. **Enable Extensions** in target database:
   ```sql
   CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
   CREATE EXTENSION IF NOT EXISTS "vector";
   ```

2. **Auth Trigger Setup**: After importing, connect the `handle_new_user` trigger to auth.users:
   ```sql
   CREATE TRIGGER on_auth_user_created
     AFTER INSERT ON auth.users
     FOR EACH ROW
     EXECUTE FUNCTION public.handle_new_user();
   ```

### Data Volume
Based on your current data:
- **Profiles**: 1,285 records
- **Prompts**: 904 records  
- **Competitors**: 11 records
- **Competitor Emails**: 41 records
- **Workspaces**: 7 records
- **Knowledge Bases**: 46 records
- And many more tables across 40+ tables

### What's NOT Included
- ❌ Supabase auth.users table (managed by Supabase)
- ❌ Storage bucket files (download separately via Supabase Storage)
- ❌ Environment secrets (configure manually in new project)
- ❌ Realtime subscriptions config

### Data Export Strategy

Due to the large data volume (1,285+ profiles alone), we provide **multiple export options**:

1. **Recommended**: Use Supabase CLI's `db dump` command for complete data export
2. **Alternative**: Use `pg_dump` directly with PostgreSQL connection
3. **Custom**: Use provided Python script to generate filtered INSERT statements

**See `04-generate-data-export.md` for detailed instructions on all three approaches.**

### Why Not Static SQL Files?

With 1,285 profiles and 904 prompts, static INSERT files would be:
- Extremely large (hundreds of MB)
- Difficult to manage and review
- Slow to execute
- Hard to debug if issues arise

The programmatic approaches in `04-generate-data-export.md` are more efficient and reliable.

## Complete Migration Process

### Step 1: Export Schema (Files Already Created ✓)
```bash
psql your_new_db < 01-complete-schema.sql
psql your_new_db < 02-database-functions.sql
psql your_new_db < 03-rls-policies.sql
```

### Step 2: Export Data (Choose One Method)

**Method A: Supabase CLI (Recommended)**
```bash
# Link to source project
supabase link --project-ref vihpcfsvmrknnbbjhaet

# Dump data only
supabase db dump -f data.sql --data-only

# Import to new project
psql your_new_db < data.sql
```

**Method B: pg_dump Direct**
```bash
pg_dump "postgresql://postgres.SOURCE_REF.supabase.co:5432/postgres" \
  --data-only --no-owner --no-privileges -f data.sql
psql your_new_db < data.sql
```

**Method C: Python Script (Custom)**
```bash
# Use the script in 04-generate-data-export.md
python3 generate-data-export.py

# Import generated files
psql your_new_db < 04-data-export-profiles.sql
psql your_new_db < 04-data-export-prompts.sql
# ... etc
```

## Security

- All RLS policies are preserved
- User roles and permissions are maintained
- Passwords and auth data remain in Supabase auth system

## Verification After Import

```sql
-- Check table counts
SELECT 'profiles' as table_name, COUNT(*) FROM profiles
UNION ALL
SELECT 'prompts', COUNT(*) FROM prompts
UNION ALL
SELECT 'competitors', COUNT(*) FROM competitors;

-- Verify RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';

-- Test a simple query
SELECT COUNT(*) FROM profiles;
```

## Next Steps

1. ✅ Schema files created (01, 02, 03)
2. 📖 Read `04-generate-data-export.md` for data export instructions
3. 🎯 Choose your preferred export method
4. ▶️ Run schema scripts on target database
5. 📥 Export and import your data
6. ✔️ Verify data integrity in new database
