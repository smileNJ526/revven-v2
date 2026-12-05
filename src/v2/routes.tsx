/**
 * @file Typed route registry for the /v2 subtree — the ONE place routes are added.
 * @layer app-shell
 *
 * Allowed imports: @/v2/* (pages only), @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * To add a page: create it under src/v2/pages (or a feature slice), then append
 * ONE entry to {@link v2Routes}. V2App renders the registry; V2Layout renders
 * nav from it. Never add <Route> elements anywhere else in v2.
 */
import {
  ArchiveBoxIcon,
  BanknotesIcon,
  BookmarkIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
  Cog6ToothIcon,
  DocumentArrowDownIcon,
  EnvelopeIcon,
  FaceSmileIcon,
  FilmIcon,
  GlobeAltIcon,
  HeartIcon,
  HomeIcon,
  IdentificationIcon,
  MapIcon,
  MegaphoneIcon,
  MicrophoneIcon,
  MusicalNoteIcon,
  NewspaperIcon,
  PaintBrushIcon,
  PencilSquareIcon,
  PhotoIcon,
  PlayCircleIcon,
  PresentationChartBarIcon,
  QuestionMarkCircleIcon,
  RocketLaunchIcon,
  SparklesIcon,
  SwatchIcon,
  UserGroupIcon,
  UsersIcon,
  VideoCameraIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, ReactElement, SVGProps } from "react";
import { V2_BASE } from "@/v2/api/basePath";
import { AvatarVideoPage } from "@/v2/pages/AvatarVideoPage";
import { BookCoverGeneratorPage } from "@/v2/pages/BookCoverGeneratorPage";
import { BrandKitPage } from "@/v2/pages/BrandKitPage";
import { ColoringBookGeneratorPage } from "@/v2/pages/ColoringBookGeneratorPage";
import { CompetitorEmailDetailPage } from "@/v2/pages/CompetitorEmailDetailPage";
import { CompetitorIntelligencePage } from "@/v2/pages/CompetitorIntelligencePage";
import { CompetitorProfilePage } from "@/v2/pages/CompetitorProfilePage";
import { CompetitorsListPage } from "@/v2/pages/CompetitorsListPage";
import { ContentCalendarPage } from "@/v2/pages/ContentCalendarPage";
import { MyEmailsPage } from "@/v2/pages/MyEmailsPage";
import { MyEmailsSetupPage } from "@/v2/pages/MyEmailsSetupPage";
import { EbookGeneratorPage } from "@/v2/pages/EbookGeneratorPage";
import { EmailGeneratorPage } from "@/v2/pages/EmailGeneratorPage";
import { FunnelBlueprintPage } from "@/v2/pages/FunnelBlueprintPage";
import { GammaPage } from "@/v2/pages/GammaPage";
import { HomePage } from "@/v2/pages/HomePage";
import { HooksOnTapPage } from "@/v2/pages/HooksOnTapPage";
import { InfographicGeneratorPage } from "@/v2/pages/InfographicGeneratorPage";
import { LandingPageStudioPage } from "@/v2/pages/LandingPageStudioPage";
import { LeadMagnetGeneratorPage } from "@/v2/pages/LeadMagnetGeneratorPage";
import { LogoGeneratorPage } from "@/v2/pages/LogoGeneratorPage";
import { MorphMePage } from "@/v2/pages/MorphMePage";
import { NewsJackingYouTubePage } from "@/v2/pages/NewsJackingYouTubePage";
import { NewsletterGeneratorPage } from "@/v2/pages/NewsletterGeneratorPage";
import { PerfectHirePage } from "@/v2/pages/PerfectHirePage";
import { PerfectHireSavedPage } from "@/v2/pages/PerfectHireSavedPage";
import { PersonaGeneratorPage } from "@/v2/pages/PersonaGeneratorPage";
import { PlaceholderPage } from "@/v2/pages/PlaceholderPage";
import { SettingsPage } from "@/v2/pages/SettingsPage";
import { SunoStudioPage } from "@/v2/pages/SunoStudioPage";
import { ToolsPage } from "@/v2/pages/ToolsPage";
import { TopUpPage } from "@/v2/pages/TopUpPage";
import { TranscriptionPage } from "@/v2/pages/TranscriptionPage";
import { VSLGeneratorPage } from "@/v2/pages/VSLGeneratorPage";
import { VectorGeneratorPage } from "@/v2/pages/VectorGeneratorPage";
import { WebScraperPage } from "@/v2/pages/WebScraperPage";

