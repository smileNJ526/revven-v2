-- Add LoRA columns to coloring_book_projects table
ALTER TABLE coloring_book_projects
ADD COLUMN IF NOT EXISTS lora_url TEXT,
ADD COLUMN IF NOT EXISTS lora_trigger_phrase TEXT;