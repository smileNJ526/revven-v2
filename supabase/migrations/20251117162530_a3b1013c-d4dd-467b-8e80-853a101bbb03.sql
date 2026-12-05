CREATE OR REPLACE FUNCTION public.get_public_tables()
RETURNS TABLE(table_name text)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH RECURSIVE fk_deps AS (
    SELECT
      conrelid::regclass::text AS child,
      confrelid::regclass::text AS parent
    FROM pg_constraint
    WHERE contype = 'f'
      AND connamespace = 'public'::regnamespace
  ),
  all_tables AS (
    SELECT tablename::text AS table_name
    FROM pg_tables
    WHERE schemaname = 'public'
  ),
  ordered AS (
    -- Start with all root tables (tables with no parents)
    SELECT 
      table_name, 
      0 AS depth
    FROM all_tables
    WHERE table_name NOT IN (SELECT child FROM fk_deps)

    UNION ALL

    -- Recursively add child tables
    SELECT 
      f.child, 
      o.depth + 1
    FROM ordered o
    JOIN fk_deps f ON f.parent = o.table_name
  ),
  -- Combine ordered tables with any isolated tables
  all_with_depth AS (
    SELECT table_name, COALESCE(MIN(depth), 999) AS min_depth
    FROM all_tables
    LEFT JOIN ordered USING (table_name)
    GROUP BY table_name
  )
  SELECT table_name
  FROM all_with_depth
  ORDER BY min_depth, table_name;
$$;