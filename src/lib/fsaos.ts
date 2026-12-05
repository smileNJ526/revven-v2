import {
  initSession,
  setCachedToken,
  setScope,
  gatewayCall,
  getSessionEntry,
  type ResolveResponse,
} from "@ai4b-team/fsaos-gateway-sdk";
import { supabase } from "@/integrations/supabase/client";

// Per the Revven-as-FSAOS-client plan: exchange the Revven session token at
// the gateway door for a short-lived FSAOS JWT ("exchange at the door").
const FSAOS_API = "https://api.fsaos.ai";

// FSAOS resolves our VFS scope by hostname, and only `revven.com` is
// registered. Every deploy target must present that — window.location.hostname
// is the bare IP on the staging VM, which resolves to nothing.
const FSAOS_HOSTNAME = "revven.com";

let cached: { jwt: string; exp: number } | null = null;
// The user's own FSAOS account path from the exchange response — the correct
// scope anchor for member-level queries (the domain scope is too broad and
// permission-denies regular members).
let accountPath: string | null = null;
// Single-flight guard: the gateway mints via a one-time link, so concurrent
// exchanges race and all but the first fail with otp_expired. Everyone who
// asks while an exchange is in flight shares its result.
let inflight: Promise<string | null> | null = null;

/** Drop the cached FSAOS JWT (call on a 401 from the gateway, then retry once). */
export function clearFsaosToken() {
  cached = null;
}

export async function fsaosToken(): Promise<string | null> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.jwt;
  if (inflight) return inflight;

  const session = (await supabase.auth.getSession()).data.session;
  if (!session) return null;
  if (cached && cached.exp - 60 > Math.floor(Date.now() / 1000)) return cached.jwt;
  if (inflight) return inflight;

  inflight = exchange(session.access_token).finally(() => {
    inflight = null;
  });
  return inflight;
}

async function exchange(accessToken: string): Promise<string | null> {
  try {
    const r = await fetch(`${FSAOS_API}/auth/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // NOTE: the gateway reads the Origin header first and only falls back to
      // this field when Origin is absent — so from a browser this is currently
      // inert and the exchange still 403s CLIENT_NOT_REGISTERED off-domain.
      // Sending the right value anyway so it works the moment the gateway
      // prefers an explicit hostname (or the staging IP gets registered).
      body: JSON.stringify({
        token: accessToken,
        hostname: FSAOS_HOSTNAME,
      }),
    });
    const j = await r.json();
    if (!j.success) {
      // USER_NOT_LINKED = user not migrated yet; treat as unavailable, not an error.
      console.warn("[fsaos]", j.error, j.message ?? "");
      return null;
    }
    cached = { jwt: j.fsaos_jwt, exp: j.expires_at };
    if (j.account_path) accountPath = j.account_path;
    // Keep the SDK's embed config in sync: its websocket (token streaming)
    // reads embedToken as a plain string and puts it in the connection URL.
    const cfg = (window as any).__FSAOS_CONFIG__;
    if (cfg) cfg.embedToken = cached.jwt;
    return cached.jwt;
  } catch (err) {
    console.warn("[fsaos] token exchange failed", err);
    return null;
  }
}

/**
 * Hand the exchanged FSAOS JWT to the SDK and unblock its request pipeline.
 *
 * The SDK blocks every gateway call on two things we must provide ourselves
 * (the FSAOS page runtime normally does this, but we embed the SDK directly):
 *   1. an auth token via setCachedToken() — its internal supabase client
 *      never sees our app's session;
 *   2. a scope anchor via setScope() — without it, awaitAnchorReady() never
 *      resolves and calls hang forever.
 */
async function linkFsaos(): Promise<void> {
  const jwt = await fsaosToken();
  if (jwt) setCachedToken(jwt);
  try {
    const entry = await initSession();
    // Anchor to the user's own account (from the exchange), not the domain
    // scope — members are permission-denied at the domain level.
    const scope = accountPath ?? entry?.scope_path;
    if (scope) setScope(scope);
  } catch (err) {
    console.warn("[fsaos] session init failed", err);
  }
}

let cachedScopePath: string | null | undefined;

/**
 * The signed-in user's own scope path on the gateway: the account path from
 * the token exchange when present, else from their memberships. Member-level
 * queries must be scoped here — the domain scope permission-denies members.
 */
async function fsaosMemberScopePath(): Promise<string | null> {
  if (accountPath) return accountPath;
  if (cachedScopePath !== undefined) return cachedScopePath;
  const res = (await gatewayCall("list-memberships", {})) as unknown as {
    memberships?: Array<{
      account_path?: string;
      personal_space_path?: string | null;
    }>;
  };
  const first = res.memberships?.[0];
  cachedScopePath = first?.personal_space_path || first?.account_path || null;
  if (!cachedScopePath) console.warn("[fsaos] no memberships for user");
  return cachedScopePath;
}

/**
 * Search the user's synced records via the FSAOS resolve endpoint, scoped to
 * their member path. Returns `null` when FSAOS is unavailable (not linked,
 * signed out, or session init failed) so callers can fail soft.
 */
export async function fsaosResolve(
  query: string,
  limit = 8,
): Promise<ResolveResponse | null> {
  let scopePath: string | null;
  try {
    const jwt = await fsaosToken();
    if (!jwt) return null; // not linked / signed out → search unavailable
    setCachedToken(jwt);
    if (!getSessionEntry()) await initSession();
    scopePath = await fsaosMemberScopePath();
  } catch (err) {
    console.warn(
      "[fsaos] resolve setup failed",
      err instanceof Error ? `${err.name}: ${err.message}` : JSON.stringify(err),
    );
    return null;
  }
  if (!scopePath) return null;

  try {
    const res = await gatewayCall("resolve", {
      query,
      limit,
      include_schema: true, // needed to get type_data.url back
      _scope_path: scopePath,
    });
    return res as unknown as ResolveResponse;
  } catch (err) {
    console.warn(
      "[fsaos] resolve failed",
      err instanceof Error ? `${err.name}: ${err.message}` : JSON.stringify(err),
    );
    return null;
  }
}

export function bootFsaos() {
  // No gatewayUrl override — the SDK uses its own built-in gateway default.
  // embedToken must be the JWT string itself (the SDK's websocket embeds it
  // verbatim in its URL); it's filled in by exchange() and starts null.
  (window as any).__FSAOS_CONFIG__ = {
    edgeBaseUrl: "https://fsaos-dispatch.radns.workers.dev",
    // initSession() resolves our VFS scope by hostname, defaulting to
    // window.location.hostname — a bare IP on the staging VM, which 404s with
    // DOMAIN_NOT_FOUND. No-op in production, where the hostname already matches.
    hostname: FSAOS_HOSTNAME,
    embedToken: cached?.jwt ?? null,
  };
  linkFsaos();
  // Keep the FSAOS JWT fresh so the streaming websocket never runs on an
  // expired token: fsaosToken() re-exchanges when within 60s of expiry (and
  // exchange() pushes the new token into __FSAOS_CONFIG__.embedToken).
  setInterval(() => {
    fsaosToken();
  }, 60_000);
  // Re-link when the user logs in after boot (token exchange needs a session).
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session) linkFsaos();
  });
}
