-- Fix foreign key constraint on invite_codes.used_by to allow user deletion
-- When a user is deleted, set the used_by field to NULL instead of blocking the deletion

-- Drop the existing constraint
ALTER TABLE public.invite_codes 
DROP CONSTRAINT IF EXISTS invite_codes_used_by_fkey;

-- Recreate the constraint with ON DELETE SET NULL
ALTER TABLE public.invite_codes
ADD CONSTRAINT invite_codes_used_by_fkey 
FOREIGN KEY (used_by) 
REFERENCES auth.users(id) 
ON DELETE SET NULL;

-- Also fix the created_by foreign key constraint
ALTER TABLE public.invite_codes 
DROP CONSTRAINT IF EXISTS invite_codes_created_by_fkey;

ALTER TABLE public.invite_codes
ADD CONSTRAINT invite_codes_created_by_fkey 
FOREIGN KEY (created_by) 
REFERENCES auth.users(id) 
ON DELETE SET NULL;