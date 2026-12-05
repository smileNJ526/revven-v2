-- Create the transcriptions table for persisting audio transcription results.
-- Each row belongs to one authenticated user and stores the transcript,
-- an optional translation, and the format mode used.

CREATE TABLE IF NOT EXISTS public.transcriptions (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title           text        NOT NULL,
  transcript      text        NOT NULL,
  translated_text text,
  target_language text,
  format_mode     text        NOT NULL DEFAULT 'smart',
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.transcriptions ENABLE ROW LEVEL SECURITY;

-- Users can read, insert, update, and delete only their own rows.
CREATE POLICY "transcriptions_own"
  ON public.transcriptions
  USING  (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
