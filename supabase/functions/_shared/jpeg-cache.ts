// Resolve image URLs to cached-JPEG equivalents via the `convert-image-jpeg`
// edge function. Embedding a JPEG into a PDF is essentially a byte copy, while
// embedding a PNG forces a full inflate/deflate cycle — the single biggest CPU
// cost in ebook exports and the cause of HTTP 546 (WORKER_LIMIT) failures.

export async function resolveJpegUrls(
  urls: string[],
  opts: { width?: number; concurrency?: number } = {},
): Promise<Map<string, string>> {
  const { width = 900, concurrency = 4 } = opts;
  const out = new Map<string, string>();
  const unique = [...new Set(urls.filter(Boolean))];
  if (unique.length === 0) return out;

  const baseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!baseUrl || !serviceKey) return out;

  let cursor = 0;
  const worker = async () => {
    while (cursor < unique.length) {
      const url = unique[cursor++];
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 45000);
        const res = await fetch(`${baseUrl}/functions/v1/convert-image-jpeg`, {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ url, width }),
        });
        clearTimeout(timeout);
        if (!res.ok) {
          console.warn(`JPEG conversion ${res.status} for ${url}`);
          continue;
        }
        const data = await res.json();
        if (data?.jpegUrl) out.set(url, data.jpegUrl);
      } catch (e) {
        console.warn(`JPEG conversion failed for ${url}: ${e instanceof Error ? e.message : e}`);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, unique.length) }, () => worker()),
  );
  return out;
}
