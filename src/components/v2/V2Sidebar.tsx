import {
  Home,
  Wand2,
  MessageSquare,
  Clapperboard,
  Wrench,
  Users,
  Trophy,
  Star,
  Flame,
  Library,
  Medal,
  Zap,
  Calendar,
  Bot,
  Sparkles,
  Wallet,
  PanelLeftClose,
} from "lucide-react";
import logoUrl from "@/assets/revven-v2-logo.svg";
import { cn } from "@/lib/utils";
import {
  useCommunityStats,
  getXPForNextLevel,
} from "@/hooks/useCommunityStats";
import { StreakCounter } from "@/components/community/StreakCounter";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useSubscriptionsEnabled } from "@/hooks/useSubscriptionsEnabled";
import { useIsMobile } from "@/hooks/use-mobile";
import { DEFAULT_EVENT_LINK } from "@/config/navigation";
import { Progress } from "@/components/ui/progress";
import { Link, useLocation } from "react-router";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

interface SidebarItem {
  title: string;
  icon: typeof Home;
  url: string;
  tooltip?: string;
  // When set, the item is active if the pathname starts with ANY of these.
  activePaths?: string[];
  // A way to buy something; hidden while subscriptions are paused.
  purchase?: boolean;
  // Kept in the catalogue / routes, but omitted from the sidebar.
  hidden?: boolean;
}

interface SidebarSection {
  label: string;
  items: SidebarItem[];
}

const sections: SidebarSection[] = [
  {
    label: "Create",
    items: [
      { title: "Home", icon: Home, url: "/v2/home" },
      {
        title: "Revven Agent",
        icon: Bot,
        url: "/v2/revs",
        tooltip: "Revven Agent",
      },
      {
        title: "Prompter",
        icon: Wand2,
        url: "/v2/prompter",
        tooltip: "Guided prompt builder",
      },
      {
        title: "AI Chat",
        icon: MessageSquare,
        url: "/v2/chat",
        tooltip: "General AI assistant",
      },
      {
        title: "Prometheus",
        icon: Sparkles,
        url: "/v2/prometheus",
        tooltip: "Marketing strategist chat",
      },
      { title: "Creator", icon: Clapperboard, url: "/v2/creator" },
      { title: "Tools", icon: Wrench, url: "/v2/tools" },
    ],
  },
  {
    label: "Library",
    items: [
      {
        title: "Library",
        icon: Library,
        url: "/v2/my-prompts",
        activePaths: ["/v2/my-prompts", "/v2/my-library", "/v2/library"],
      },
    ],
  },
  {
    label: "Community",
    items: [
      {
        title: "Community",
        icon: Users,
        url: "/v2/community-hub",
        activePaths: [
          "/v2/community-hub",
          "/v2/feed",
          "/v2/showcase",
          "/v2/forums",
        ],
        hidden: true,
      },
      { title: "Messages", icon: MessageSquare, url: "/v2/messages", hidden: true },
    ],
  },
  {
    label: "Progress",
    items: [
      { title: "My Progress", icon: Flame, url: "/v2/my-progress", hidden: true },
      { title: "Badges", icon: Star, url: "/v2/badges", hidden: true },
      { title: "Challenges", icon: Trophy, url: "/v2/challenges", hidden: true },
      { title: "Leaderboard", icon: Medal, url: "/v2/leaderboard", hidden: true },
    ],
  },
  {
    label: "Account",
    items: [{ title: "Top up", icon: Wallet, url: "/v2/top-up", purchase: true, hidden: true }],
  },
];

interface V2SidebarProps {
  isDark: boolean;
  scale?: number;
}

function QuickLinks() {
  const { data: profile } = useUserProfile();
  const eventLink = profile?.referrer_affiliate_link || DEFAULT_EVENT_LINK;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        tooltip="Free AI Event"
        className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
      >
        <a href={eventLink} target="_blank" rel="noopener noreferrer">
          <Calendar />
          <span>Free AI Event</span>
        </a>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function GamificationPanel() {
  const { data: stats } = useCommunityStats();

  if (!stats) {
    return (
      <div className="mx-2 mb-2 h-20 animate-pulse rounded-md bg-sidebar-accent/50 group-data-[collapsible=icon]:hidden" />
    );
  }

  const progress = getXPForNextLevel(stats.total_xp, stats.level);

  return (
    <div className="mx-2 mb-2 rounded-md border border-sidebar-border bg-sidebar-accent/40 p-3 group-data-[collapsible=icon]:hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-sidebar-foreground">
          <Zap className="h-4 w-4 text-primary" />
          Level {stats.level}
        </div>
        <StreakCounter size="sm" />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{stats.rank_name}</p>
      <Progress value={progress.percentage} className="mt-2 h-2" />
      <p className="mt-1 text-[11px] text-muted-foreground">
        {progress.current.toLocaleString()} / {progress.required.toLocaleString()} XP to Level{" "}
        {Math.min(stats.level + 1, 10)}
      </p>
    </div>
  );
}

export default function V2Sidebar({ isDark, scale = 1 }: V2SidebarProps) {
  const isMobile = useIsMobile();
  const { setOpenMobile } = useSidebar();
  const location = useLocation();
  const { enabled: subscriptionsEnabled } = useSubscriptionsEnabled();
  const visibleSections = sections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !item.hidden && (subscriptionsEnabled || !item.purchase),
      ),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <Sidebar
      collapsible="icon"
      className={cn("v2-theme", isDark && "dark")}
      style={
        isMobile
          ? { zoom: scale, height: `calc(100svh / ${scale})` }
          : { height: `calc(100svh / ${scale})` }
      }
    >
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <img
            src={logoUrl}
            alt="Revven"
            className="h-8 w-8 shrink-0 rounded-md"
          />
          <span className="truncate text-base font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
            Revven
          </span>
          {isMobile && (
            <button
              type="button"
              aria-label="Hide sidebar"
              onClick={() => setOpenMobile(false)}
              className="ml-auto flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <PanelLeftClose className="h-5 w-5" />
            </button>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        {visibleSections.map((section, index) => (
          <SidebarGroup key={section.label ?? index}>
            {section.label && (
              <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  const { url } = item;
                  const isActive =
                    url === "/v2/home"
                      ? location.pathname === "/v2/home"
                      : item.activePaths
                        ? item.activePaths.some((p) =>
                            location.pathname.startsWith(p),
                          )
                        : location.pathname.startsWith(url);
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        tooltip={item.tooltip ?? item.title}
                        isActive={isActive}
                        asChild
                        className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
                      >
                        <Link
                          to={url}
                          onClick={() => isMobile && setOpenMobile(false)}
                        >
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        <SidebarGroup>
          <SidebarGroupLabel>Quick Links</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <QuickLinks />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {/* GamificationPanel hidden with Community / Progress nav items */}
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}
