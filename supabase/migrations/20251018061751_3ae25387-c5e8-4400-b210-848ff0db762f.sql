-- Make created_by nullable for system-created tools
ALTER TABLE tools ALTER COLUMN created_by DROP NOT NULL;