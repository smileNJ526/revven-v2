// Utility functions for AI usage tracking and cost calculation

interface ModelPricing {
  input: number;  // Cost per 1M input tokens
  output: number; // Cost per 1M output tokens
}

// AI Model pricing (per 1M tokens in USD)
// For non-token models, use fixed costs per call
const MODEL_PRICING: Record<string, ModelPricing> = {
  'whisper-1': { input: 0.006, output: 0 }, // $0.006 per minute, estimated as tokens
  'fal-video': { input: 0.05, output: 0 }, // Estimated $0.05 per video
  'sora-2': { input: 0.10, output: 0 }, // Estimated $0.10 per video
  'sora-2-pro': { input: 0.20, output: 0 }, // Estimated $0.20 per video
  'sora-2-pro-storyboard': { input: 0.30, output: 0 }, // Estimated $0.30 per video
  'claude-sonnet-4': { input: 3.00, output: 15.00 },
  'claude-sonnet-4-5': { input: 3.00, output: 15.00 },
  'claude-opus-4': { input: 15.00, output: 75.00 },
  'claude-opus-4-1-20250805': { input: 15.00, output: 75.00 },
  'claude-opus-4-6': { input: 5.00, output: 25.00 },
  'claude-opus-4-5': { input: 5.00, output: 25.00 },
  'claude-opus-4-5-20250929': { input: 5.00, output: 25.00 },
  'claude-opus-4-8': { input: 5.00, output: 25.00 },
  'claude-sonnet-5': { input: 3.00, output: 15.00 },
  'claude-sonnet-4-20250514': { input: 3.00, output: 15.00 },
  'claude-3-7-sonnet-20250219': { input: 3.00, output: 15.00 },
  'claude-3-5-haiku-20241022': { input: 0.80, output: 4.00 },
  'gpt-5': { input: 2.50, output: 10.00 },
  'gpt-5-2025-08-07': { input: 2.50, output: 10.00 },
  'gpt-5.2': { input: 2.50, output: 10.00 },
  'gpt-5.2-2025-12-11': { input: 2.50, output: 10.00 },
  'gpt-5-mini': { input: 0.150, output: 0.600 },
  'gpt-5-mini-2025-08-07': { input: 0.150, output: 0.600 },
  'gpt-5-nano': { input: 0.050, output: 0.200 },
  'gpt-5-nano-2025-08-07': { input: 0.050, output: 0.200 },
  'gpt-4.1': { input: 2.50, output: 10.00 },
  'gpt-4.1-2025-04-14': { input: 2.50, output: 10.00 },
  'gpt-4.1-mini': { input: 0.150, output: 0.600 },
  'gpt-4.1-mini-2025-04-14': { input: 0.150, output: 0.600 },
  'gpt-4o': { input: 2.50, output: 10.00 },
  'gpt-4o-mini': { input: 0.150, output: 0.600 },
  'o3': { input: 10.00, output: 40.00 },
  'o3-2025-04-16': { input: 10.00, output: 40.00 },
  'o4-mini': { input: 0.550, output: 2.20 },
  'o4-mini-2025-04-16': { input: 0.550, output: 2.20 },
  'google/gemini-2.5-pro': { input: 1.25, output: 5.00 },
  'google/gemini-2.5-flash': { input: 0.075, output: 0.30 },
  'google/gemini-2.5-flash-lite': { input: 0.0375, output: 0.15 },
  'google/gemini-2.5-flash-image': { input: 0.075, output: 0.30 },
  'gemini-2.5-pro': { input: 1.25, output: 5.00 },
  'gemini-2.5-flash': { input: 0.075, output: 0.30 },
  'gemini-2.5-flash-lite': { input: 0.0375, output: 0.15 },
  // Claude models previously logging $0
  'claude-sonnet-4-6': { input: 3.00, output: 15.00 },
  'claude-sonnet-4.6': { input: 3.00, output: 15.00 },
  'claude-sonnet-4.5': { input: 3.00, output: 15.00 },
  'claude-opus-4-6-thinking': { input: 5.00, output: 25.00 },
  'claude-opus-4-6-thinking-search': { input: 5.00, output: 25.00 },
  'claude-opus-4-8-thinking': { input: 5.00, output: 25.00 },
  'claude-opus-4-8-thinking-search': { input: 5.00, output: 25.00 },
  'claude-sonnet-5-thinking': { input: 3.00, output: 15.00 },
  'claude-sonnet-5-thinking-search': { input: 3.00, output: 15.00 },
  // xAI / Grok
  'grok-4': { input: 3.00, output: 15.00 },
  'grok-4.5': { input: 3.00, output: 15.00 },
  'x-ai/grok-4.5': { input: 3.00, output: 15.00 },
  'grok-4-fast': { input: 0.20, output: 0.50 },
  'grok-4.20-0309': { input: 3.00, output: 15.00 },
  'grok-4.20-0309-reasoning': { input: 3.00, output: 15.00 },
  // OpenAI (via OpenRouter or direct)
  'openai/gpt-5.2': { input: 2.50, output: 10.00 },
  'openai/gpt-5.4': { input: 2.50, output: 10.00 },
  'openai/gpt-5.5': { input: 2.50, output: 10.00 },
  'text-embedding-3-small': { input: 0.02, output: 0 },
  'openai/text-embedding-3-small': { input: 0.02, output: 0 },
};

