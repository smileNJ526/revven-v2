CREATE OR REPLACE FUNCTION public.infer_provider(p_model text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_model IS NULL OR p_model = '' THEN 'unknown'
    WHEN lower(p_model) LIKE 'claude%' THEN 'anthropic'
    WHEN lower(p_model) LIKE 'grok%' THEN 'xai'
    WHEN lower(p_model) LIKE 'whisper%'
      OR lower(p_model) LIKE 'gpt-%'
      OR lower(p_model) LIKE 'openai/%'
      OR lower(p_model) LIKE 'o3%'
      OR lower(p_model) LIKE 'o4%' THEN 'openai'
    WHEN lower(p_model) LIKE 'google/%' OR lower(p_model) LIKE 'gemini%' THEN 'lovable'
    WHEN lower(p_model) LIKE 'fal-%' THEN 'fal'
    WHEN lower(p_model) LIKE 'heygen%' THEN 'heygen'
    WHEN lower(p_model) LIKE 'kling%'
      OR lower(p_model) LIKE 'seedance%'
      OR lower(p_model) LIKE 'wan-%'
      OR lower(p_model) LIKE 'sora%'
      OR lower(p_model) LIKE 'pixverse%'
      OR lower(p_model) LIKE 'minimax%'
      OR lower(p_model) LIKE 'luma%' THEN 'kie'
    ELSE 'unknown'
  END
$$;

CREATE OR REPLACE FUNCTION public.admin_provider_spend(p_days integer DEFAULT 30)
RETURNS TABLE(
  day date,
  provider text,
  calls bigint,
  users bigint,
  input_tokens bigint,
  output_tokens bigint,
  cost_usd numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (ul.created_at AT TIME ZONE 'UTC')::date AS day,
    COALESCE(NULLIF(ul.metadata->>'provider', ''), public.infer_provider(ul.model_used)) AS provider,
    count(*)::bigint AS calls,
    count(DISTINCT ul.user_id)::bigint AS users,
    COALESCE(sum(ul.input_tokens), 0)::bigint AS input_tokens,
    COALESCE(sum(ul.output_tokens), 0)::bigint AS output_tokens,
    COALESCE(sum(ul.estimated_cost_usd), 0)::numeric AS cost_usd
  FROM public.usage_logs ul
  WHERE public.has_role(auth.uid(), 'admin')
    AND ul.created_at >= now() - make_interval(days => GREATEST(p_days, 1))
  GROUP BY 1, 2
  ORDER BY 1 DESC, 7 DESC
$$;

REVOKE ALL ON FUNCTION public.admin_provider_spend(integer) FROM public;
GRANT EXECUTE ON FUNCTION public.admin_provider_spend(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_provider_spend(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.infer_provider(text) TO authenticated, service_role;