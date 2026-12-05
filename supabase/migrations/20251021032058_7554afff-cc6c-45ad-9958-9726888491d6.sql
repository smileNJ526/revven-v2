-- Add monthly and annual pricing columns to vsl_projects table
ALTER TABLE vsl_projects 
ADD COLUMN monthly_price numeric,
ADD COLUMN annual_price numeric;