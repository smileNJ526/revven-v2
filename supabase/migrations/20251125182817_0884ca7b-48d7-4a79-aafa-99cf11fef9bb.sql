-- Fix security: Set search_path for get_primary_key function
create or replace function get_primary_key(table_name text)
returns table(column_name text) 
language sql 
security definer
set search_path = public, pg_catalog
as $$
  select kcu.column_name
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu
    on tc.constraint_name = kcu.constraint_name
   and tc.table_schema = kcu.table_schema
  where tc.constraint_type = 'PRIMARY KEY'
    and tc.table_name = get_primary_key.table_name
    and tc.table_schema = 'public';
$$;