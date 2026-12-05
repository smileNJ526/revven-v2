-- Create function to increment copy count for a prompt
CREATE OR REPLACE FUNCTION public.increment_copy_count(prompt_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.prompts
  SET copy_count = copy_count + 1
  WHERE id = prompt_id;
END;
$$;