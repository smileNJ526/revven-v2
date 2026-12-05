/**
 * @file Static catalog of live v2 tools — the Tools index data source.
 * @layer feature:tools (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Only tools that actually exist in v2 belong here — the index must never
 * advertise a tool without a page. To add one: append an entry AND register its
 * `tools/<slug>` route in routes.tsx (the slug must match the route path).
 */
import {
  ArchiveBoxIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  DocumentArrowDownIcon,
  EnvelopeIcon,
  FaceSmileIcon,
  FilmIcon,
  GlobeAltIcon,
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
  RocketLaunchIcon,
  SwatchIcon,
  UsersIcon,
  VideoCameraIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, SVGProps } from "react";

/** A single tool listed on the /v2/tools index. */
export interface ToolCatalogEntry {
  /** URL slug under /v2/tools (must match the route in routes.tsx). */
  readonly slug: string;
  /** Display name. */
  readonly title: string;
  /** One-line description for the catalog card. */
  readonly description: string;
  /** Card icon (Heroicons 24/outline). */
  readonly icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/** Every tool with a built v2 experience, in display order. */
export const TOOL_CATALOG: readonly ToolCatalogEntry[] = [
  {
    slug: "hooks-on-tap",
    title: "Hooks On Tap",
    description:
      "Generate scroll-stopping marketing hooks tailored to your offer and audience.",
    icon: MegaphoneIcon,
  },
  {
    slug: "vector-generator",
    title: "Vector Generator",
    description: "Generate scalable SVG vectors from a text prompt.",
    icon: PencilSquareIcon,
  },
  {
    slug: "logo-generator",
    title: "Logo Generator",
    description: "Create professional, on-brand logos with AI.",
    icon: SwatchIcon,
  },
  {
    slug: "infographic-generator",
    title: "Infographic Generator",
    description: "Transform your content into visual infographics with AI.",
    icon: PhotoIcon,
  },
  {
    slug: "gamma",
    title: "Gamma",
    description: "Create PowerPoint presentations from your content with AI.",
    icon: PresentationChartBarIcon,
  },
  {
    slug: "suno-studio",
    title: "Suno Studio",
    description: "Generate original music and lyrics with AI.",
    icon: MusicalNoteIcon,
  },
  {
    slug: "funnel-blueprint",
    title: "Funnel Blueprint",
    description: "Turn competitor intel into a data-driven funnel plan.",
    icon: MapIcon,
  },
  {
    slug: "web-scraper",
    title: "Web Scraper",
    description: "Extract clean markdown, HTML, and screenshots from any page.",
    icon: GlobeAltIcon,
  },
  {
    slug: "morph-me",
    title: "Morph Me",
    description: "Transform your selfie into striking artistic styles with AI.",
    icon: FaceSmileIcon,
  },
  {
    slug: "newsletter-generator",
    title: "Newsletter Generator",
    description: "Curate news into ready-to-send newsletter drafts.",
    icon: NewspaperIcon,
  },
  {
    slug: "avatar-video",
    title: "Avatar Video",
    description: "Turn a portrait photo into a talking avatar video.",
    icon: FilmIcon,
  },
  {
    slug: "news-jacking-youtube",
    title: "News-Jacking YouTube",
    description: "Turn trending news into YouTube scripts in your brand voice.",
    icon: VideoCameraIcon,
  },
  {
    slug: "vsl-generator",
    title: "VSL Generator",
    description: "Generate high-converting video sales letter scripts.",
    icon: PlayCircleIcon,
  },
  {
    slug: "email-generator",
    title: "Email Generator",
    description: "Craft high-converting emails with proven copywriting frameworks.",
    icon: EnvelopeIcon,
  },
  {
    slug: "persona-generator",
    title: "Persona Generator",
    description: "Generate detailed buyer personas from your business details.",
    icon: IdentificationIcon,
  },
  {
    slug: "perfect-hire",
    title: "Perfect Hire",
    description: 'Go from "I need help" to a complete hiring package.',
    icon: UsersIcon,
  },
  {
    slug: "brand-kit",
    title: "Brand Kit",
    description:
      "Turn your logo into a full set of branded business cards, letterhead, and social assets.",
    icon: ArchiveBoxIcon,
  },
  {
    slug: "transcription",
    title: "Transcription",
    description: "Turn audio & video into text. Upload, paste a URL, or record live.",
    icon: MicrophoneIcon,
  },
  {
    slug: "ebook-generator",
    title: "Ebook Generator",
    description: "Write a complete, on-brand ebook — cover to chapters — and publish it.",
    icon: BookOpenIcon,
  },
  {
    slug: "landing-page-studio",
    title: "Landing Page Studio",
    description: "Design, generate, and publish high-converting landing pages with AI.",
    icon: RocketLaunchIcon,
  },
  {
    slug: "content-calendar",
    title: "Content Calendar",
    description: "Plan a week of on-brand social posts, then edit and schedule them.",
    icon: CalendarDaysIcon,
  },
  {
    slug: "book-cover-generator",
    title: "Book Cover Generator",
    description: "Design eye-catching, professional book covers with AI in minutes.",
    icon: BookOpenIcon,
  },
  {
    slug: "coloring-book-generator",
    title: "Coloring Book Generator",
    description: "Turn a theme or your own photos into a printable coloring book.",
    icon: PaintBrushIcon,
  },
  {
    slug: "lead-magnet-generator",
    title: "Lead Magnet Generator",
    description: "Create a downloadable lead magnet that grows your email list.",
    icon: DocumentArrowDownIcon,
  },
  {
    slug: "competitor-intelligence",
    title: "Competitor Intelligence",
    description:
      "Track competitors' emails, analyze their copy & funnels, and benchmark your own.",
    icon: ChartBarIcon,
  },
];
