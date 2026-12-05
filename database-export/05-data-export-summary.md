# Database Data Export Summary
**Export Date:** November 11, 2025
**Database:** Revven (vihpcfsvmrknnbbjhaet)

---

## 📊 Data Volume Summary

| Table | Record Count | Notes |
|-------|--------------|-------|
| **profiles** | 1,287 | User accounts |
| **user_roles** | 1,450+ | Role assignments |
| **prompts** | 907 | AI prompts (transformed) |
| **competitors** | 8 | Competitor intelligence profiles |
| **competitor_emails** | 31+ | Monitored competitor emails |
| **workspaces** | 7 | Team workspaces |
| **knowledge_bases** | 46+ | KB documents/brand voices |
| **conversations** | 113+ | Chat conversations |
| **messages** | 24,000+ | Chat message history |
| **invite_codes** | 300+ | Invitation codes |
| **tools** | 267 | AI tools/assistants |
| **ebook_projects** | Large dataset | Generated ebooks |
| **user_images** | 2,500+ | Generated images (large base64 data) |
| **trained_loras** | 50+ | AI model trainings |
| **gamma_generations** | Unknown | Presentation generations |

---

## 🔍 Key Data Highlights

### Users & Authentication
- **1,287 total users** registered
- Mix of admin, elite_member, beast, and user roles
- Invite code system active with elite/basic tiers
- Affiliate tracking via `referrer_affiliate_link`

### AI Content Generation
- **907 prompts** created and enhanced
- Public/private prompt sharing system
- Rating system (sum, count, average)
- Copy tracking for popular prompts
- Categories: general, image, etc.

### Competitor Intelligence
- **Active monitoring** of Tony Robbins/Dean Graziosi, AI for Business, others
- Email analysis with voice profiling
- Send pattern analysis (time/day)
- Automated voice generation (80% confidence)

### Workspaces & Collaboration
- Team workspaces for AI4B Marketing Team, Family Account, etc.
- Workspace member management
- Knowledge base sharing within workspaces

### Tools & Templates
- **267 specialized AI tools** including:
  - Sora 2 Prompt Creator
  - Social Media Calendar
  - Book Cover Generator
  - App Designer
  - Email Generator
  - Newsletter Generator
  - VSL Generator
  - And many more...

---

## 💾 Data Export Options

### Option 1: Programmatic Export (Recommended)
Use the Python script in `04-generate-data-export.md` to:
```bash
python export_data.py --tables all --format json
```

### Option 2: Supabase CLI
```bash
supabase db dump --db-url "$DATABASE_URL" --data-only > full_data_export.sql
```

### Option 3: Custom Selective Export
Target specific tables based on your needs:
```sql
-- High-priority tables for backup
COPY profiles TO '/tmp/profiles.csv' CSV HEADER;
COPY prompts TO '/tmp/prompts.csv' CSV HEADER;
COPY user_roles TO '/tmp/user_roles.csv' CSV HEADER;
```

---

## ⚠️ Data Considerations

### Large Binary Data
- **user_images table** contains base64-encoded images (extremely large)
- **ebook_projects** has full book content in JSON (100KB+ per record)
- **competitor_emails** has full HTML email bodies

### Recommended Approach
1. **Metadata first**: Export all structural data (IDs, timestamps, counts)
2. **Binary data separate**: Store images/large content in object storage
3. **Incremental backup**: Schedule daily exports of new/changed records only

---

## 🔐 Sensitive Data

The following tables contain sensitive information:
- `profiles` - User emails, personal info
- `invite_codes` - Active invitation codes
- `user_roles` - Permission assignments
- `workspace_members` - Team access

**Recommendation**: Anonymize or exclude from public exports.

---

## 📈 Growth Metrics

Based on data analysis:
- **Average user engagement**: 0.7 prompts/user
- **Elite member conversion**: ~50% of users
- **Active workspaces**: 7 teams
- **AI tool library**: 267 specialized assistants

---

## 🚀 Next Steps

1. **Review this summary** for accuracy
2. **Choose export method** based on your needs
3. **Run export** for full data backup
4. **Store securely** with encryption
5. **Test restore** on dev environment

---

## 📝 Notes

- Export generated from live production database
- Counts are approximate (LIMIT 1000 on queries)
- Full dataset is several GB with binary data
- Contact admin for complete export access
