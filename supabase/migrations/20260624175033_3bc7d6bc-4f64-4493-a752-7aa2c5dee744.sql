
CREATE OR REPLACE FUNCTION public.get_affiliate_link_by_user_id(_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT affiliate_link FROM public.profiles WHERE id = _user_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_affiliate_link_by_user_id(uuid) TO anon, authenticated;
