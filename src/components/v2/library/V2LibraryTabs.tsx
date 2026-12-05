import { Link, useLocation } from "react-router";
import { FileText, FolderHeart, Library } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * Shared sub-navigation for the consolidated v2 Library experience.
 *
 * The sidebar exposes a single "Library" entry; these pill tabs give the
 * three underlying pages (My Prompts, My Library, Community Library) a
 * consistent single-entry, tabbed UX. Routing and data are unchanged - each
 * item links to its existing v2 route and the active one is highlighted via
 * useLocation.
 */

const LIBRARY_TABS = [
  { title: "My Prompts", icon: FileText, url: "/v2/my-prompts" },
  { title: "My Library", icon: FolderHeart, url: "/v2/my-library" },
  { title: "Community Library", icon: Library, url: "/v2/library" },
] as const;

export function V2LibraryTabs() {
  const location = useLocation();

  return (
    <nav
      aria-label="Library sections"
      className="mb-6 flex flex-wrap gap-2 border-b border-border pb-4"
    >
      {LIBRARY_TABS.map((tab) => {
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
