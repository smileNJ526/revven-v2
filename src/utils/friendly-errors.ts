/**
 * Extracts the ACTUAL error reason from API responses for users to understand
 * what specifically went wrong — not generic messages, but the real cause.
 * 
 * Only sanitizes truly technical garbage (stack traces, status codes) while
 * preserving meaningful error descriptions from the API.
 */
export function getFriendlyErrorMessage(rawError: string | undefined | null, context?: string): string {
  if (!rawError) return "Something went wrong. Please try again.";

  const lower = rawError.toLowerCase();

  // Strip ONLY truly technical messages that have zero meaning to users
  // But preserve everything else — users deserve to know the real reason

  // Pure HTTP status code messages with no detail
  if (rawError === "non-2xx status code" || rawError === "Edge Function returned a non-2xx status code") {
    return context
      ? `${context} encountered a server error. This is usually temporary — please try again.`
      : "The request encountered a server error. This is usually temporary — please try again.";
  }

  // Common provider exhaustion patterns
  if (lower.includes("503") || lower.includes("service unavailable")) {
    return "The AI service is temporarily unavailable. Please try again in a few minutes.";
  }
  if (lower.includes("429") || lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (lower.includes("402") || lower.includes("payment required") || lower.includes("insufficient")) {
    return "Service credits may be exhausted. Please contact support.";
  }

  // Stack traces — extract just the error message
  if (rawError.includes("at pollFalQueue") || rawError.includes("at Object.handler") || rawError.includes("at async")) {
    const firstLine = rawError.split("\n")[0].replace(/^Error:\s*/, "").trim();
    if (firstLine && firstLine.length > 5) {
      return firstLine;
    }
    return context ? `${context} failed. Please try again.` : "Request failed. Please try again.";
  }

  // Raw "Failed to fetch" browser error
  if (lower === "failed to fetch") {
    return "Connection lost. Please check your internet and try again.";
  }

  // Edge function compute resource exhaustion
  if (lower.includes("compute resources") || lower.includes("not having enough compute")) {
    return "This image is too large to process. Try a lower upscale factor or a smaller image.";
  }

  // Everything else — pass through the ACTUAL error message as-is
  // This includes real reasons like:
  // - "Cannot generate images of real people"
  // - "Prompt too long, maximum 500 characters"  
  // - "Insufficient credits"
  // - "The video URL is invalid"
  // - "Audio format not supported"
  return rawError;
}

/**
 * Extracts the REAL error message from a Supabase functions error object.
 * Digs into the response body to find what the edge function actually returned.
 */
export async function extractFriendlyError(
  error: any,
  context?: string
): Promise<string> {
  // First priority: extract the actual error from the edge function response body
  try {
    if (error?.context && typeof error.context.json === 'function') {
      try {
        const errorBody = await error.context.json();
        
        // The edge function returned a specific error — show it to the user
        if (errorBody?.error && typeof errorBody.error === 'string') {
          return errorBody.error;
        }
        if (errorBody?.message && typeof errorBody.message === 'string') {
          return errorBody.message;
        }
        if (errorBody?.msg && typeof errorBody.msg === 'string') {
          return errorBody.msg;
        }
      } catch {
        // json() failed — try text() as fallback
        try {
          if (typeof error.context.text === 'function') {
            const text = await error.context.text();
            // Try to parse as JSON from text
            try {
              const parsed = JSON.parse(text);
              if (parsed?.error) return parsed.error;
              if (parsed?.message) return parsed.message;
            } catch {
              // Not JSON — if it's a short readable string, show it
              if (text && text.length < 200 && !text.includes('<html')) {
                return text;
              }
            }
          }
        } catch {
          // text() also failed — fall through
        }
      }
    }
  } catch {
    // Couldn't access context at all — fall through
  }

  // Check for HTTP status in the error object
  if (error?.status === 429 || error?.message?.includes('429')) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (error?.status === 402 || error?.message?.includes('402')) {
    return "Service credits exhausted. Please contact support.";
  }
  if (error?.status === 503 || error?.message?.includes('503')) {
    return "Service temporarily unavailable. Please try again in a few minutes.";
  }

  // Second priority: clean up the raw error.message
  return getFriendlyErrorMessage(error?.message, context);
}
