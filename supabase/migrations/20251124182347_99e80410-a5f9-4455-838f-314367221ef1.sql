-- Drop the incorrect foreign key constraint
ALTER TABLE public.user_video_plans 
DROP CONSTRAINT IF EXISTS user_video_plans_user_id_fkey;

-- Add the correct foreign key constraint referencing profiles table
ALTER TABLE public.user_video_plans
ADD CONSTRAINT user_video_plans_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES public.profiles(id) 
ON DELETE CASCADE;