-- Create a function to calculate prompt master leaderboard
-- This combines average rating quality with total rating volume
-- Formula: average_rating * LOG(total_ratings + 1) gives more weight to quality
-- but also rewards volume with logarithmic scaling

CREATE OR REPLACE FUNCTION get_prompt_master_leaderboard()
RETURNS TABLE (
  user_id UUID,
  display_name TEXT,
  total_ratings BIGINT,
  average_rating NUMERIC,
  prompt_count BIGINT,
  score NUMERIC
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.user_id,
    COALESCE(prof.display_name, 'Anonymous') as display_name,
    SUM(p.rating_count)::BIGINT as total_ratings,
    ROUND(AVG(p.average_rating), 2) as average_rating,
    COUNT(p.id)::BIGINT as prompt_count,
    ROUND(AVG(p.average_rating) * LOG(SUM(p.rating_count) + 1), 2) as score
  FROM prompts p
  LEFT JOIN profiles prof ON p.user_id = prof.id
  WHERE p.is_public = true 
    AND p.rating_count > 0
  GROUP BY p.user_id, prof.display_name
  HAVING SUM(p.rating_count) > 0
  ORDER BY score DESC, total_ratings DESC
  LIMIT 5;
END;
$$;