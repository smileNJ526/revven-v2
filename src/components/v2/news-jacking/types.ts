export interface NewsArticle {
  title: string;
  url: string;
  source: string;
  description?: string;
  publishedAt?: string;
}

export type ScriptType = "shorts" | "long_form" | "live";

export interface YouTubeScriptProject {
  id: string;
  projectName: string;
  niche: string;
  brandVoiceId?: string;
  brandVoiceName?: string;
  newsArticle?: NewsArticle;
  scriptType: ScriptType;
  angle?: string;
  targetDuration?: string;
  generatedScript?: string;
  generatedHooks?: string[];
  thumbnailIdeas?: string[];
  seoTags?: string[];
  createdAt: string;
  updatedAt: string;
}

export type WorkflowStep = "news" | "config" | "generate";

export const SCRIPT_TYPE_LABELS: Record<ScriptType, string> = {
  shorts: "Shorts",
  long_form: "Long-form",
  live: "Live stream",
};
