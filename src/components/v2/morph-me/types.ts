export interface MorphStyle {
  id: string;
  name: string;
  thumbnail: string;
  prompt: string;
}

export interface MorphHistoryItem {
  id: string;
  image_url: string;
  title: string | null;
  created_at: string;
}

export type DownloadFormat = "png" | "jpg";
