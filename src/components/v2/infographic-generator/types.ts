export interface ProcessedContent {
  headline: string;
  contentType: string;
  points: string[];
}

export interface StyleTemplate {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
}

export type StyleCategory = "classic" | "tech" | "retro" | "artistic" | "themed";

export interface StyleCategoryOption {
  value: StyleCategory;
  label: string;
}

export interface SizePreset {
  id: string;
  name: string;
  description: string;
}

export type DownloadFormat = "png" | "jpg";
