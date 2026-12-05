-- Create morph_styles table for managing transformation styles
CREATE TABLE public.morph_styles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  prompt TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.morph_styles ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Anyone can view active styles
CREATE POLICY "Anyone can view active styles"
ON public.morph_styles FOR SELECT
USING (is_active = true);

-- Admins can view all styles
CREATE POLICY "Admins can view all styles"
ON public.morph_styles FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Admins can insert styles
CREATE POLICY "Admins can insert styles"
ON public.morph_styles FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Admins can update styles
CREATE POLICY "Admins can update styles"
ON public.morph_styles FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Admins can delete styles
CREATE POLICY "Admins can delete styles"
ON public.morph_styles FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Add trigger for updated_at
CREATE TRIGGER update_morph_styles_updated_at
  BEFORE UPDATE ON public.morph_styles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert the 6 existing hardcoded styles
INSERT INTO public.morph_styles (name, thumbnail_url, prompt, display_order, created_by, is_active) 
VALUES 
  ('Anime Style', 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=300&h=300&fit=crop', 'Transform this person into an anime character with vibrant colors, large expressive eyes, dynamic hair, and characteristic anime art style. Maintain facial features while adding anime aesthetics.', 1, (SELECT id FROM auth.users LIMIT 1), true),
  ('Cyberpunk', 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=300&h=300&fit=crop', 'Transform this person into a cyberpunk character with neon accents, futuristic tech enhancements, holographic elements, and a dark dystopian aesthetic. Add cybernetic implants and glowing features.', 2, (SELECT id FROM auth.users LIMIT 1), true),
  ('Oil Painting', 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=300&h=300&fit=crop', 'Transform this portrait into a classical oil painting style with rich brush strokes, warm Renaissance-era lighting, and the aesthetic of old master paintings. Maintain the subject''s dignity and character.', 3, (SELECT id FROM auth.users LIMIT 1), true),
  ('Superhero', 'https://images.unsplash.com/photo-1635805737707-575885ab0820?w=300&h=300&fit=crop', 'Transform this person into an epic superhero with a dramatic costume, heroic pose, dynamic lighting, and comic book style aesthetics. Add cape, emblem, and powerful presence.', 4, (SELECT id FROM auth.users LIMIT 1), true),
  ('Pixar 3D', 'https://images.unsplash.com/photo-1606503153255-59d4b14b9b80?w=300&h=300&fit=crop', 'Transform this person into a Pixar-style 3D animated character with smooth, stylized features, expressive personality, vibrant colors, and that characteristic Pixar charm and appeal.', 5, (SELECT id FROM auth.users LIMIT 1), true),
  ('Vintage Photo', 'https://images.unsplash.com/photo-1516411939035-356fc10a87e5?w=300&h=300&fit=crop', 'Transform this into a vintage photograph from the 1920s-1950s era with sepia tones, grain texture, classic studio lighting, and period-appropriate styling and clothing.', 6, (SELECT id FROM auth.users LIMIT 1), true);