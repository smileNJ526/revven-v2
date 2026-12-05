-- Add affiliate_link column to profiles table
ALTER TABLE public.profiles
ADD COLUMN affiliate_link text;

-- Create function to get affiliate link by invite code
CREATE OR REPLACE FUNCTION public.get_affiliate_link_by_invite_code(invite_code_param text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  creator_affiliate_link text;
BEGIN
  -- Get the affiliate link of the user who created the invite code
  SELECT p.affiliate_link INTO creator_affiliate_link
  FROM public.invite_codes ic
  JOIN public.profiles p ON ic.created_by = p.id
  WHERE ic.code = invite_code_param
  LIMIT 1;
  
  RETURN creator_affiliate_link;
END;
$$;