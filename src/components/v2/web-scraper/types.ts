// Shared types + constants for the v2 Web Scraper tool.
// Kept structurally identical to the v1 tool so Supabase row mapping and the
// edge-function payloads stay byte-for-byte compatible.

export type ScrapeFormat = "Markdown" | "HTML" | "Both";

export interface ScraperProject {
  id: string;
  projectName: string;
  defaultFormat: ScrapeFormat;
  extractMainContent: boolean;
  includeScreenshots: boolean;
  textOnly: boolean;
  savedUrls: string[];
  aiAnalysisEnabled: boolean;
  analysisInstructions: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScrapeResult {
  markdown: string;
  html: string;
  metadata: {
    title: string;
    description: string;
    sourceURL: string;
    statusCode: number;
    scrapedAt: string;
  };
  screenshot: string | null;
  success: boolean;
}

export const FORMAT_OPTIONS: { value: ScrapeFormat; label: string }[] = [
  { value: "Markdown", label: "Markdown" },
  { value: "HTML", label: "HTML" },
  { value: "Both", label: "Markdown + HTML" },
];

export const WAIT_TIMES: { value: string; label: string }[] = [
  { value: "0", label: "None (fastest)" },
  { value: "1", label: "1 second" },
  { value: "3", label: "3 seconds" },
  { value: "5", label: "5 seconds" },
];

export const DEFAULT_ANALYSIS_INSTRUCTIONS =
  "Provide a comprehensive summary with key takeaways and actionable insights.";
