/**
 * Shared types for the v2 Ebook Generator port.
 * Mirrors the EbookProject shape from v1 src/pages/EbookGenerator.tsx exactly
 * (same fields / DB column mapping) so backend behavior is identical.
 */

export type EbookPhase =
  | "setup"
  | "title"
  | "cover"
  | "toc"
  | "generating"
  | "preview"
  | "export";

export interface EbookTocItem {
  chapterNumber: number;
  title: string;
  description: string;
  keyPoints: string[];
}

export interface EbookChapter {
  chapterNumber: number;
  title: string;
  content: string;
}

export interface EbookProject {
  id?: string;
  topic: string;
  authorName: string;
  targetAudience: string;
  tone: string;
  language: string;
  numChapters: number;
  ctaEnabled: boolean;
  ctaText?: string;
  ctaUrl?: string;
  title?: string;
  kbId?: string;
  tableOfContents?: EbookTocItem[];
  chapters?: EbookChapter[];
  bookCoverUrl?: string;
  status?: string;
  shareSlug?: string | null;
}
