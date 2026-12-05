import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FsaosWarmup } from "@/components/v2/revs/FsaosWarmup";
import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import { RevsFloatingButton } from "@/components/v2/RevsPanel";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/contexts/AuthContext";
import { CloneProvider } from "@/contexts/CloneContext";
import { CelebrationProvider } from "@/contexts/CelebrationContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { lazy, Suspense, type ReactNode } from "react";
import CompetitorIntelligence from "./pages/CompetitorIntelligence";
import CompetitorsList from "./pages/CompetitorsList";
import CompetitorProfile from "./pages/CompetitorProfile";
import CompetitorEmailDetail from "./pages/CompetitorEmailDetail";
import V2 from "./pages/V2";
import V2Landing from "./pages/V2Landing";
import V2Login from "./pages/V2Login";
import V2Tool from "./pages/V2Tool";
import V2Tools from "./pages/V2Tools";
import V2ItemPage from "./pages/V2ItemPage";
import V2Admin from "./pages/V2Admin";
import V2AdminUsageAnalytics from "./pages/V2AdminUsageAnalytics";
import V2Creator from "./pages/V2Creator";
import V2TopUp from "./pages/V2TopUp";
import V2Settings from "./pages/V2Settings";
import V2Billing from "./pages/V2Billing";
import V2Clones from "./pages/V2Clones";
import V2SharedPrompt from "./pages/V2SharedPrompt";
import V2SharedBook from "./pages/V2SharedBook";
import V2SharedPhoto from "./pages/V2SharedPhoto";
import V2SharedVideo from "./pages/V2SharedVideo";
import V2SharedVsl from "./pages/V2SharedVsl";
import V2Suggestions from "./pages/V2Suggestions";
import V2Invites from "./pages/V2Invites";
import V2Profile from "./pages/V2Profile";
import V2Leaderboard from "./pages/V2Leaderboard";
import V2MemberProfile from "./pages/V2MemberProfile";
import V2MyProgress from "./pages/V2MyProgress";
import V2Badges from "./pages/V2Badges";
import V2Challenges from "./pages/V2Challenges";
import V2Messages from "./pages/V2Messages";
import V2CommunityHub from "./pages/V2CommunityHub";
import V2CommunityFeed from "./pages/V2CommunityFeed";
import V2CommunityShowcase from "./pages/V2CommunityShowcase";
import V2Forums from "./pages/V2Forums";
import V2ForumCategory from "./pages/V2ForumCategory";
import V2ForumThread from "./pages/V2ForumThread";
import V2KnowledgeBases from "./pages/V2KnowledgeBases";
import V2BrandVoiceCreator from "./pages/V2BrandVoiceCreator";
import V2BrandVoiceSelection from "./pages/V2BrandVoiceSelection";
import V2Workspaces from "./pages/V2Workspaces";
import V2MyEmails from "./pages/V2MyEmails";
import V2EmailSetup from "./pages/V2EmailSetup";
import V2EmailDetail from "./pages/V2EmailDetail";
import V2CompetitorIntelligence from "./pages/V2CompetitorIntelligence";
import V2Competitors from "./pages/V2Competitors";
import V2CompetitorProfile from "./pages/V2CompetitorProfile";
import V2CompetitorEmailDetail from "./pages/V2CompetitorEmailDetail";
import V2LeadMagnetGenerator from "./pages/V2LeadMagnetGenerator";
import V2AppDesigner from "./pages/V2AppDesigner";
import V2ContentCalendar from "./pages/V2ContentCalendar";
import V2LandingPageStudio from "./pages/V2LandingPageStudio";
import V2ColoringBookGenerator from "./pages/V2ColoringBookGenerator";
import V2BookCoverGenerator from "./pages/V2BookCoverGenerator";
import V2EbookGenerator from "./pages/V2EbookGenerator";
import V2SunoStudio from "./pages/V2SunoStudio";
import V2AvatarVideoGenerator from "./pages/V2AvatarVideoGenerator";
import V2MorphMe from "./pages/V2MorphMe";
import V2InfographicGenerator from "./pages/V2InfographicGenerator";
import V2Gamma from "./pages/V2Gamma";
import V2ToolsGuide from "./pages/V2ToolsGuide";
import V2MyLibrary from "./pages/V2MyLibrary";
import V2MyPrompts from "./pages/V2MyPrompts";
import V2PromptLibrary from "./pages/V2PromptLibrary";
import V2Prometheus from "./pages/V2Prometheus";
import V2Prompter from "./pages/V2Prompter";
import V2Chat from "./pages/V2Chat";
import V2Revs from "./pages/V2Revs";
import V2ResetPassword from "./pages/V2ResetPassword";
import V2Reset from "./pages/V2Reset";
import V2OAuthSuccess from "./pages/V2OAuthSuccess";
import V2Welcome from "./pages/V2Welcome";
import V2Privacy from "./pages/V2Privacy";
import V2NotFound from "./pages/V2NotFound";
import { V2Gate } from "./components/v2/V2Gate";
import { LegacyRedirect } from "./components/v2/LegacyRedirect";
import { V2PlanRoute } from "./components/v2/tier-lock/V2PlanRoute";
import V2PersonaGenerator from "./pages/v2/PersonaGenerator";
import V2EmailGenerator from "./pages/v2/EmailGenerator";
import V2NewsletterGenerator from "./pages/v2/NewsletterGenerator";
import V2VSLGenerator from "./pages/v2/VSLGenerator";
import V2Transcription from "./pages/v2/Transcription";
import V2WebScraper from "./pages/v2/WebScraper";
import V2FunnelBlueprint from "./pages/v2/FunnelBlueprint";
import V2NewsJackingYouTube from "./pages/v2/NewsJackingYouTube";
import V2HooksOnTap from "./pages/v2/HooksOnTap";
import V2PerfectHire from "./pages/v2/PerfectHire";
import V2PerfectHireSaved from "./pages/v2/PerfectHireSaved";
import V2LogoGenerator from "./pages/v2/LogoGenerator";
import V2VectorGenerator from "./pages/v2/VectorGenerator";
import V2BrandKit from "./pages/v2/BrandKit";
import { CompetitorToolShell } from "./components/v2/CompetitorToolShell";
import { V2_BASE } from "./v2/api/basePath";
import { ItemDialogProvider } from "@/shell";

