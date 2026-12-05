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
  ordered AS (
    SELECT tablename::text AS table_name, 0 AS depth
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN (SELECT child FROM fk_deps)

    UNION ALL

    SELECT f.child, o.depth + 1
    FROM ordered o
    JOIN fk_deps f ON f.parent = o.table_name
  )
  SELECT table_name
  FROM (
    SELECT DISTINCT ON (table_name) table_name, depth
    FROM ordered
    ORDER BY table_name, depth
  ) sub
  ORDER BY depth, table_name;
$$;