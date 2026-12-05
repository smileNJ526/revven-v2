-- Add elite_member to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'elite_member';