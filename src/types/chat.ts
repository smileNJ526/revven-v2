export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  images?: Array<{ name: string; base64: string; url: string; path: string }>;
  attachments?: Array<{ name: string; path?: string }>;
  attachment_text?: string;
  _stableKey?: string;
}

export interface FailedMessage {
  content: string;
  attachments?: Array<{ name: string; text: string; path: string }>;
  images?: Array<{ name: string; base64: string; url: string; path: string }>;
  reason?: string;
  action?: string;
}

export interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

export interface ChatAttachment {
  name: string;
  text: string;
  path: string;
}

export interface ChatImage {
  name: string;
  base64: string;
  url: string;
  path: string;
}

export const STALL_DETECTION_INTERVAL = 8000;
export const MAX_AUTO_RETRIES = 3;
export const CHUNK_TIMEOUT = 20000;
export const CONNECTION_CHECK_INTERVAL = 10000;

export const MAX_CONVERSATION_CHARS = 800000;
export const MAX_SINGLE_MESSAGE_CHARS = 150000;
export const MAX_ATTACHMENT_CHARS_PER_DOC = 100000;
export const MAX_TOTAL_ATTACHMENT_CHARS = 200000;

export interface ModelOption {
  value: string;
  label: string;
}

export const CHAT_MODELS: ModelOption[] = [
  { value: "gpt-5.6-luna", label: "Default (GPT-5.6 Luna)" },
  { value: "gpt-5.5", label: "Advanced (GPT-5.5)" },
  
  { value: "x-ai/grok-4.5", label: "Latest xAI (Grok 4.5)" },
  { value: "deepseek/deepseek-v4-pro", label: "DeepSeek V4 Pro" },
  { value: "qwen/qwen3.8-max", label: "Qwen 3.8 Max" },
  { value: "moonshotai/kimi-k2.6", label: "Kimi K2.6 (Moonshot)" },
  { value: "meta-llama/llama-4-maverick", label: "Llama 4 Maverick (Meta)" },
  { value: "meta/muse-spark-1.2", label: "Muse Spark 1.2 (Meta)" },
  { value: "claude-sonnet-4-6", label: "Creative Writing (Claude Sonnet 4.6)" },
  { value: "claude-sonnet-5", label: "Latest Anthropic (Claude Sonnet 5)" },
  { value: "claude-sonnet-5-thinking", label: "Deep Reasoning (Sonnet 5 Extended)" },
  { value: "claude-sonnet-5-thinking-search", label: "Deep Reasoning + Search (Sonnet 5)" },
  { value: "claude-opus-4-8", label: "Most Capable (Claude Opus 4.8)" },
  { value: "claude-opus-4-8-thinking", label: "Deep Reasoning (Opus 4.8 Extended)" },
  { value: "claude-opus-4-8-thinking-search", label: "Deep Reasoning + Search (Opus 4.8)" },
  { value: "google/gemini-3.6-flash", label: "Fast (Gemini 3.6 Flash)" },
  { value: "gemini-3.1-pro-preview", label: "Latest Reasoning (Gemini 3.1 Pro)" },
  { value: "gemini-3.1-pro-research", label: "Advanced Reasoning (Gemini 3.1 Pro)" },
  { value: "perplexity/sonar-pro-search", label: "Advanced Search (Perplexity Sonar Pro)" },
];

export const SETTINGS_MODELS: ModelOption[] = [
  { value: "gpt-5.6-luna", label: "GPT-5.6 Luna (Default)" },
  { value: "gpt-5.5", label: "GPT-5.5 (Advanced)" },
  { value: "x-ai/grok-4.5", label: "Grok 4.5 (Latest xAI)" },
  { value: "deepseek/deepseek-v4-pro", label: "DeepSeek V4 Pro" },
  { value: "qwen/qwen3.8-max", label: "Qwen 3.8 Max" },
  { value: "moonshotai/kimi-k2.6", label: "Kimi K2.6 (Moonshot)" },
  { value: "meta-llama/llama-4-maverick", label: "Llama 4 Maverick (Meta)" },
  { value: "meta/muse-spark-1.2", label: "Muse Spark 1.2 (Meta)" },
  { value: "claude-sonnet-4-6", label: "Claude Sonnet 4.6 (Creative)" },
  { value: "claude-sonnet-5", label: "Claude Sonnet 5 (Latest)" },
  { value: "claude-sonnet-5-thinking", label: "Claude Sonnet 5 Extended Thinking" },
  { value: "claude-sonnet-5-thinking-search", label: "Claude Sonnet 5 Extended + Search" },
  { value: "claude-opus-4-8", label: "Claude Opus 4.8 (Latest)" },
  { value: "claude-opus-4-8-thinking", label: "Claude Opus 4.8 Extended Thinking" },
  { value: "claude-opus-4-8-thinking-search", label: "Claude Opus 4.8 Extended + Search" },
  { value: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (Latest)" },
  { value: "gemini-3.1-pro-research", label: "Gemini 3.1 Pro (Advanced Reasoning)" },
  { value: "google/gemini-3.6-flash", label: "Gemini 3.6 Flash (Fast)" },
  { value: "fal-ai/nano-banana-pro", label: "Nano Banana Pro" },
];
