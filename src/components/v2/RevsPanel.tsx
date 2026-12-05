import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { Bot, ChevronsRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { V2ChatInput } from "@/components/v2/chat/V2ChatInput";
import {
  RevsFsaosChat,
  composeRevsMessage,
} from "@/components/v2/revs/RevsFsaosChat";
import { bumpRevsChallenges } from "@/lib/revsChallenges";
import { useUserProfile } from "@/hooks/useUserProfile";
import { hasTier } from "@/components/v2/tier-lock/V2TierLock";

// Public/unauthenticated v2 surfaces where the widget must not appear,
// plus the Revs chat itself.
const HIDDEN_PATHS = [
  "/v2/login",
  "/v2/revs",
  "/v2/share",
  "/v2/shared-book",
  "/v2/shared-photo",
  "/v2/shared-video",
  "/v2/vsl",
  "/v2/reset",
  "/v2/oauth-success",
  "/v2/privacy",
];

/**
 * App-level floating "Ask Revs" button. Rendered once in App.tsx so it covers
 * every v2 page (including standalone tool pages that don't use V2Layout),
 * except the Revs chat and public share pages.
 */
export function RevsFloatingButton() {
  const location = useLocation();
  const [panelOpen, setPanelOpen] = useState(false);
  // Follow the v2 shell's dark mode. `v2_dark` is the app-wide key every v2
  // shell and tool page persists; reading a different one desyncs this widget
  // from the rest of the app.
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    const sync = () => setIsDark(localStorage.getItem("v2_dark") === "true");
    window.addEventListener("v2-theme-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("v2-theme-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // The agent is a paid feature: same plan rule as the /v2/revs route.
  const { data: profile } = useUserProfile();
  const canUseAgent = hasTier(profile, "elite", { adminOverride: true });

  const path = location.pathname;
  const isV2AppPage =
    canUseAgent &&
    path.startsWith("/v2/") &&
    !HIDDEN_PATHS.some((p) => path.startsWith(p));

  // Shrink the app content (margin on #root) only while the panel is open AND
  // on an eligible page; close the panel when navigating to a hidden route so
  // the layout never stays shifted.
  useEffect(() => {
    if (!isV2AppPage && panelOpen) setPanelOpen(false);
    const shifted = panelOpen && isV2AppPage;
    document.documentElement.classList.toggle("revs-panel-open", shifted);
    return () => document.documentElement.classList.remove("revs-panel-open");
  }, [panelOpen, isV2AppPage]);

  if (!isV2AppPage) return null;

  return (
    <div className={`v2-theme ${isDark ? "dark" : ""}`}>
      {!panelOpen && (
      <button
        type="button"
        onClick={() => setPanelOpen(true)}
        title="Ask Revven Agent"
        aria-label="Ask Revven Agent"
        className="group fixed bottom-6 right-6 z-50 flex h-12 items-center justify-center rounded-full bg-primary px-3 text-primary-foreground shadow-lg transition-all hover:scale-105"
        data-testid="button-revs-widget"
      >
        <Bot className="h-6 w-6 shrink-0" aria-hidden />
        <span className="max-w-0 overflow-hidden whitespace-nowrap text-sm font-medium opacity-0 transition-all duration-300 group-hover:ml-2 group-hover:max-w-[6rem] group-hover:opacity-100">
          Ask Revven Agent
        </span>
      </button>
      )}
      <RevsPanel open={panelOpen} onOpenChange={setPanelOpen} isDark={isDark} />
    </div>
  );
}

const QUICK_PROMPTS = [
  "What's new in Revven 2.0?",
  "What is the Revven Agent?",
  "What tools should I start with?",
];

/**
 * Right-hand "Ask Revs" panel, opened from the floating widget. Keeps the
 * original landing UI (greeting, stacked quick prompts, input at the bottom);
 * sending a message swaps the body for a standalone Revven Agent (FSAOS)
 * chat inside the panel — no redirect. The thread still shows up later in
 * the agent tab's history.
 */
export default function RevsPanel({
  open,
  onOpenChange,
  isDark = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDark?: boolean;
}) {
  // Set on first send: the panel body becomes the live chat for this prompt.
  const [chat, setChat] = useState<{ prompt: string; key: string } | null>(null);

  const handleSend = (
    message: string,
    attachments?: Array<{ name: string; text: string; path: string }>,
    images?: Array<{ name: string; base64: string; url: string; path: string }>,
  ) => {
    setChat({
      prompt: composeRevsMessage(message, attachments, images),
      key: crypto.randomUUID(),
    });
  };

  if (!open) return null;

  return (
    <aside
      className={`v2-theme ${isDark ? "dark" : ""} fixed inset-y-0 right-0 z-50 flex w-full flex-col gap-4 border-l bg-background p-6 text-foreground shadow-xl duration-300 animate-in slide-in-from-right sm:max-w-md`}
      role="complementary"
      aria-label="Ask Revven Agent panel"
      data-testid="panel-revs"
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Bot className="h-4 w-4" aria-hidden />
            </span>
            Ask Revven Agent
          </h2>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => onOpenChange(false)}
            aria-label="Hide Ask Revven Agent"
            title="Hide"
            data-testid="button-close-revs"
          >
            <ChevronsRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Your Revven Agent. Ask anything — Trust me, I know everything.
        </p>
      </div>

      {chat ? (
        /* Standalone chat: RevsFsaosChat positions its input absolutely, so
           it needs a relative, height-bounded container. */
        <div className="relative -mx-6 -mb-6 flex min-h-0 flex-1 flex-col overflow-hidden">
          <RevsFsaosChat
            key={chat.key}
            initialPrompt={chat.prompt}
            initialPromptKey={chat.key}
            onRootCreated={() => {
              bumpRevsChallenges(["revs_chats", "revs_panel_chats"]);
            }}
          />
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-end gap-3 overflow-y-auto pt-4">
          <div className="flex flex-col items-stretch gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <Button
                key={prompt}
                variant="outline"
                size="sm"
                className="justify-start rounded-lg text-left text-xs text-foreground/80 hover:text-foreground"
                onClick={() => handleSend(prompt)}
                data-testid={`button-revs-prompt-${prompt.slice(0, 12)}`}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                {prompt}
              </Button>
            ))}
          </div>
          <V2ChatInput onSend={handleSend} placeholder="Message Revven Agent..." />
        </div>
      )}
    </aside>
  );
}
