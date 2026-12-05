# Database Migration Export Guide

## Quick Export for New Supabase Instance

This guide helps you export all data from Lovable Cloud to import into your new self-hosted Supabase dev environment.

## Prerequisites

1. **Get your connection details from Lovable Backend:**
   - Database URL (SUPABASE_DB_URL secret)
   - Service Role Key (SUPABASE_SERVICE_ROLE_KEY secret)

2. **Install tools:**
   ```bash
   # Install Supabase CLI
   npm install -g supabase
   
   # Or use pg_dump directly (requires PostgreSQL client)
   brew install postgresql  # macOS
   # or apt-get install postgresql-client  # Linux
   ```

## Method 1: Using Supabase CLI (Recommended)

### Step 1: Export Schema
```bash
# Set your project reference (from SUPABASE_URL: https://PROJECT_REF.supabase.co)
SUPABASE_PROJECT_REF="vihpcfsvmrknnbbjhaet"
SUPABASE_ACCESS_TOKEN="your_personal_access_token"

# Dump schema only
supabase db dump --project-ref $SUPABASE_PROJECT_REF --schema-only > schema.sql

# Dump data only
supabase db dump --project-ref $SUPABASE_PROJECT_REF --data-only > data.sql
```

### Step 2: Import to New Instance
```bash
# In your new Supabase project
supabase db push --project-ref YOUR_NEW_PROJECT_REF --file schema.sql
supabase db push --project-ref YOUR_NEW_PROJECT_REF --file data.sql
```

## Method 2: Using pg_dump (Direct PostgreSQL)

### Step 1: Get Connection String
From your Lovable Backend secrets, construct the connection string:
```
postgresql://postgres:[PASSWORD]@db.vihpcfsvmrknnbbjhaet.supabase.co:5432/postgres
```

### Step 2: Export Schema
```bash
pg_dump "postgresql://postgres:[PASSWORD]@db.vihpcfsvmrknnbbjhaet.supabase.co:5432/postgres" \
  --schema=public \
  --schema-only \
  --no-owner \
  --no-privileges \
  > schema.sql
```

### Step 3: Export Data
```bash
pg_dump "postgresql://postgres:[PASSWORD]@db.vihpcfsvmrknnbbjhaet.supabase.co:5432/postgres" \
  --schema=public \
  --data-only \
  --no-owner \
  --no-privileges \
  --column-inserts \
  > data.sql
```

### Step 4: Import to New Instance
```bash
# Connect to your new Supabase instance
psql "postgresql://postgres:[NEW_PASSWORD]@db.[NEW_PROJECT].supabase.co:5432/postgres" \
  -f schema.sql

psql "postgresql://postgres:[NEW_PASSWORD]@db.[NEW_PROJECT].supabase.co:5432/postgres" \
  -f data.sql
```

## Method 3: Python Script for Selective Export

Use the script below to export specific tables or handle large datasets in batches.

### Create export script:
```python
import os
from supabase import create_client

# Your Lovable Cloud credentials
SUPABASE_URL = "https://vihpcfsvmrknnbbjhaet.supabase.co"
SUPABASE_KEY = "your_service_role_key"  # Get from Lovable secrets

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

# Tables to export (ordered by dependencies)
TABLES = [
    'profiles',
    'user_roles',
    'invite_codes',
    'invite_code_usage',
    'workspaces',
    'workspace_members',
    'competitors',
    'competitor_emails',
    'competitor_email_analysis',
    'offers',
    'landing_page_analysis',
    'knowledge_bases',
    'knowledge_base_documents',
    'conversations',
    'messages',
    'chat_memory',
    'prompts',
    'ebook_projects',
    'user_images',
    'trained_loras',
    'gamma_generations',
    'user_gamma_plans',
    'tools',
    'brand_voices',
    'brand_voice_responses',
    'hire_postings',
    'content_calendars',
    'vsl_projects',
    'suggestions',
    'waitlist',
    'usage_logs'
]

def export_table_data(table_name):
    """Export a single table to SQL INSERT statements"""
    print(f"Exporting {table_name}...")
    
    # Fetch all data (handle pagination for large tables)
    offset = 0
    limit = 1000
    all_data = []
    
    while True:
        response = supabase.table(table_name).select("*").range(offset, offset + limit - 1).execute()
        if not response.data:
            break
        all_data.extend(response.data)
        if len(response.data) < limit:
            break
        offset += limit
    
    if not all_data:
        print(f"  No data in {table_name}")
        return ""
    
    # Generate INSERT statements
    sql = f"\n-- {table_name} ({len(all_data)} rows)\n"
    
    for row in all_data:
        columns = ', '.join(row.keys())
        values = []
        for value in row.values():
            if value is None:
                values.append('NULL')
            elif isinstance(value, str):
                # Escape single quotes
                escaped = value.replace("'", "''")
                values.append(f"'{escaped}'")
            elif isinstance(value, (dict, list)):
                # JSON columns
                import json
                values.append(f"'{json.dumps(value)}'::jsonb")
            else:
                values.append(str(value))
        
        values_str = ', '.join(values)
        sql += f"INSERT INTO {table_name} ({columns}) VALUES ({values_str});\n"
    
    return sql

# Export all tables
with open('full_data_export.sql', 'w') as f:
    f.write("-- Full Database Export\n")
    f.write("-- Generated from Lovable Cloud\n\n")
    
    for table in TABLES:
        try:
            sql = export_table_data(table)
            f.write(sql)
        except Exception as e:
            print(f"Error exporting {table}: {e}")

print("Export complete! Check full_data_export.sql")
```

### Run the script:
```bash
pip install supabase
python export_data.py
```

## Important Notes

1. **Large Tables**: Tables with many rows (messages: 4411, profiles: 1292, user_images: 702) may take time
2. **Binary Data**: user_images and other tables with file URLs will need separate handling for actual files
3. **Sequences**: After import, reset sequences:
   ```sql
   SELECT setval(pg_get_serial_sequence('table_name', 'id'), 
                 (SELECT MAX(id) FROM table_name));
   ```

4. **RLS Policies**: Don't forget to import RLS policies from `03-rls-policies.sql`
5. **Functions**: Import database functions from `02-database-functions.sql`

## Verification After Import

```sql
-- Check row counts match
SELECT 
  schemaname,
  tablename,
  n_tup_ins - n_tup_del as row_count
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY tablename;
```

## Next Steps After Export

1. Create new Supabase project
2. Run schema.sql
3. Run data.sql
4. Update RLS policies
5. Update environment variables in your app
6. Test authentication and data access
