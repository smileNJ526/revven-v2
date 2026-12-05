import "./_theme.css";
import { Users, Mail, Newspaper, Video, Mic, Globe, Radar, Waypoints, Youtube, Magnet, Target, Palette, PenTool, Package, Presentation, Image as ImageIcon, Wand2, Clapperboard, Music, Rocket, BookOpen, Gift, Paintbrush, BookImage, CalendarDays, AppWindow, ArrowRight, Sparkles, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import V2Shell from "./_shared/V2Shell";

export interface V2Tool {
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
}

// Single source of truth for the v2 tools. Add a new tool (e.g. VSL) here and
// wire its route in App.tsx to have it appear everywhere the grid is used.
export const v2Tools: V2Tool[] = [
  {
    title: "Persona Generator",
    description:
      "Create detailed customer personas to guide your messaging and campaigns.",
    icon: Users,
    href: "/v2/tools/persona-generator",
  },
  {
    title: "Email Generator",
    description:
      "Generate high-converting marketing emails tailored to your audience.",
    icon: Mail,
    href: "/v2/tools/email-generator",
  },
  {
    title: "Newsletter Generator",
    description:
      "Turn the latest articles into a polished, ready-to-send newsletter.",
    icon: Newspaper,
    href: "/v2/tools/newsletter-generator",
  },
  {
    title: "VSL Generator",
    description:
      "Turn your offer into a high-converting video sales letter script.",
    icon: Video,
    href: "/v2/tools/vsl-generator",
  },
  {
    title: "Transcription",
    description:
      "Transcribe audio and video into clean text, then translate it into 12 languages.",
    icon: Mic,
    href: "/v2/tools/transcription",
  },
  {
    title: "Web Scraper",
    description:
      "Extract clean markdown, HTML, and screenshots from any page, with optional AI analysis.",
    icon: Globe,
    href: "/v2/tools/web-scraper",
  },
  {
    title: "Competitor Intelligence",
    description:
      "Track competitors' emails and funnels, and benchmark your own emails against them.",
    icon: Radar,
    // Opens Competitor Intelligence in the current /v2 UI at its /v2/tools home
    // (moved off the legacy /competitor-intelligence path so it sits alongside
    // the other tools). At the /v2 cutover this tool gets rebuilt on the
    // foundation — repoint to the foundation route then.
    href: "/v2/tools/competitor-intelligence",
  },
  {
    title: "Funnel Blueprint",
    description:
      "Analyze competitor funnels to generate a data-driven, high-converting funnel strategy.",
    icon: Waypoints,
    href: "/v2/tools/funnel-blueprint",
  },
  {
    title: "News-Jacking YouTube",
    description:
      "Turn trending news into viral YouTube scripts, hooks, and thumbnails in your brand voice.",
    icon: Youtube,
    href: "/v2/tools/news-jacking-youtube",
  },
  {
    title: "Hooks On Tap",
    description:
      "Generate 10 high-converting marketing hooks that drive clicks and conversions.",
    icon: Magnet,
    href: "/v2/tools/hooks-on-tap",
  },
  {
    title: "Perfect Hire",
    description:
      "Answer a few questions to generate a complete hiring package, from job posting to onboarding.",
    icon: Target,
    href: "/v2/tools/perfect-hire",
  },
  {
    title: "Logo Generator",
    description:
      "Create professional, on-brand logos with AI, ready to download as PNG or SVG.",
    icon: Palette,
    href: "/v2/tools/logo-generator",
  },
  {
    title: "Vector Generator",
    description:
      "Generate scalable SVG vector graphics from a text prompt, in your chosen palette.",
    icon: PenTool,
    href: "/v2/tools/vector-generator",
  },
  {
    title: "Brand Kit",
    description:
      "Turn your logo into ready-to-use business cards, letterhead, and social media assets.",
    icon: Package,
    href: "/v2/tools/brand-kit",
  },
  {
    title: "Gamma",
    description:
      "Turn your content into a downloadable PowerPoint presentation with AI.",
    icon: Presentation,
    href: "/v2/gamma",
  },
  {
    title: "Infographic Generator",
    description:
      "Turn your content into a shareable infographic in your chosen visual style.",
    icon: ImageIcon,
    href: "/v2/infographic-generator",
  },
  {
    title: "Morph Me",
    description:
      "Upload a selfie and transform it into striking AI art styles, ready to download.",
    icon: Wand2,
    href: "/v2/morph-me",
  },
  {
    title: "AI Avatar Video",
    description:
      "Turn a portrait photo into a talking avatar video from a script or your own audio.",
    icon: Clapperboard,
    href: "/v2/avatar-video",
  },
  {
    title: "Revven Music Studio",
    description:
      "Generate original AI music and lyrics, then play, download, and manage your tracks.",
    icon: Music,
    href: "/v2/suno-studio",
  },
  {
    title: "Landing Page Studio",
    description:
      "Design, generate, and publish high-converting landing pages with AI.",
    icon: Rocket,
    href: "/v2/landing-page-studio",
  },
  {
    title: "Ebook Generator",
    description:
      "Write a complete, on-brand ebook — cover to chapters — and publish it.",
    icon: BookOpen,
    href: "/v2/ebook-generator",
  },
  {
    title: "Lead Magnet Generator",
    description:
      "Create a downloadable lead magnet that grows your email list.",
    icon: Gift,
    href: "/v2/lead",
  },
  {
    title: "Coloring Book Generator",
    description:
      "Generate printable coloring book pages and covers from any theme.",
    icon: Paintbrush,
    href: "/v2/coloring-book-generator",
  },
  {
    title: "Book Cover Generator",
    description:
      "Design eye-catching, professional book covers with AI in minutes.",
    icon: BookImage,
    href: "/v2/book-cover-generator",
  },
  {
    title: "Content Calendar",
    description:
      "Plan a full week of on-brand social posts, then schedule them in a click.",
    icon: CalendarDays,
    href: "/v2/content-calendar",
  },
  {
    title: "App Designer",
    description:
      "Turn reference designs you love into a hero section and a Lovable-ready build prompt.",
    icon: AppWindow,
    href: "/v2/app-designer",
  },
];

function ToolsGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {v2Tools.map((tool) => (
        <a
          key={tool.href}
          href={tool.href}
          className="group relative flex flex-col rounded-2xl border border-border/60 bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <tool.icon className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold tracking-tight">
            {tool.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {tool.description}
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
            Open
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </a>
      ))}
    </div>
  );
}

/**
 * v2 Tools catalog — the icon-tile grid (see ToolsGrid).
 */
export default function CurrentTools() {
  return (
    <V2Shell pathname="/v2/tools">
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">AI Tools</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Powerful AI-powered tools to enhance your workflow.
            </p>
          </div>
          <Button asChild variant="outline" className="gap-2">
            <a href="/v2/tools-helper">
              <Sparkles className="h-4 w-4" aria-hidden />
              Tools Guide
            </a>
          </Button>
        </div>
        <ToolsGrid />
      </main>
    </V2Shell>
  );
}
