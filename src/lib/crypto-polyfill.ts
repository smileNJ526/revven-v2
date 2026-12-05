/**
 * `crypto.randomUUID` fallback for insecure contexts. Imported for side effect
 * only — see main.tsx, where it must load before any other module.
 *
 * Why this exists: `crypto.randomUUID` is defined only in a *secure context*
 * (HTTPS, or localhost). The staging VM serves over plain HTTP from a bare IP,
 * so the method is `undefined` there and the ~20 unguarded `crypto.randomUUID()`
 * call sites across v1 and v2 throw a TypeError during render — which unwinds
 * the React tree and blanks the page. `V2ChatSidebar` is one of them, which is
 * why /v2/chat rendered empty.
 *
 * `crypto.getRandomValues` is NOT secure-context gated, so the fallback is a
 * real RFC 4122 v4 UUID rather than a `Math.random()` stand-in — callers that
 * persist these IDs get the same collision properties as the native method.
 *
 * This is a workaround, not the fix. Serving staging over HTTPS removes the
 * need for it, and for the identical gating on `crypto.subtle`, service
 * workers, and the async clipboard API. Delete this module when that happens.
 */

type UUID = `${string}-${string}-${string}-${string}-${string}`;

function uuidV4(): UUID {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  // RFC 4122 §4.4 — pin the version (4) and variant (10xx) bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex: string[] = [];
  for (const byte of bytes) hex.push(byte.toString(16).padStart(2, "0"));

  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-") as UUID;
}

if (typeof crypto !== "undefined" && typeof crypto.randomUUID !== "function") {
  crypto.randomUUID = uuidV4;
}
