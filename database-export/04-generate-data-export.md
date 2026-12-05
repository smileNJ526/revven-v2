# Data Export Generator

## Overview
Your database contains **1,285 profiles**, **904 prompts**, **11 competitors**, **41 competitor emails**, and other data across multiple tables.

## Important: Data Export Approach

Due to the large volume of data (especially profiles with 1,285 records and prompts with 904 records), creating static SQL INSERT files would result in extremely large files that are difficult to manage.

### Recommended Approach: Use Supabase Migration Tool

The most efficient way to export and import your data is to use Supabase's built-in migration and seeding capabilities:

#### Option 1: Using Supabase CLI (Recommended)

```bash
# 1. Install Supabase CLI
npm install -g supabase

# 2. Login to your source Supabase project
supabase login

# 3. Link to your source project
supabase link --project-ref vihpcfsvmrknnbbjhaet

# 4. Pull the entire database (schema + data)
supabase db dump -f dump.sql --data-only

# 5. On your new Supabase project, apply the schema first
psql postgresql://[NEW_PROJECT_CONNECTION_STRING] < 01-complete-schema.sql
psql postgresql://[NEW_PROJECT_CONNECTION_STRING] < 02-database-functions.sql
psql postgresql://[NEW_PROJECT_CONNECTION_STRING] < 03-rls-policies.sql

# 6. Then import the data
psql postgresql://[NEW_PROJECT_CONNECTION_STRING] < dump.sql
```

#### Option 2: Using pg_dump Directly

```bash
# Export data from source
pg_dump "postgresql://postgres.[YOUR_PROJECT_REF].supabase.co:5432/postgres" \
  --data-only \
  --no-owner \
  --no-privileges \
  -f data-export.sql

# Import to target
psql "postgresql://postgres.[NEW_PROJECT_REF].supabase.co:5432/postgres" \
  -f data-export.sql
```

#### Option 3: Generate INSERT Statements Programmatically

If you need custom INSERT statements, here's a Python script that connects to your database and generates them:

```python
#!/usr/bin/env python3
"""
Data Export Generator for Supabase
Generates SQL INSERT statements for all tables
"""

import os
from supabase import create_client, Client

# Configuration
SUPABASE_URL = "https://vihpcfsvmrknnbbjhaet.supabase.co"
SUPABASE_KEY = "your-service-role-key"  # Use service role key

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# Tables to export (in dependency order)
TABLES = [
    'profiles',
    'user_roles',
    'custom_categories',
    'invite_codes',
    'invite_code_usage',
    'prompts',
    'prompt_ratings',
    'competitors',
    'competitor_emails',
    'competitor_email_analysis',
    'offers',
    'offer_emails',
    'landing_page_analysis',
    'competitor_funnel_pages',
    'my_emails',
    'my_email_analysis',
    'recommendations_given',
    'frameworks',
    'workspaces',
    'workspace_members',
    'knowledge_bases',
    'knowledge_base_documents',
    'knowledge_base_chunks',
    'brand_voices',
    'brand_voice_responses',
    'conversations',
    'messages',
    'chat_memory',
    'ebook_projects',
    'landing_page_projects',
    'hire_postings',
    'user_images',
    'image_packs',
    'pack_items',
    'trained_loras',
    'tools',
    'user_goals',
    'user_gamma_plans',
    'gamma_generations',
    'user_video_plans'
]

def escape_sql_value(value):
    """Escape SQL values for INSERT statements"""
    if value is None:
        return 'NULL'
    if isinstance(value, bool):
        return 'true' if value else 'false'
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, dict) or isinstance(value, list):
        import json
        return f"'{json.dumps(value).replace("'", "''")}'"
    # String - escape single quotes
    return f"'{str(value).replace("'", "''")}'"

def generate_insert_statements(table_name):
    """Generate INSERT statements for a table"""
    print(f"Exporting {table_name}...")
    
    # Fetch all data
    response = supabase.table(table_name).select("*").execute()
    data = response.data
    
    if not data:
        print(f"  No data in {table_name}")
        return ""
    
    print(f"  Found {len(data)} records")
    
    # Get column names from first record
    columns = list(data[0].keys())
    column_list = ", ".join(columns)
    
    # Generate INSERT statements
    inserts = []
    inserts.append(f"-- Inserting {len(data)} records into {table_name}")
    
    for record in data:
        values = [escape_sql_value(record.get(col)) for col in columns]
        value_list = ", ".join(values)
        inserts.append(f"INSERT INTO public.{table_name} ({column_list}) VALUES ({value_list});")
    
    return "\n".join(inserts)

def main():
    """Generate all data export files"""
    for table in TABLES:
        try:
            sql = generate_insert_statements(table)
            if sql:
                filename = f"04-data-export-{table}.sql"
                with open(filename, 'w') as f:
                    f.write(sql)
                print(f"✓ Created {filename}")
        except Exception as e:
            print(f"✗ Error exporting {table}: {e}")

if __name__ == "__main__":
    main()
```

## Tables to Export

Your database contains these tables with data:

1. **profiles** (1,285 records) - User profiles
2. **user_roles** - User role assignments
3. **invite_codes** - Invitation codes
4. **invite_code_usage** - Code usage tracking
5. **prompts** (904 records) - AI prompts
6. **prompt_ratings** - Prompt ratings
7. **competitors** (11 records) - Competitor tracking
8. **competitor_emails** (41 records) - Competitor emails
9. **competitor_email_analysis** - Email analysis
10. **offers** - Tracked offers
11. **offer_emails** - Offer email associations
12. **landing_page_analysis** - Landing page data
13. **competitor_funnel_pages** - Funnel page tracking
14. **my_emails** - User emails
15. **my_email_analysis** - User email analysis
16. **recommendations_given** - Recommendations
17. **frameworks** - Email frameworks
18. **workspaces** - Team workspaces
19. **workspace_members** - Workspace memberships
20. **knowledge_bases** - Knowledge bases
21. **knowledge_base_documents** - KB documents
22. **knowledge_base_chunks** - KB chunks with embeddings
23. **brand_voices** - Brand voice profiles
24. **brand_voice_responses** - Brand voice answers
25. **conversations** - Chat conversations
26. **messages** - Chat messages
27. **chat_memory** - Chat memory with embeddings
28. **ebook_projects** - Ebook projects
29. **landing_page_projects** - Landing page projects
30. **hire_postings** - Job postings
31. **user_images** - User image library
32. **image_packs** - Image pack collections
33. **pack_items** - Pack item associations
34. **trained_loras** - Trained LoRA models
35. **tools** - Custom tools
36. **user_goals** - User goals
37. **user_gamma_plans** - Gamma quotas
38. **gamma_generations** - Gamma generation history
39. **user_video_plans** - Video generation quotas
40. **custom_categories** - Custom categories

## Next Steps

Choose one of the options above based on your needs:

- **Quick & Complete**: Use Option 1 (Supabase CLI) for the most reliable migration
- **Direct Database Access**: Use Option 2 (pg_dump) if you have direct PostgreSQL access
- **Custom Export**: Use Option 3 (Python script) if you need to modify or filter the data during export

All approaches will preserve your data relationships and integrity.
