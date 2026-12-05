export type TextMode = "generate" | "condense" | "preserve";

export interface GammaResult {
  pptxUrl?: string;
  [key: string]: unknown;
}

export interface PendingPresentation {
  id: string;
  gamma_response_id: string;
  created_at: string;
  final_status: string | null;
  download_url: string | null;
  num_cards: number;
  input_text_length: number;
  error_message: string | null;
}
