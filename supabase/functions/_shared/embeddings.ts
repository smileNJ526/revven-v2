// Shared embedding helper with provider fallback.
//
// Primary:  Lovable AI Gateway (workspace credits)
// Fallback: direct OpenAI key (OPENAI_API_KEY)
//
// Both use `text-embedding-3-small` (1536 dims), so vectors stay compatible
// with everything already stored in the database.

const LOVABLE_URL = 'https://ai.gateway.lovable.dev/v1/embeddings';
const OPENAI_URL = 'https://api.openai.com/v1/embeddings';

export const EMBEDDING_DIMENSIONS = 1536;

export class EmbeddingError extends Error {
  constructor(message: string, public readonly attempts: string[]) {
    super(message);
    this.name = 'EmbeddingError';
  }
}

async function callProvider(
  provider: 'lovable' | 'openai',
  apiKey: string,
  input: string[],
): Promise<number[][]> {
  const resp = await fetch(provider === 'lovable' ? LOVABLE_URL : OPENAI_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: provider === 'lovable'
        ? 'openai/text-embedding-3-small'
        : 'text-embedding-3-small',
      input,
    }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`${provider} [${resp.status}]: ${text.slice(0, 500)}`);
  }

  const data = await resp.json();
  const vectors = (data?.data ?? [])
    .sort((a: { index?: number }, b: { index?: number }) => (a.index ?? 0) - (b.index ?? 0))
    .map((d: { embedding: number[] }) => d.embedding);

  if (vectors.length !== input.length) {
    throw new Error(`${provider}: expected ${input.length} embeddings, got ${vectors.length}`);
  }

  return vectors;
}

/** Embed a batch of strings. Tries Lovable AI first, then OpenAI. */
export async function createEmbeddings(
  inputs: string[],
  opts: { maxChars?: number } = {},
): Promise<number[][]> {
  if (inputs.length === 0) return [];

  const maxChars = opts.maxChars ?? 24000;
  const trimmed = inputs.map((t) => (t ?? '').slice(0, maxChars));

  const providers: Array<{ name: 'lovable' | 'openai'; key: string | undefined }> = [
    { name: 'lovable', key: Deno.env.get('LOVABLE_API_KEY') },
    { name: 'openai', key: Deno.env.get('OPENAI_API_KEY') },
  ];

  const attempts: string[] = [];

  for (const p of providers) {
    if (!p.key) {
      attempts.push(`${p.name}: no API key configured`);
      continue;
    }
    try {
      const vectors = await callProvider(p.name, p.key, trimmed);
      if (p.name !== 'lovable') {
        console.log(`Embeddings served by fallback provider: ${p.name}`);
      }
      return vectors;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`Embedding provider "${p.name}" failed:`, msg);
      attempts.push(msg);
    }
  }

  throw new EmbeddingError(
    `All embedding providers failed. ${attempts.join(' | ')}`,
    attempts,
  );
}

/** Embed a single string. */
export async function createEmbedding(
  input: string,
  opts: { maxChars?: number } = {},
): Promise<number[]> {
  const [vector] = await createEmbeddings([input], opts);
  return vector;
}
