-- Create function to increment prompts transformed counter
CREATE OR REPLACE FUNCTION public.increment_prompts_transformed(user_id_param UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET total_prompts_transformed = total_prompts_transformed + 1
  WHERE id = user_id_param;
END;
$$;