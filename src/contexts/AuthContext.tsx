import { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: (redirectTo?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    let mounted = true;
    let subscription: { unsubscribe: () => void } | null = null;

    const isCorruptTokenError = (err: unknown): boolean => {
      const msg = (err as { message?: string })?.message?.toLowerCase() ?? "";
      const code = (err as { code?: string })?.code?.toLowerCase() ?? "";
      return (
        msg.includes("missing sub claim") ||
        msg.includes("invalid claim") ||
        msg.includes("bad_jwt") ||
        msg.includes("invalid jwt") ||
        code === "bad_jwt"
      );
    };

    const purgeCorruptAuthStorage = () => {
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && (key.startsWith("sb-") || key.includes("supabase.auth"))) {
            localStorage.removeItem(key);
          }
        }
      } catch {
        // ignore
      }
    };

    const initializeAuth = async () => {
      try {
        // Step 1: load initial session FIRST (await to avoid race with listener)
        const { data: { session: initialSession }, error: sessionError } =
          await supabase.auth.getSession();

        if (!mounted) return;

        // Auto-recover from a corrupt token (e.g. "missing sub claim", bad_jwt)
        // left in localStorage from an older session — clear it and start fresh
        // so the user doesn't get stuck in a redirect loop.
        if (sessionError && isCorruptTokenError(sessionError)) {
          console.warn("[AUTH] Corrupt token detected on init — purging", sessionError);
          try { await supabase.auth.signOut({ scope: "local" } as never); } catch { /* ignore */ }
          purgeCorruptAuthStorage();
          setSession(null);
          setUser(null);
          setLoading(false);
          return;
        }

        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        setLoading(false);

        // Step 2: subscribe AFTER initial state is set
        const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
          if (!mounted) return;

          // Explicit TOKEN_REFRESHED handler with recovery — never logout on refresh
          if (event === "TOKEN_REFRESHED") {
            if (newSession?.user) {
              setSession(newSession);
              setUser(newSession.user);
            } else {
              // Defer Supabase calls outside the auth callback to avoid auth deadlocks.
              setTimeout(async () => {
                if (!mounted) return;
                const { data: { session: recovered } } = await supabase.auth.getSession();
                if (recovered?.user) {
                  setSession(recovered);
                  setUser(recovered.user);
                }
                // Otherwise: keep current state, do NOT force-logout
              }, 0);
            }
            return;
          }

          if (event === "INITIAL_SESSION") {
            setSession(newSession);
            setUser(newSession?.user ?? null);
            return;
          }

          if (event === "SIGNED_IN") {
            setSession(newSession);
            setUser(newSession?.user ?? null);
            queryClient.invalidateQueries({ queryKey: ["profile"] });

            if (newSession?.user) {
              const currentPath = window.location.pathname;
              const isRecoveryFlow =
                window.location.hash.includes("type=recovery") ||
                currentPath === "/reset-password" ||
                currentPath === "/v2/reset-password";

              if (isRecoveryFlow) return;

              if (
                currentPath === "/" ||
                currentPath === "/auth" ||
                currentPath === "/v2"
              ) {
                // Every member now uses the 2.0 app.
                navigate("/v2/home");
              }
            }
            return;
          }

          if (event === "SIGNED_OUT") {
            // Defensive: a transient SIGNED_OUT can fire during refresh-token
            // storms or multi-tab activity. Verify there is truly no session
            // before clearing — this prevents losing in-flight work (drafts,
            // unsaved forms) when the token simply refreshed.
            setTimeout(async () => {
              if (!mounted) return;
              try {
                const { data: { session: stillThere } } = await supabase.auth.getSession();
                if (stillThere?.user) {
                  setSession(stillThere);
                  setUser(stillThere.user);
                  return;
                }
              } catch {
                // fall through to clear
              }
              setSession(null);
              setUser(null);
            }, 0);
            return;
          }

          if (event === "USER_UPDATED") {
            setSession(newSession);
            setUser(newSession?.user ?? null);
            return;
          }
        });

        subscription = data.subscription;
      } catch (err) {
        console.error("[AUTH] Initialization error:", err);
        if (isCorruptTokenError(err)) {
          console.warn("[AUTH] Corrupt token in catch — purging storage");
          try { await supabase.auth.signOut({ scope: "local" } as never); } catch { /* ignore */ }
          purgeCorruptAuthStorage();
          if (mounted) {
            setSession(null);
            setUser(null);
          }
        }
        if (mounted) setLoading(false);
      }
    };

    initializeAuth();

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  const signOut = async (redirectTo: string = "/v2") => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    } finally {
      setSession(null);
      setUser(null);
      navigate(redirectTo);
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
