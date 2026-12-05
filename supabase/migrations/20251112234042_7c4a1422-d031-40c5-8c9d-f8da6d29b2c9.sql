-- Add generation_mode column to coloring_book_projects table
ALTER TABLE coloring_book_projects 
ADD COLUMN generation_mode TEXT DEFAULT 'automatic';