/** Icon component shape (Heroicons outline set — the v2 shell's icon set). */
export type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

/** A single /v2 route registration. */
export interface V2Route {
  /** Path relative to /v2 — "" is the index route. No leading slash. */
  readonly path: string;
  /** Human-readable name, used for layout nav and debugging. */
  readonly label: string;
  /** Sidebar nav icon (Heroicons 24/outline). */
  readonly icon: NavIcon;
  /** The page element rendered inside V2Layout's <Outlet>. */
  readonly element: ReactElement;
  /** When true, V2App wraps the element in <RequireAuth>. */
  readonly requiresAuth: boolean;
  /** When true, the route is registered but omitted from the sidebar nav
   *  (e.g. Settings, which is reached from the profile menu). */
  readonly hideFromNav?: boolean;
}

/**
 * Every routable v2 page, in nav order. Screens not yet migrated use
 * {@link PlaceholderPage} with a link to their v1 route — swap the element
 * for the real v2 page when its feature slice lands (ARCHITECTURE.md §11).
 */
export const v2Routes: readonly V2Route[] = [
  { path: "", label: "Home", icon: HomeIcon, element: <HomePage />, requiresAuth: true },
  {
    path: "chat",
    label: "Chat",
    icon: ChatBubbleLeftRightIcon,
    element: <PlaceholderPage title="Chat" v1Path="/chat" />,
    requiresAuth: true,
  },
  {
    path: "prompter",
    label: "Prompter",
    icon: SparklesIcon,
    element: <PlaceholderPage title="Prompter" v1Path="/dashboard" />,
    requiresAuth: true,
  },
  {
    path: "creator",
    label: "Creator",
    icon: PaintBrushIcon,
    element: <PlaceholderPage title="Creator" v1Path="/creator" />,
    requiresAuth: true,
  },
  {
    path: "tools",
    label: "Tools",
    icon: WrenchScrewdriverIcon,
    element: <ToolsPage />,
    requiresAuth: true,
  },
  {
    path: "tools/hooks-on-tap",
    label: "Hooks On Tap",
    icon: MegaphoneIcon,
    element: <HooksOnTapPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/vector-generator",
    label: "Vector Generator",
    icon: PencilSquareIcon,
    element: <VectorGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/logo-generator",
    label: "Logo Generator",
    icon: SwatchIcon,
    element: <LogoGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/infographic-generator",
    label: "Infographic Generator",
    icon: PhotoIcon,
    element: <InfographicGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/gamma",
    label: "Gamma",
    icon: PresentationChartBarIcon,
    element: <GammaPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/suno-studio",
    label: "Suno Studio",
    icon: MusicalNoteIcon,
    element: <SunoStudioPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/funnel-blueprint",
    label: "Funnel Blueprint",
    icon: MapIcon,
    element: <FunnelBlueprintPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/web-scraper",
    label: "Web Scraper",
    icon: GlobeAltIcon,
    element: <WebScraperPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/morph-me",
    label: "Morph Me",
    icon: FaceSmileIcon,
    element: <MorphMePage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/newsletter-generator",
    label: "Newsletter Generator",
    icon: NewspaperIcon,
    element: <NewsletterGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/avatar-video",
    label: "Avatar Video",
    icon: FilmIcon,
    element: <AvatarVideoPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/news-jacking-youtube",
    label: "News-Jacking YouTube",
    icon: VideoCameraIcon,
    element: <NewsJackingYouTubePage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/vsl-generator",
    label: "VSL Generator",
    icon: PlayCircleIcon,
    element: <VSLGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/email-generator",
    label: "Email Generator",
    icon: EnvelopeIcon,
    element: <EmailGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/persona-generator",
    label: "Persona Generator",
    icon: IdentificationIcon,
    element: <PersonaGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/perfect-hire",
    label: "Perfect Hire",
    icon: UsersIcon,
    element: <PerfectHirePage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/perfect-hire/saved",
    label: "Saved Hire Packages",
    icon: BookmarkIcon,
    element: <PerfectHireSavedPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/perfect-hire/results/:id",
    label: "Perfect Hire",
    icon: UsersIcon,
    element: <PerfectHirePage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/competitor-intelligence",
    label: "Competitor Intelligence",
    icon: ChartBarIcon,
    element: <CompetitorIntelligencePage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/competitor-intelligence/competitors",
    label: "Competitors",
    icon: ChartBarIcon,
    element: <CompetitorsListPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/competitor-intelligence/competitors/:id",
    label: "Competitor Profile",
    icon: ChartBarIcon,
    element: <CompetitorProfilePage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/competitor-intelligence/emails/:id",
    label: "Competitor Email",
    icon: ChartBarIcon,
    element: <CompetitorEmailDetailPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/competitor-intelligence/my-emails",
    label: "My Emails",
    icon: ChartBarIcon,
    element: <MyEmailsPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/competitor-intelligence/my-emails/setup",
    label: "My Emails Setup",
    icon: ChartBarIcon,
    element: <MyEmailsSetupPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/brand-kit",
    label: "Brand Kit",
    icon: ArchiveBoxIcon,
    element: <BrandKitPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/transcription",
    label: "Transcription",
    icon: MicrophoneIcon,
    element: <TranscriptionPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/ebook-generator",
    label: "Ebook Generator",
    icon: BookOpenIcon,
    element: <EbookGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/ebook-generator/:id",
    label: "Ebook Generator",
    icon: BookOpenIcon,
    element: <EbookGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/landing-page-studio",
    label: "Landing Page Studio",
    icon: RocketLaunchIcon,
    element: <LandingPageStudioPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/content-calendar",
    label: "Content Calendar",
    icon: CalendarDaysIcon,
    element: <ContentCalendarPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/book-cover-generator",
    label: "Book Cover Generator",
    icon: BookOpenIcon,
    element: <BookCoverGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/coloring-book-generator",
    label: "Coloring Book Generator",
    icon: PaintBrushIcon,
    element: <ColoringBookGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/lead-magnet-generator",
    label: "Lead Magnet Generator",
    icon: DocumentArrowDownIcon,
    element: <LeadMagnetGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools/lead-magnet-generator/:id",
    label: "Lead Magnet Generator",
    icon: DocumentArrowDownIcon,
    element: <LeadMagnetGeneratorPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
  {
    path: "tools-guide",
    label: "Tools Guide",
    icon: QuestionMarkCircleIcon,
    element: <PlaceholderPage title="Tools Guide" v1Path="/tools-helper" />,
    requiresAuth: true,
  },
  {
    path: "library",
    label: "Library",
    icon: HeartIcon,
    element: <PlaceholderPage title="Library" v1Path="/library" />,
    requiresAuth: true,
  },
  {
    path: "community",
    label: "Revven Community",
    icon: UserGroupIcon,
    element: <PlaceholderPage title="Revven Community" v1Path="/community-hub" />,
    requiresAuth: true,
  },
  {
    path: "top-up",
    label: "Top up",
    icon: BanknotesIcon,
    element: <TopUpPage />,
    requiresAuth: true,
  },
  {
    path: "settings",
    label: "Settings",
    icon: Cog6ToothIcon,
    element: <SettingsPage />,
    requiresAuth: true,
    hideFromNav: true,
  },
];

/**
 * Re-exported from the base-path leaf (`@/v2/api/basePath`) so `@/v2/routes`
 * stays the public home for route helpers. {@link V2_BASE} is the single
 * mount-point constant — flip it to `/v2` at cutover, in ONE place.
 */
export { V2_BASE };

/** Builds the absolute app URL for a static v2 route path (for <Link to>). */
export function v2Path(path: V2Route["path"]): string {
  return path === "" ? V2_BASE : `${V2_BASE}/${path}`;
}
