// Shared helper: rewrite Supabase Storage public object URLs to the image
// transformation (render) endpoint so exports fetch a downscaled variant
// instead of the multi-megabyte original.
//
// Chapter images are frequently 5-8MB PNGs straight from a camera or an AI
// generator. Export functions run inside the edge runtime with tight
// CPU/memory budgets, so oversized originals used to be silently dropped and
// the resulting PDF/DOCX/EPUB shipped with no chapter images at all.

const PUBLIC_OBJECT_MARKER = "/storage/v1/object/public/";

/**
 * Returns an ordered list of URLs to try for a given image URL:
 * transformed (target width) → transformed (small width) → original.
 * Non-storage URLs return just the original.
 */
export function imageUrlCandidates(
  url: string,
  widths: number[] = [1000, 700],
  quality = 80,
): string[] {
  if (!url || typeof url !== "string") return [];
  const idx = url.indexOf(PUBLIC_OBJECT_MARKER);
  if (idx === -1) return [url];

  const base = url.slice(0, idx);
  const objectPath = url.slice(idx + PUBLIC_OBJECT_MARKER.length).split("?")[0];
  const renderBase = `${base}/storage/v1/render/image/public/${objectPath}`;

  const candidates = widths.map(
    (w) => `${renderBase}?width=${w}&resize=contain&quality=${quality}`,
  );
  candidates.push(url);
  return candidates;
}
