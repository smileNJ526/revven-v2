-- Drop existing old_users table
DROP TABLE IF EXISTS public.old_users CASCADE;

-- Create old_users table with email and is_migrated columns
CREATE TABLE public.old_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  is_migrated boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.old_users ENABLE ROW LEVEL SECURITY;

-- Create index on email for faster lookups
CREATE INDEX idx_old_users_email ON public.old_users(email);

-- Create index on is_migrated for filtering
CREATE INDEX idx_old_users_is_migrated ON public.old_users(is_migrated);

-- RLS Policies
CREATE POLICY "Service role can manage old_users"
  ON public.old_users
  FOR ALL
  USING (true)
  WITH CHECK (true);