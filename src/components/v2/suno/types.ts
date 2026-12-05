/**
 * Shared v2 Suno Studio types.
 * Mirrors the v1 `GeneratedTrack` shape (src/pages/SunoStudio.tsx) verbatim so
 * DB mapping / edge-function payloads stay identical — restyle only.
 */
export interface GeneratedTrack {
  id: string;
  audioUrl: string;
  imageUrl: string;
  title: string;
  prompt: string;
  tags: string;
  duration: number;
  createTime: string;
}
