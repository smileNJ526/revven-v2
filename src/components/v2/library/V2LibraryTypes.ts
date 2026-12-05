/**
 * Shared types for the v2 My Library port.
 * Mirrors v1 src/pages/MyLibrary.tsx interfaces exactly (same tables/columns).
 */

export interface UserImage {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  prompt_used: string | null;
  model_used: string | null;
  is_public: boolean;
  download_count: number;
  created_at: string;
  tags?: string[];
  // Present on the community query (joined profile).
  creator?: { display_name?: string | null; avatar_url?: string | null } | null;
}

export interface ImagePack {
  id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  price: number | null;
  etsy_listing_url: string | null;
  is_published: boolean;
  download_count: number;
  created_at: string;
  image_count?: number;
}
