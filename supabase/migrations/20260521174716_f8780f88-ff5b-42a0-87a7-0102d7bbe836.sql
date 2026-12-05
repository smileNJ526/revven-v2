
-- Refund failed avatar video generations for Shilpi (d87f9e83-a182-405b-88db-95de3331848e)
-- 4 jobs failed with "This generation took too long" — refund the matching usage_logs

WITH refunded AS (
  DELETE FROM public.usage_logs
  WHERE id IN (
    'c2623de8-060c-4168-8734-00008c736c3e',
    '436625c6-df29-4530-be8e-815fd7ca31cc',
    '518fb206-6fe0-4f1c-af84-8554c8cfa134',
    '8c0eb688-364c-4924-9e96-d6e77123a33b'
  )
  RETURNING id
)
INSERT INTO public.usage_logs (user_id, feature_type, model_used, input_tokens, output_tokens, total_tokens, estimated_cost_usd, metadata)
SELECT
  'd87f9e83-a182-405b-88db-95de3331848e'::uuid,
  'video_generation_refund',
  'refund',
  0, 0, 0, 0,
  jsonb_build_object(
    'reason', 'avatar video timed out — manual support refund',
    'refunded_log_id', id,
    'ticket', 'shilpi support request'
  )
FROM refunded;
