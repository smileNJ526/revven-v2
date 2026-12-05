CREATE OR REPLACE FUNCTION get_column_types(table_name TEXT)
RETURNS TABLE(column_name TEXT, data_type TEXT) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.attname::TEXT as column_name,
    format_type(a.atttypid, a.atttypmod)::TEXT as data_type
  FROM pg_attribute a
  JOIN pg_class c ON a.attrelid = c.oid
  JOIN pg_namespace n ON c.relnamespace = n.oid
  WHERE c.relname = table_name
    AND n.nspname = 'public'
    AND a.attnum > 0
    AND NOT a.attisdropped;
END;
$$;