-- Create user_images table for Beast Mode users to store their images
CREATE TABLE IF NOT EXISTS public.user_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  image_url TEXT NOT NULL,
  prompt_used TEXT,
  model_used TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  is_public BOOLEAN DEFAULT false,
  download_count INTEGER DEFAULT 0
);

-- Create image_tags table for organizing images
CREATE TABLE IF NOT EXISTS public.image_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_id UUID NOT NULL REFERENCES public.user_images(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(image_id, tag)
);

-- Create image_packs table for bundling images
CREATE TABLE IF NOT EXISTS public.image_packs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  cover_image_url TEXT,
  price DECIMAL(10,2),
  etsy_listing_url TEXT,
  is_published BOOLEAN DEFAULT false,
  download_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create pack_items table to link images to packs
CREATE TABLE IF NOT EXISTS public.pack_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pack_id UUID NOT NULL REFERENCES public.image_packs(id) ON DELETE CASCADE,
  image_id UUID NOT NULL REFERENCES public.user_images(id) ON DELETE CASCADE,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(pack_id, image_id)
);

-- Create community_libraries table for shared collections
CREATE TABLE IF NOT EXISTS public.community_libraries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pack_id UUID NOT NULL REFERENCES public.image_packs(id) ON DELETE CASCADE,
  shared_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  view_count INTEGER DEFAULT 0,
  featured BOOLEAN DEFAULT false,
  shared_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.image_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.image_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pack_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_libraries ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_images
CREATE POLICY "Users can view their own images"
  ON public.user_images FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Beast users can view public images"
  ON public.user_images FOR SELECT
  USING (is_public = true AND has_role(auth.uid(), 'beast'::app_role));

CREATE POLICY "Users can insert their own images"
  ON public.user_images FOR INSERT
  WITH CHECK (auth.uid() = user_id AND has_role(auth.uid(), 'beast'::app_role));

CREATE POLICY "Users can update their own images"
  ON public.user_images FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own images"
  ON public.user_images FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for image_tags
CREATE POLICY "Users can view tags for their images"
  ON public.image_tags FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.user_images 
    WHERE id = image_tags.image_id AND user_id = auth.uid()
  ));

CREATE POLICY "Users can insert tags for their images"
  ON public.image_tags FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.user_images 
    WHERE id = image_tags.image_id AND user_id = auth.uid()
  ));

CREATE POLICY "Users can delete tags for their images"
  ON public.image_tags FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.user_images 
    WHERE id = image_tags.image_id AND user_id = auth.uid()
  ));

-- RLS Policies for image_packs
CREATE POLICY "Users can view their own packs"
  ON public.image_packs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Beast users can view published packs"
  ON public.image_packs FOR SELECT
  USING (is_published = true AND has_role(auth.uid(), 'beast'::app_role));

CREATE POLICY "Users can create their own packs"
  ON public.image_packs FOR INSERT
  WITH CHECK (auth.uid() = user_id AND has_role(auth.uid(), 'beast'::app_role));

CREATE POLICY "Users can update their own packs"
  ON public.image_packs FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own packs"
  ON public.image_packs FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for pack_items
CREATE POLICY "Users can view items in their packs"
  ON public.pack_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.image_packs 
    WHERE id = pack_items.pack_id AND user_id = auth.uid()
  ));

CREATE POLICY "Users can view items in published packs"
  ON public.pack_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.image_packs 
    WHERE id = pack_items.pack_id AND is_published = true
  ) AND has_role(auth.uid(), 'beast'::app_role));

CREATE POLICY "Users can manage items in their packs"
  ON public.pack_items FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.image_packs 
    WHERE id = pack_items.pack_id AND user_id = auth.uid()
  ));

-- RLS Policies for community_libraries
CREATE POLICY "Beast users can view community libraries"
  ON public.community_libraries FOR SELECT
  USING (has_role(auth.uid(), 'beast'::app_role));

CREATE POLICY "Users can share their own packs"
  ON public.community_libraries FOR INSERT
  WITH CHECK (
    auth.uid() = shared_by AND 
    has_role(auth.uid(), 'beast'::app_role) AND
    EXISTS (
      SELECT 1 FROM public.image_packs 
      WHERE id = pack_id AND user_id = auth.uid() AND is_published = true
    )
  );

CREATE POLICY "Users can unshare their own packs"
  ON public.community_libraries FOR DELETE
  USING (auth.uid() = shared_by);

-- Create indexes for performance
CREATE INDEX idx_user_images_user_id ON public.user_images(user_id);
CREATE INDEX idx_user_images_is_public ON public.user_images(is_public);
CREATE INDEX idx_image_tags_image_id ON public.image_tags(image_id);
CREATE INDEX idx_image_tags_tag ON public.image_tags(tag);
CREATE INDEX idx_image_packs_user_id ON public.image_packs(user_id);
CREATE INDEX idx_image_packs_is_published ON public.image_packs(is_published);
CREATE INDEX idx_pack_items_pack_id ON public.pack_items(pack_id);
CREATE INDEX idx_community_libraries_pack_id ON public.community_libraries(pack_id);

-- Add updated_at trigger for user_images
CREATE TRIGGER update_user_images_updated_at
  BEFORE UPDATE ON public.user_images
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add updated_at trigger for image_packs
CREATE TRIGGER update_image_packs_updated_at
  BEFORE UPDATE ON public.image_packs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();