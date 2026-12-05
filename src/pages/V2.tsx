import { Link } from "react-router";
import {
  Wand2,
  MessageSquare,
  Clapperboard,
  Wrench,
  FolderHeart,
  Users,
  Share2,
  Newspaper,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import V2Layout from "@/components/v2/V2Layout";
import { useUserProfile } from "@/hooks/useUserProfile";

/**
 * v2 home ("/v2/app") — welcome header plus quick-access cards to the main v2
 * surfaces and a secondary row for community. All targets are verified /v2
 * routes in src/App.tsx. No new data fetching: the greeting reuses the shared
 * useUserProfile hook already used across v2 siblings.
 */

const primarySurfaces = [
  {
    title: "Prompter",
    description: "Transform rough ideas into polished, high-performing prompts.",
    icon: Wand2,
    url: "/v2/prompter",
  },
  {
    title: "AI Chat",
    description: "Chat with AI models and keep every conversation in one place.",
    icon: MessageSquare,
    url: "/v2/chat",
  },
  {
    title: "Creator",
    description: "Generate images, video, avatars, and more from a single studio.",
    icon: Clapperboard,
    url: "/v2/creator",
  },
  {
    title: "Tools",
    description: "A growing catalog of AI-powered tools to speed up your workflow.",
    icon: Wrench,
    url: "/v2/tools",
  },
  {
    title: "My Library",
    description: "Everything you've created and saved, organized in one library.",
    icon: FolderHeart,
    url: "/v2/my-library",
  },
];

const communitySurfaces = [
  {
    title: "Community Hub",
    description: "Connect with members, discover activity, and stay in the loop.",
    icon: Users,
    url: "/v2/community-hub",
  },
  {
    title: "Showcase",
    description: "Browse standout work shared by the community.",
    icon: Share2,
    url: "/v2/showcase",
  },
  {
    title: "Feed",
    description: "The latest posts and updates from across the community.",
    icon: Newspaper,
    url: "/v2/feed",
  },
];

function SurfaceCard({
  title,
  description,
  icon: Icon,
  url,
  className,
}: {
  title: string;
  description: string;
  icon: typeof Wand2;
  url: string;
  className?: string;
}) {
  return (
    <Link
      to={url}
      className="group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card
        className={cn(
          "h-full transition-all group-hover:-translate-y-0.5 group-hover:border-primary/50 group-hover:shadow-md",
          className,
        )}
      >
        <CardContent className="flex h-full flex-col gap-3 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
            <Icon className="h-5 w-5 text-primary" aria-hidden />
          </div>
          <div className="space-y-1">
            <h3 className="flex items-center gap-1.5 text-base font-semibold leading-tight">
              {title}
              <ArrowRight
                className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden
              />
            </h3>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export default function V2() {
  const { data: profile } = useUserProfile();
  const name = profile?.display_name?.trim();

  return (
    <V2Layout>
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <header>
          {/* Display heading — Playfair Display 400, 44px, name accented in
              italic gold. Weight/family come from the .v2-theme h1 rule. */}
          <h1 className="text-3xl leading-tight break-words sm:text-4xl md:text-[44px]">
            {name ? (
              <>
                Welcome back, <span className="italic text-primary">{name}.</span>
              </>
            ) : (
              <>
                Welcome to <span className="italic text-primary">Revven.</span>
              </>
            )}
          </h1>
          <p className="mt-4 text-[15px] leading-[1.6] text-muted-foreground">
            Jump back into your workspace or explore what the community is up to.
          </p>
        </header>

        <section className="mt-8" aria-labelledby="v2-home-workspace">
          <h2
            id="v2-home-workspace"
            className="text-sm font-semibold text-muted-foreground"
          >
            Your workspace
          </h2>
          <div className="mt-3 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {primarySurfaces.map((surface) => (
              <SurfaceCard key={surface.url} {...surface} />
            ))}
          </div>
        </section>

        <section className="mt-10" aria-labelledby="v2-home-community">
          <h2
            id="v2-home-community"
            className="text-sm font-semibold text-muted-foreground"
          >
            Community
          </h2>
          <div className="mt-3 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {communitySurfaces.map((surface) => (
              <SurfaceCard key={surface.url} {...surface} />
            ))}
          </div>
        </section>
      </main>
    </V2Layout>
  );
}
