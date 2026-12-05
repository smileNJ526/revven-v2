export interface FunnelProject {
  id: string;
  name: string;
  business_name: string | null;
  industry: string | null;
  target_market?: string | null;
  status: string | null;
  executive_summary?: string | null;
  selected_competitor_ids?: string[] | null;
  created_at?: string | null;
  updated_at: string | null;
}

export interface FunnelSection {
  id: string;
  project_id: string;
  section_type: string;
  section_order: number;
  title: string;
  insights: string[] | null;
  recommendations: string[] | null;
  content: unknown;
}

export interface WizardData {
  name: string;
  business_name: string;
  industry: string;
  target_market: string;
  current_funnel_stage: string;
  competitor_ids: string[];
}

// Estimated progress labels shown while the edge function runs. These are a
// display aid only; the actual generation happens server-side.
export const GENERATION_STEPS = [
  "Analyzing competitor funnels...",
  "Synthesizing pricing strategies...",
  "Identifying conversion tactics...",
  "Generating messaging framework...",
  "Creating implementation timeline...",
  "Finalizing blueprint...",
] as const;
