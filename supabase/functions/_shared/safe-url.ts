// Shared SSRF guard for server-side fetches of caller-supplied URLs.
// Only allows https:// URLs pointing at known-safe hosts (project storage + trusted CDNs).

const ALLOWED_HOST_SUFFIXES = [
  ".supabase.co",
  ".supabase.in",
  ".fal.media",
  ".fal.ai",
  "fal.media",
  "v3.fal.media",
  ".r2.cloudflarestorage.com",
  ".lovable.app",
];

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "169.254.169.254",
  "metadata.google.internal",
]);

function isPrivateAddress(hostname: string): boolean {
  if (BLOCKED_HOSTNAMES.has(hostname)) return true;
  if (hostname.endsWith(".localhost") || hostname.endsWith(".internal")) return true;
  // IPv6 loopback / link-local / unique-local
  if (hostname.startsWith("[")) return true;
  const v4 = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    return true; // reject bare IP literals outright
  }
  return false;
}

/** Returns true when the URL is safe for the server to fetch. */
export function isSafeFetchUrl(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length === 0) return false;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (isPrivateAddress(host)) return false;
  return ALLOWED_HOST_SUFFIXES.some((s) => host === s.replace(/^\./, "") || host.endsWith(s));
}

/** Throws when the URL is not safe to fetch server-side. */
export function assertSafeFetchUrl(raw: unknown): string {
  if (!isSafeFetchUrl(raw)) {
    throw new Error("Refusing to fetch untrusted URL");
  }
  return raw;
}
