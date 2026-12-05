export interface ContentPolicyErrorResult {
  isContentPolicy: boolean;
  explanation: string;
}

/**
 * Extracts content policy violation details from various error formats.
 * Works with:
 * - Supabase FunctionsHttpError (has context.json() method)
 * - Structured error responses with contentPolicyViolation flag
 * - Error messages that indicate content policy violations
 */
export async function extractContentPolicyError(
  error: any
): Promise<ContentPolicyErrorResult | null> {
  // Check if error.context has json() method (FunctionsHttpError)
  if (error?.context && typeof error.context.json === 'function') {
    try {
      const body = await error.context.json();
      if (body?.contentPolicyViolation) {
        return {
          isContentPolicy: true,
          explanation: body.policyExplanation || body.error || "Content policy violation detected."
        };
      }
    } catch {
      // JSON parsing failed, continue with other checks
    }
  }
  
  // Check if it's already a structured response object
  if (error?.contentPolicyViolation) {
    return {
      isContentPolicy: true,
      explanation: error.policyExplanation || error.error || "Content policy violation detected."
    };
  }
  
  // Check error message for content policy indicators
  const errorMessage = error?.message || error?.error || (typeof error === 'string' ? error : '');
  if (typeof errorMessage === 'string') {
    const lowerMessage = errorMessage.toLowerCase();
    if (
      lowerMessage.includes('content policy') ||
      lowerMessage.includes('was declined') ||
      lowerMessage.includes('violate') ||
      lowerMessage.includes('safety') ||
      lowerMessage.includes("can't help with that") ||
      lowerMessage.includes("cannot generate")
    ) {
      return {
        isContentPolicy: true,
        explanation: errorMessage
      };
    }
  }
  
  return null;
}

/**
 * Synchronous check for content policy in an already-parsed error body.
 * Use when you've already awaited the JSON parsing.
 */
export function isContentPolicyError(errorBody: any): ContentPolicyErrorResult | null {
  if (errorBody?.contentPolicyViolation) {
    return {
      isContentPolicy: true,
      explanation: errorBody.policyExplanation || errorBody.error || "Content policy violation detected."
    };
  }
  
  const errorMessage = errorBody?.error || '';
  if (typeof errorMessage === 'string') {
    const lowerMessage = errorMessage.toLowerCase();
    if (
      lowerMessage.includes('content policy') ||
      lowerMessage.includes('was declined') ||
      lowerMessage.includes('violate')
    ) {
      return {
        isContentPolicy: true,
        explanation: errorMessage
      };
    }
  }
  
  return null;
}
