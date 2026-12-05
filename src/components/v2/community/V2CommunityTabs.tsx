import { Link, useLocation } from "react-router";
import { Users, Newspaper, Share2, MessagesSquare } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * Shared sub-navigation for the consolidated v2 Community experience.
 *
 * The sidebar exposes a single "Community" entry; these pill tabs give the
 * community pages (Hub, Feed, Showcase, Forums) a consistent single-entry,
 * tabbed UX. Routing and data are unchanged - each item links to its existing
 * v2 route and the active one is highlighted via useLocation.
 */

const COMMUNITY_TABS = [
  { title: "Hub", icon: Users, url: "/v2/community-hub" },
  { title: "Feed", icon: Newspaper, url: "/v2/feed" },
  { title: "Showcase", icon: Share2, url: "/v2/showcase" },
  { title: "Forums", icon: MessagesSquare, url: "/v2/forums" },
] as const;

export function V2CommunityTabs() {
  const location = useLocation();

  return (
    <nav
      aria-label="Community sections"
      className="mb-6 flex flex-wrap gap-2 border-b border-border pb-4"
    >
      {COMMUNITY_TABS.map((tab) => {
        const isActive = location.pathname.startsWith(tab.url);
        return (
          <Button
            key={tab.url}
            asChild
            size="sm"
            variant={isActive ? "default" : "outline"}
            className="gap-2"
          >
            <Link to={tab.url} aria-current={isActive ? "page" : undefined}>
              <tab.icon className={cn("h-4 w-4")} aria-hidden />
              {tab.title}
            </Link>
          </Button>
        );
      })}
    </nav>
  );
}
