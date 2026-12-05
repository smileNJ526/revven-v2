#!/bin/bash

# Quick Database Export Script for Lovable Cloud Migration
# Usage: ./quick-export.sh

set -e

echo "🚀 Lovable Cloud Database Export"
echo "================================="
echo ""

# Configuration
PROJECT_REF="vihpcfsvmrknnbbjhaet"
DB_HOST="db.${PROJECT_REF}.supabase.co"
DB_PORT="5432"
DB_NAME="postgres"
DB_USER="postgres"

# Get password from user
echo "Enter your database password (from SUPABASE_DB_URL secret):"
read -s DB_PASSWORD
echo ""

# Connection string
CONN_STRING="postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}"

echo "📦 Exporting schema..."
pg_dump "$CONN_STRING" \
  --schema=public \
  --schema-only \
  --no-owner \
  --no-privileges \
  --no-comments \
  > exported_schema.sql
echo "✅ Schema exported to: exported_schema.sql"

echo ""
echo "📦 Exporting data..."
pg_dump "$CONN_STRING" \
  --schema=public \
  --data-only \
  --no-owner \
  --no-privileges \
  --column-inserts \
  --disable-triggers \
  > exported_data.sql
echo "✅ Data exported to: exported_data.sql"

echo ""
echo "📦 Exporting full backup (with schema + data)..."
pg_dump "$CONN_STRING" \
  --schema=public \
  --no-owner \
  --no-privileges \
  > exported_full.sql
echo "✅ Full backup exported to: exported_full.sql"

echo ""
echo "🎉 Export complete!"
echo ""
echo "Files created:"
echo "  - exported_schema.sql (structure only)"
echo "  - exported_data.sql (data only)"
echo "  - exported_full.sql (everything)"
echo ""
echo "To import to new Supabase instance:"
echo "  psql 'postgresql://postgres:[NEW_PASSWORD]@db.[NEW_PROJECT].supabase.co:5432/postgres' -f exported_full.sql"
