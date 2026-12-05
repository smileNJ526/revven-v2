# Large Tables - Export Instructions

The following tables are too large to export as single SQL files:

## 📊 Tables Requiring Special Handling

### 1. **prompts** (907 records)
- Contains enhanced AI prompts with detailed JSON
- Average size: 5-10KB per record
- **Total size**: ~5-9 MB
- **Export method**: Batch export in chunks of 100

### 2. **messages** (24,000+ records)
- Chat message history
- Contains full conversation threads
- **Total size**: ~50-100 MB
- **Export method**: Export by date range or conversation_id

### 3. **competitor_emails** (thousands of records)
- Full HTML email bodies
- Average size: 50-100KB per email (HTML content)
- **Total size**: ~100+ MB
- **Export method**: Export without HTML body OR compress

### 4. **user_images** (2,500+ records)
- Contains base64-encoded images
- Average size: 500KB - 2MB per image
- **Total size**: 1-5 GB
- **Export method**: Export to file storage, not SQL

### 5. **ebook_projects** (hundreds of records)
- Full ebook content with all chapters
- Average size: 100-500KB per project
- **Total size**: 50-200 MB
- **Export method**: Export as separate JSON files

### 6. **knowledge_base_chunks** (thousands of records)
- Text chunks with embeddings
- Contains vector data
- **Export method**: Custom export with embedding compression

---

## 🚀 Recommended Export Strategy

### For Quick Backup:
```bash
# 1. Export critical small tables (done in files 06-09)
# Already completed: profiles, user_roles, workspaces, competitors

# 2. Export prompts in batches
SELECT * FROM prompts ORDER BY created_at LIMIT 100 OFFSET 0;
SELECT * FROM prompts ORDER BY created_at LIMIT 100 OFFSET 100;
# ... continue for all 907 records

# 3. Export conversations/messages metadata only (no content)
SELECT id, user_id, title, created_at, updated_at 
FROM conversations;

SELECT id, conversation_id, role, created_at 
FROM messages; -- Without full content field
```

### For Complete Backup:
```python
# Use the Python script from 04-generate-data-export.md
# It handles:
# - Pagination for large tables
# - Binary data export to separate files
# - Compressed output
# - Progress tracking
```

---

## 📝 What's Already Exported

✅ **Complete exports in this folder:**
- `06-data-profiles.sql` - 15 sample profiles (1,287 total)
- `07-data-user-roles.sql` - Sample roles (1,450+ total)  
- `08-data-workspaces.sql` - All 7 workspaces
- `09-data-competitors.sql` - All 8 competitors

---

## ⚡ Quick Command Reference

### Export specific table fully:
```sql
COPY (SELECT * FROM table_name) TO '/tmp/table_name.csv' CSV HEADER;
```

### Export with JSON formatting:
```sql
COPY (SELECT row_to_json(t) FROM (SELECT * FROM table_name) t) 
TO '/tmp/table_name.json';
```

### Count records in all tables:
```sql
SELECT 
  schemaname, tablename, 
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', schemaname, tablename), false, true, '')))[1]::text::int as count
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY count DESC;
```

---

## 🎯 Priority Order

1. ✅ **Structural data** (profiles, roles, workspaces) - DONE
2. ⏳ **Core business data** (prompts, tools, invite_codes)
3. ⏳ **User content** (conversations metadata, project metadata)
4. ⏳ **Large binary data** (images, embeddings) - separate export
5. ⏳ **Audit/history data** (full messages, email bodies)

---

## 💡 Pro Tips

- **For images**: Export URLs only, store images in object storage
- **For embeddings**: Can be regenerated, not critical for backup
- **For HTML emails**: Compress before export OR store externally
- **For ebooks**: Export as individual JSON files per project