// v2 foundation (parallel redesign, src/v2/*) — lazy so it ships in its own
// chunk. Mounted at /v2next and still admin + access-code gated (V2Gate).
const V2Next = lazy(() => import("./v2/V2App"));
// Public, no-login share pages — v2 rebuilds, lazy-loaded like other v2 modules.
// Their URLs (/share/:slug, …) are what members have already sent out, so they
// stay where they are.
const SharedPrompt = lazy(() => import("./v2/public/SharedPrompt"));
const SharedEbook = lazy(() => import("./v2/public/SharedEbook"));
const SharedPhoto = lazy(() => import("./v2/public/SharedPhoto"));
const SharedVideo = lazy(() => import("./v2/public/SharedVideo"));
const SharedVSL = lazy(() => import("./v2/public/SharedVSL"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const publicPage = (page: ReactNode) => (
  <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>}>
    {page}
  </Suspense>
);

// Signed-in pages open to every plan.
const member = (page: ReactNode) => <ProtectedRoute>{page}</ProtectedRoute>;

// Plan-gated pages. Matches the 1.0 rules: Elite and above for chat, creator,
// tools and community; Beast for competitor intelligence and funnel blueprints.
const elite = (feature: string, page: ReactNode) => (
  <ProtectedRoute><V2PlanRoute tier="elite" feature={feature}>{page}</V2PlanRoute></ProtectedRoute>
);
const beast = (feature: string, page: ReactNode) => (
  <ProtectedRoute><V2PlanRoute tier="beast" feature={feature}>{page}</V2PlanRoute></ProtectedRoute>
);

// Retired 1.0 addresses and the 2.0 page each one now opens. Params, query
// strings and hashes carry over (see LegacyRedirect).
const LEGACY_REDIRECTS: Array<[from: string, to: string]> = [
  ["/", "/v2"],
  ["/beta", "/v2"],
  ["/pro", "/v2"],
  ["/infinity", "/v2"],
  ["/reset-password", "/v2/reset-password"],
  ["/migrate", "/v2/reset"],
  ["/reset", "/v2/reset"],
  ["/oauth-success", "/v2/oauth-success"],
  ["/privacy", "/v2/privacy"],
  ["/fsaos-migration-demo", "/v2/home"],
  ["/fsaos-flow-b", "/v2/home"],
  ["/welcome", "/v2/welcome"],
  ["/dashboard", "/v2/prompter"],
  ["/my-prompts", "/v2/my-prompts"],
  ["/library", "/v2/library"],
  ["/community-showcase", "/v2/showcase"],
  ["/leaderboard", "/v2/leaderboard"],
  ["/invites", "/v2/invites"],
  ["/profile", "/v2/profile"],
  ["/suggestions", "/v2/suggestions"],
  ["/admin", "/v2/admin"],
  ["/admin/usage-analytics", "/v2/admin/usage-analytics"],
  ["/app-designer", "/v2/app-designer"],
  ["/creator", "/v2/creator"],
  ["/tools", "/v2/tools"],
  ["/tools/:id", "/v2/tools/:id"],
  ["/hooks-on-tap", "/v2/tools/hooks-on-tap"],
  ["/morph-me", "/v2/morph-me"],
  ["/my-library", "/v2/my-library"],
  ["/book-cover-generator", "/v2/book-cover-generator"],
  ["/ebook-generator", "/v2/ebook-generator"],
  ["/coloring-book-generator", "/v2/coloring-book-generator"],
  ["/content-calendar", "/v2/content-calendar"],
  ["/tools/newsletter-generator", "/v2/tools/newsletter-generator"],
  ["/tools/web-scraper", "/v2/tools/web-scraper"],
  ["/tools/email-generator", "/v2/tools/email-generator"],
  ["/tools/persona-generator", "/v2/tools/persona-generator"],
  ["/tools/vsl-generator", "/v2/tools/vsl-generator"],
  ["/tools/transcription", "/v2/tools/transcription"],
  ["/tools/perfect-hire", "/v2/tools/perfect-hire"],
  ["/tools/perfect-hire/saved", "/v2/tools/perfect-hire/saved"],
  ["/tools/perfect-hire/results/:id", "/v2/tools/perfect-hire/results/:id"],
  ["/tools/logo-generator", "/v2/tools/logo-generator"],
  ["/tools/vector-generator", "/v2/tools/vector-generator"],
  ["/tools/brand-kit", "/v2/tools/brand-kit"],
  ["/tools/gamma", "/v2/gamma"],
  ["/tools/funnel-blueprint", "/v2/tools/funnel-blueprint"],
  ["/tools/news-jacking-youtube", "/v2/tools/news-jacking-youtube"],
  ["/landing-page-studio", "/v2/landing-page-studio"],
  ["/clones", "/v2/clones"],
  ["/suno-studio", "/v2/suno-studio"],
  ["/workspaces", "/v2/workspaces"],
  ["/knowledge-bases", "/v2/knowledge-bases"],
  ["/brand-voice-selection", "/v2/brand-voice-selection"],
  ["/brand-voice-creator", "/v2/brand-voice-creator"],
  ["/brand-voice-creator/:id", "/v2/brand-voice-creator/:id"],
  ["/brand-voice-creator/:id/:version", "/v2/brand-voice-creator/:id/:version"],
  ["/competitor-intelligence", "/v2/competitor-intelligence"],
  ["/competitor-intelligence/competitors", "/v2/competitor-intelligence/competitors"],
  ["/competitor-intelligence/competitors/:id", "/v2/competitor-intelligence/competitors/:id"],
  ["/competitor-intelligence/emails/:id", "/v2/competitor-intelligence/emails/:id"],
  ["/my-emails", "/v2/my-emails"],
  ["/my-emails/setup", "/v2/my-emails/setup"],
  ["/chat", "/v2/chat"],
  ["/chat/:conversationId", "/v2/chat/:conversationId"],
  ["/tools-helper", "/v2/tools-helper"],
  ["/prometheus", "/v2/prometheus"],
  ["/avatar-video", "/v2/avatar-video"],
  ["/lead", "/v2/lead"],
  ["/infographic-generator", "/v2/infographic-generator"],
  ["/community-hub", "/v2/community-hub"],
  ["/forums", "/v2/forums"],
  ["/forums/:categorySlug", "/v2/forums/:categorySlug"],
  ["/forums/thread/:threadId", "/v2/forums/thread/:threadId"],
  ["/feed", "/v2/feed"],
  ["/messages", "/v2/messages"],
  ["/my-rank", "/v2/my-progress"],
  ["/members/:userId", "/v2/members/:userId"],
  ["/challenges", "/v2/challenges"],
  ["/badges", "/v2/badges"],
];

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <CloneProvider>
            <CelebrationProvider>
            <WorkspaceProvider>
            <ItemDialogProvider>
            <FsaosWarmup />
            <Routes>
              {/* Public share pages (no auth) */}
              <Route path="/share/:slug" element={publicPage(<SharedPrompt />)} />
              <Route path="/shared-book/:slug" element={publicPage(<SharedEbook />)} />
              <Route path="/shared-photo/:slug" element={publicPage(<SharedPhoto />)} />
              <Route path="/shared-video/:slug" element={publicPage(<SharedVideo />)} />
              <Route path="/vsl/:slug" element={publicPage(<SharedVSL />)} />
              <Route path="/v2/share/:slug" element={<V2SharedPrompt />} />
              <Route path="/v2/shared-book/:slug" element={<V2SharedBook />} />
              <Route path="/v2/shared-photo/:slug" element={<V2SharedPhoto />} />
              <Route path="/v2/shared-video/:slug" element={<V2SharedVideo />} />
              <Route path="/v2/vsl/:slug" element={<V2SharedVsl />} />

              {/* Public 2.0 pages */}
              <Route path="/v2" element={<V2Landing />} />
              <Route path="/v2/login" element={<V2Login />} />
              <Route path="/v2/reset-password" element={<V2ResetPassword />} />
              <Route path="/v2/reset" element={<V2Reset />} />
              <Route path="/v2/oauth-success" element={<V2OAuthSuccess />} />
              <Route path="/v2/privacy" element={<V2Privacy />} />

              {/* Retired 1.0 addresses */}
              {LEGACY_REDIRECTS.map(([from, to]) => (
                <Route key={from} path={from} element={<LegacyRedirect to={to} />} />
              ))}

              {/* Every plan */}
              <Route path="/v2/home" element={member(<V2 />)} />
              <Route path="/v2/app" element={<Navigate to="/v2/home" replace />} />
              <Route path="/v2/welcome" element={member(<V2Welcome />)} />
              <Route path="/v2/prompter" element={member(<V2Prompter />)} />
              <Route path="/v2/prometheus" element={member(<V2Prometheus />)} />
              <Route path="/v2/library" element={member(<V2PromptLibrary />)} />
              <Route path="/v2/my-prompts" element={member(<V2MyPrompts />)} />
              <Route path="/v2/knowledge-bases" element={member(<V2KnowledgeBases />)} />
              <Route path="/v2/brand-voice-selection" element={member(<V2BrandVoiceSelection />)} />
              <Route path="/v2/brand-voice-creator" element={member(<V2BrandVoiceCreator />)} />
              <Route path="/v2/brand-voice-creator/:id" element={member(<V2BrandVoiceCreator />)} />
              <Route path="/v2/brand-voice-creator/:id/:version" element={member(<V2BrandVoiceCreator />)} />
              <Route path="/v2/profile" element={member(<V2Profile />)} />
              <Route path="/v2/settings" element={member(<V2Settings />)} />
              <Route path="/v2/invites" element={member(<V2Invites />)} />
              <Route path="/v2/suggestions" element={member(<V2Suggestions />)} />
              {/* create-checkout and customer-portal return here. */}
              <Route path="/v2/billing" element={member(<V2Billing />)} />
              <Route path="/v2/top-up" element={member(<V2TopUp />)} />
              {/* Basic includes 10 presentations a month (quota enforced by gamma-generate). */}
              <Route path="/v2/gamma" element={member(<V2Gamma />)} />

              {/* Admin pages check the admin role themselves. */}
              <Route path="/v2/admin" element={member(<V2Admin />)} />
              <Route path="/v2/admin/usage-analytics" element={member(<V2AdminUsageAnalytics />)} />
              <Route path="/v2/landing-page-studio" element={member(<V2LandingPageStudio />)} />

              {/* Elite and above */}
              <Route path="/v2/chat" element={elite("Chat", <V2Chat />)} />
              <Route path="/v2/chat/:conversationId" element={elite("Chat", <V2Chat />)} />
              <Route path="/v2/revs" element={elite("Revven Agent", <V2Revs />)} />
              {/* FSAOS item shell — the splat is the item's VFS path.
                  /v2/item/root/accounts/abc/revven-agent  ->  /root/accounts/abc/revven-agent */}
              <Route path="/v2/item/*" element={elite("Revven Agent", <V2ItemPage />)} />
              <Route path="/v2/creator" element={elite("Creator Studio", <V2Creator />)} />
              <Route path="/v2/clones" element={elite("Clones", <V2Clones />)} />
              <Route path="/v2/my-library" element={elite("My Library", <V2MyLibrary />)} />
              <Route path="/v2/workspaces" element={elite("Workspaces", <V2Workspaces />)} />
              <Route path="/v2/tools" element={elite("Tools", <V2Tools />)} />
              <Route path="/v2/tools/:id" element={elite("Tools", <V2Tool />)} />
              <Route path="/v2/tools-helper" element={elite("Tools Guide", <V2ToolsGuide />)} />
              <Route path="/v2/lead" element={elite("Lead Magnet Generator", <V2LeadMagnetGenerator />)} />
              <Route path="/v2/app-designer" element={elite("App Designer", <V2AppDesigner />)} />
              <Route path="/v2/content-calendar" element={elite("Social Media Calendar", <V2ContentCalendar />)} />
              <Route path="/v2/coloring-book-generator" element={elite("Coloring Book Creator", <V2ColoringBookGenerator />)} />
              <Route path="/v2/book-cover-generator" element={elite("Book Cover Generator", <V2BookCoverGenerator />)} />
              <Route path="/v2/ebook-generator" element={elite("Ebook Generator", <V2EbookGenerator />)} />
              <Route path="/v2/suno-studio" element={elite("Music Studio", <V2SunoStudio />)} />
              <Route path="/v2/avatar-video" element={elite("AI Avatar Video", <V2AvatarVideoGenerator />)} />
              <Route path="/v2/morph-me" element={elite("Morph Me", <V2MorphMe />)} />
              <Route path="/v2/infographic-generator" element={elite("Infographic Generator", <V2InfographicGenerator />)} />
              <Route path="/v2/tools/persona-generator" element={elite("Customer Persona Generator", <V2PersonaGenerator />)} />
              <Route path="/v2/tools/email-generator" element={elite("Email Generator", <V2EmailGenerator />)} />
              <Route path="/v2/tools/newsletter-generator" element={elite("Newsletter Generator", <V2NewsletterGenerator />)} />
              <Route path="/v2/tools/vsl-generator" element={elite("VSL Script Generator", <V2VSLGenerator />)} />
              <Route path="/v2/tools/transcription" element={elite("Audio Transcription", <V2Transcription />)} />
              <Route path="/v2/tools/web-scraper" element={elite("Web Scraper", <V2WebScraper />)} />
              <Route path="/v2/tools/news-jacking-youtube" element={elite("News Jacking YouTube", <V2NewsJackingYouTube />)} />
              <Route path="/v2/tools/hooks-on-tap" element={elite("Hooks On Tap", <V2HooksOnTap />)} />
              <Route path="/v2/tools/perfect-hire" element={elite("Perfect Hire Generator", <V2PerfectHire />)} />
              <Route path="/v2/tools/perfect-hire/saved" element={elite("Perfect Hire Generator", <V2PerfectHireSaved />)} />
              <Route path="/v2/tools/perfect-hire/results/:id" element={elite("Perfect Hire Generator", <V2PerfectHire />)} />
              <Route path="/v2/tools/logo-generator" element={elite("Logo Generator", <V2LogoGenerator />)} />
              <Route path="/v2/tools/vector-generator" element={elite("Vector Generator", <V2VectorGenerator />)} />
              <Route path="/v2/tools/brand-kit" element={elite("Brand Kit Builder", <V2BrandKit />)} />
              <Route path="/v2/my-emails" element={elite("Email Coaching", <V2MyEmails />)} />
              <Route path="/v2/my-emails/setup" element={elite("Email Coaching", <V2EmailSetup />)} />
              <Route path="/v2/my-emails/:id" element={elite("Email Coaching", <V2EmailDetail />)} />
              <Route path="/v2/community-hub" element={elite("Revven Community", <V2CommunityHub />)} />
              <Route path="/v2/feed" element={elite("Revven Community", <V2CommunityFeed />)} />
              <Route path="/v2/showcase" element={elite("Community Showcase", <V2CommunityShowcase />)} />
              <Route path="/v2/forums" element={elite("Revven Community", <V2Forums />)} />
              <Route path="/v2/forums/thread/:threadId" element={elite("Revven Community", <V2ForumThread />)} />
              <Route path="/v2/forums/:categorySlug" element={elite("Revven Community", <V2ForumCategory />)} />
              <Route path="/v2/members/:userId" element={elite("Revven Community", <V2MemberProfile />)} />
              <Route path="/v2/messages" element={elite("Revven Community", <V2Messages />)} />
              <Route path="/v2/challenges" element={elite("Revven Community", <V2Challenges />)} />
              <Route path="/v2/badges" element={elite("Revven Community", <V2Badges />)} />
              <Route path="/v2/my-progress" element={elite("Revven Community", <V2MyProgress />)} />
              <Route path="/v2/leaderboard" element={elite("Revven Community", <V2Leaderboard />)} />

              {/* Beast only */}
              <Route path="/v2/competitor-intelligence" element={beast("Competitor Intelligence", <V2CompetitorIntelligence />)} />
              <Route path="/v2/competitor-intelligence/competitors" element={beast("Competitor Intelligence", <V2Competitors />)} />
              <Route path="/v2/competitor-intelligence/competitors/:id" element={beast("Competitor Intelligence", <V2CompetitorProfile />)} />
              <Route path="/v2/competitor-intelligence/emails/:id" element={beast("Competitor Intelligence", <V2CompetitorEmailDetail />)} />
              <Route path="/v2/tools/competitor-intelligence" element={beast("Competitor Intelligence", <CompetitorToolShell><CompetitorIntelligence embedded /></CompetitorToolShell>)} />
              <Route path="/v2/tools/competitor-intelligence/competitors" element={beast("Competitor Intelligence", <CompetitorToolShell><CompetitorsList /></CompetitorToolShell>)} />
              <Route path="/v2/tools/competitor-intelligence/competitors/:id" element={beast("Competitor Intelligence", <CompetitorToolShell><CompetitorProfile /></CompetitorToolShell>)} />
              <Route path="/v2/tools/competitor-intelligence/emails/:id" element={beast("Competitor Intelligence", <CompetitorToolShell><CompetitorEmailDetail /></CompetitorToolShell>)} />
              <Route path="/v2/tools/funnel-blueprint" element={beast("Funnel Blueprint Creator", <V2FunnelBlueprint />)} />

              {/* v2 foundation (parallel redesign) — served at /v2next behind the
                  admin + access-code gate; the base flips to /v2 at cutover once
                  every tool is migrated. Contract: src/v2/ARCHITECTURE.md */}
              <Route path={`${V2_BASE}/*`} element={<ProtectedRoute><V2Gate><Suspense fallback={<div className="flex items-center justify-center h-full"><div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" /></div>}><V2Next /></Suspense></V2Gate></ProtectedRoute>} />

              <Route path="/v2/*" element={<V2NotFound />} />
              <Route path="*" element={<V2NotFound />} />
            </Routes>
            <RevsFloatingButton />
            </ItemDialogProvider>
            </WorkspaceProvider>
            </CelebrationProvider>
            </CloneProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
