CREATE OR REPLACE FUNCTION get_generated_columns(table_name TEXT)
RETURNS TABLE(column_name TEXT) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT a.attname::TEXT
  FROM pg_attribute a
  JOIN pg_class c ON a.attrelid = c.oid
  JOIN pg_namespace n ON c.relnamespace = n.oid
  WHERE c.relname = table_name
    AND n.nspname = 'public'
    AND a.attgenerated != ''
    AND NOT a.attisdropped;
END;
$$;