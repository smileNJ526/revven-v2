-- Add size column to coloring_book_projects table
ALTER TABLE coloring_book_projects 
ADD COLUMN IF NOT EXISTS size TEXT NOT NULL DEFAULT '8.5x11';