/**
 * Shared types for the v2 Coloring Book Generator.
 * Ported verbatim from src/pages/ColoringBookGenerator.tsx (ColoringBookProject).
 * Kept identical so edge-function payloads and DB writes stay byte-for-byte
 * compatible with v1.
 */
export interface ColoringBookProject {
  id?: string;
  title: string;
  authorName: string;
  theme: string;
  numPages: number;
  size: string;
  generationMode: "automatic" | "page-by-page";
  loraUrl?: string;
  loraTriggerPhrase?: string | null;
  bookCoverUrl?: string;
  uploadedImages?: File[];
  pages?: Array<{
    pageNumber: number;
    imageUrl: string;
    prompt?: string;
    rotation?: number;
  }>;
  status?: string;
}

export type ColoringBookPhase =
  | "setup"
  | "cover"
  | "generating"
  | "preview"
  | "export";
