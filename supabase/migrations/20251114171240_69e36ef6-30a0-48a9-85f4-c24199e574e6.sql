-- Function to get complete schema DDL for a given schema
CREATE OR REPLACE FUNCTION public.get_schema_ddl(schema_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  ddl_output text := '';
  table_record record;
  column_record record;
  constraint_record record;
  index_record record;
BEGIN
  -- Loop through all tables in the specified schema
  FOR table_record IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = schema_name
    ORDER BY tablename
  LOOP
    -- Start CREATE TABLE statement
    ddl_output := ddl_output || 'CREATE TABLE ' || schema_name || '.' || table_record.tablename || ' (' || E'\n';
    
    -- Add columns
    FOR column_record IN
      SELECT 
        column_name,
        data_type,
        character_maximum_length,
        column_default,
        is_nullable,
        udt_name
      FROM information_schema.columns
      WHERE table_schema = schema_name
        AND table_name = table_record.tablename
      ORDER BY ordinal_position
    LOOP
      ddl_output := ddl_output || '  ' || column_record.column_name || ' ';
      
      -- Add data type
      IF column_record.data_type = 'USER-DEFINED' THEN
        ddl_output := ddl_output || column_record.udt_name;
      ELSIF column_record.character_maximum_length IS NOT NULL THEN
        ddl_output := ddl_output || column_record.data_type || '(' || column_record.character_maximum_length || ')';
      ELSE
        ddl_output := ddl_output || column_record.data_type;
      END IF;
      
      -- Add default value
      IF column_record.column_default IS NOT NULL THEN
        ddl_output := ddl_output || ' DEFAULT ' || column_record.column_default;
      END IF;
      
      -- Add NOT NULL constraint
      IF column_record.is_nullable = 'NO' THEN
        ddl_output := ddl_output || ' NOT NULL';
      END IF;
      
      ddl_output := ddl_output || ',' || E'\n';
    END LOOP;
    
    -- Add table constraints (primary keys, foreign keys, unique, check)
    FOR constraint_record IN
      SELECT
        tc.constraint_name,
        tc.constraint_type,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name,
        pg_get_constraintdef(pgc.oid) AS constraint_def
      FROM information_schema.table_constraints tc
      LEFT JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      LEFT JOIN information_schema.constraint_column_usage ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      LEFT JOIN pg_constraint pgc
        ON pgc.conname = tc.constraint_name
      WHERE tc.table_schema = schema_name
        AND tc.table_name = table_record.tablename
      ORDER BY tc.constraint_type DESC
    LOOP
      ddl_output := ddl_output || '  CONSTRAINT ' || constraint_record.constraint_name || ' ';
      ddl_output := ddl_output || constraint_record.constraint_def || ',' || E'\n';
    END LOOP;
    
    -- Remove trailing comma and newline, close table definition
    ddl_output := rtrim(ddl_output, ',' || E'\n') || E'\n);' || E'\n\n';
    
    -- Add indexes for this table
    FOR index_record IN
      SELECT indexdef
      FROM pg_indexes
      WHERE schemaname = schema_name
        AND tablename = table_record.tablename
        AND indexname NOT LIKE '%_pkey'
    LOOP
      ddl_output := ddl_output || index_record.indexdef || ';' || E'\n';
    END LOOP;
    
    ddl_output := ddl_output || E'\n';
  END LOOP;
  
  RETURN ddl_output;
END;
$$;