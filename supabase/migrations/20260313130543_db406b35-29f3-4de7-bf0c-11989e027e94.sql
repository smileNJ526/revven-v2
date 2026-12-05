UPDATE pending_music_jobs 
SET status = 'failed', 
    error_message = 'The music provider flagged your prompt. Artist names like "Adele" or "Amy Winehouse" are not allowed. Try describing the style instead (e.g., "soulful contralto female voice, jazz and blues feel").'
WHERE id = '6c5c9a1b-c9d5-4acd-92cd-76fd91371caf';