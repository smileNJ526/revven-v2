-- Drop the existing foreign key constraint to allow orphaned profiles
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;

-- Re-add constraint that allows NULL values and doesn't enforce strict FK
-- This allows the profile to exist without a corresponding auth.users entry
ALTER TABLE profiles
ADD CONSTRAINT profiles_id_fkey 
FOREIGN KEY (id) REFERENCES auth.users(id) 
ON DELETE SET NULL
DEFERRABLE INITIALLY DEFERRED
NOT VALID;