/**
 * Infer which provider / API key a model call was billed against.
 * Used so per-provider spend can be grouped without editing every call site.
 */
export function inferProvider(model: string): string {
  const m = (model || '').toLowerCase();
  if (!m) return 'unknown';
  if (m.startsWith('claude')) return 'anthropic';
  if (m.startsWith('grok') || m.startsWith('x-ai/')) return 'xai';
  if (m.startsWith('whisper') || m.startsWith('gpt-') || m.startsWith('openai/') || m.startsWith('o3') || m.startsWith('o4')) return 'openai';
  if (m.startsWith('google/') || m.startsWith('gemini')) return 'lovable';
  if (m.startsWith('fal-') || m.startsWith('fal-ai/')) return 'fal';
  if (m.startsWith('heygen')) return 'heygen';
  if (m.startsWith('kling') || m.startsWith('seedance') || m.startsWith('wan-') || m.startsWith('sora') || m.startsWith('pixverse') || m.startsWith('happyhorse') || m.startsWith('minimax') || m.startsWith('luma')) return 'kie';
  return 'unknown';
}

/**
 * Calculate the cost of an AI API call based on model and token usage
 * @param model Model name (e.g., 'claude-sonnet-4', 'gpt-5')
 * @param inputTokens Number of input tokens
 * @param outputTokens Number of output tokens
 * @returns Estimated cost in USD
 */
export function calculateAICost(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const pricing = MODEL_PRICING[model];
  
  if (!pricing) {
    console.warn(`Unknown model pricing for: ${model}, returning 0`);
    return 0;
  }
  
  const inputCost = (inputTokens / 1_000_000) * pricing.input;
  const outputCost = (outputTokens / 1_000_000) * pricing.output;
  
  return inputCost + outputCost;
}

/**
 * Log AI usage to the database
 * @param supabase Supabase client
 * @param params Usage logging parameters
 */
export async function logAIUsage(
  supabase: any,
  params: {
    userId: string;
    featureType: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    provider?: string;
    metadata?: Record<string, any>;
  }
) {
  const { userId, featureType, model, inputTokens, outputTokens, provider, metadata = {} } = params;
  
  const totalTokens = inputTokens + outputTokens;
  const estimatedCost = calculateAICost(model, inputTokens, outputTokens);
  const resolvedProvider = provider || (metadata as any).provider || inferProvider(model);
  
  try {
    const { error } = await supabase.from('usage_logs').insert({
      user_id: userId,
      feature_type: featureType,
      model_used: model,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      total_tokens: totalTokens,
      estimated_cost_usd: estimatedCost,
      metadata: { ...metadata, provider: resolvedProvider }
    });
    
    if (error) {
      console.error('Error logging AI usage:', error);
    }
  } catch (err) {
    console.error('Failed to log AI usage:', err);
  }
}


/**
 * Extract token usage from Anthropic API response
 */
export function extractAnthropicTokens(response: any): { inputTokens: number; outputTokens: number } {
  return {
    inputTokens: response.usage?.input_tokens || 0,
    outputTokens: response.usage?.output_tokens || 0
  };
}

/**
 * Extract token usage from OpenAI API response
 */
export function extractOpenAITokens(response: any): { inputTokens: number; outputTokens: number } {
  return {
    inputTokens: response.usage?.prompt_tokens || 0,
    outputTokens: response.usage?.completion_tokens || 0
  };
}

/**
 * Extract token usage from Lovable AI Gateway response
 */
export function extractLovableAITokens(response: any): { inputTokens: number; outputTokens: number } {
  return {
    inputTokens: response.usage?.prompt_tokens || 0,
    outputTokens: response.usage?.completion_tokens || 0
  };
}