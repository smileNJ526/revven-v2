import { useState, type ReactNode } from "react";
import "../_theme.css";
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
  Sparkles,
  Wallet,
  PanelLeftClose,
  Search,
  Bell,
  Sun,
  Moon,
  User,
  Settings,
  CreditCard,
  BookOpen,
  Gift,
  MessageSquarePlus,
  ShieldCheck,
  LogOut,
  Image as ImageIcon,
  AArrowUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const logoUrl = "/__mockup/revven-v2-logo.svg";

const DEFAULT_EVENT_LINK = "https://revven.ai";

// ── Stubbed data (no supabase / auth / router in the sandbox) ──────────
const profile = {
  display_name: "Joel Rowland",
  email: "joel.t.rowland@gmail.com",
  avatar_url: null as string | null,
  is_admin: true,
  is_elite: true,
  referrer_affiliate_link: null as string | null,
};

const stats = {
  level: 7,
  total_xp: 4820,
  rank_name: "Operator",
};

// Equivalent of getXPForNextLevel from useCommunityStats: level 7 sits between
// the 3000-XP and 5000-XP thresholds, so 1820 / 2000 XP → a 91% partial fill.
const progress = { current: 1820, required: 2000, percentage: 91 };

// getTier(profile) for an elite admin.
const tier = "elite" as const;

interface SidebarItem {
  title: string;
  icon: typeof Home;
  url: string;
  tooltip?: string;
  // When set, the item is active if the pathname starts with ANY of these.
  activePaths?: string[];
}

interface SidebarSection {
  label: string;
  items: SidebarItem[];
}

const sections: SidebarSection[] = [
  {
    label: "Create",
    items: [
      { title: "Home", icon: Home, url: "/v2/app" },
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
      },
      { title: "Messages", icon: MessageSquare, url: "/v2/messages" },
    ],
  },
  {
    label: "Progress",
    items: [
      { title: "My Progress", icon: Flame, url: "/v2/my-progress" },
      { title: "Badges", icon: Star, url: "/v2/badges" },
      { title: "Challenges", icon: Trophy, url: "/v2/challenges" },
      { title: "Leaderboard", icon: Medal, url: "/v2/leaderboard" },
    ],
  },
  {
    label: "Account",
    items: [{ title: "Top up", icon: Wallet, url: "/v2/top-up" }],
  },
];

// Tiny StreakCounter equivalent (flame icon + a number) using the same
// classNames StreakCounter renders with (size="sm").
function StreakCounter({ size = "sm" }: { size?: "sm" | "md" | "lg" }) {
  const currentStreak = 12;
  const flameSize = size === "sm" ? 14 : size === "md" ? 18 : 22;
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition-all",
        "bg-gradient-to-r from-orange-500/20 to-red-500/20 text-orange-500",
        {
          "text-xs": size === "sm",
          "text-sm": size === "md",
          "text-base": size === "lg",
        },
      )}
    >
      <Flame
        size={flameSize}
        className={cn(
          "transition-all",
          "animate-pulse",
          currentStreak >= 7 && "text-orange-400",
        )}
        style={{
          filter: `drop-shadow(0 0 ${Math.min(currentStreak, 10)}px rgba(249, 115, 22, 0.5))`,
        }}
      />
      <span>{currentStreak}</span>
    </div>
  );
}

function QuickLinks() {
  const eventLink = profile.referrer_affiliate_link || DEFAULT_EVENT_LINK;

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

function V2Sidebar({ pathname }: { pathname: string }) {
  const isMobile = false;
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar
      collapsible="icon"
      className={cn("v2-theme", "dark")}
      style={{ height: `calc(100svh / 1)` }}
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
        {sections.map((section, index) => (
          <SidebarGroup key={section.label ?? index}>
            {section.label && (
              <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => {
                  const { url } = item;
                  const isActive =
                    url === "/v2/app"
                      ? pathname === "/v2/app"
                      : item.activePaths
                        ? item.activePaths.some((p) =>
                            pathname.startsWith(p),
                          )
                        : pathname.startsWith(url);
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        tooltip={item.tooltip ?? item.title}
                        isActive={isActive}
                        asChild
                        className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
                      >
                        <a
                          href={url}
                          onClick={() => isMobile && setOpenMobile(false)}
                        >
                          <item.icon />
                          <span>{item.title}</span>
                        </a>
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
        <div className="mt-auto pb-2">
          <GamificationPanel />
        </div>
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}

const notifications = [
  {
    icon: Sparkles,
    title: "Your VSL script is ready",
    time: "2 min ago",
    unread: true,
  },
  {
    icon: ImageIcon,
    title: "4 images finished generating",
    time: "1 hr ago",
    unread: true,
  },
  {
    icon: Zap,
    title: "You unlocked the 7-day streak badge",
    time: "Yesterday",
    unread: false,
  },
];

function V2MenuLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <DropdownMenuItem asChild>
      <a href={to}>{children}</a>
    </DropdownMenuItem>
  );
}

function V2TierBadge({ tier, className }: { tier: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-primary",
        className,
      )}
    >
      {tier}
    </span>
  );
}

function V2Header({
  isDark,
  onToggleTheme,
  scale,
  onCycleScale,
  userName = "User",
  userEmail = "",
  avatarUrl,
  tier = "basic",
}: {
  isDark: boolean;
  onToggleTheme: () => void;
  scale: number;
  onCycleScale: () => void;
  userName?: string;
  userEmail?: string;
  avatarUrl?: string | null;
  tier?: string;
}) {
  const [unreadCount, setUnreadCount] = useState(
    notifications.filter((n) => n.unread).length,
  );
  const initial = userName.slice(0, 1).toUpperCase();

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-md">
      <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <SidebarTrigger className="-ml-1 h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground sm:-ml-3" />

        {/* Search — always visible, always in the header */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search tools, prompts, library…"
            className="h-9 w-full pl-9 pr-4 text-sm"
          />
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-1.5">
          {/* Desktop-only: text size */}
          <Button
            variant="ghost"
            className="hidden h-9 gap-1.5 px-2.5 text-muted-foreground hover:text-accent-foreground sm:inline-flex"
            onClick={onCycleScale}
            aria-label="Increase text size"
            title="Text size"
          >
            <AArrowUp className="h-4.5 w-4.5" />
            <span className="text-xs font-medium tabular-nums">
              {Math.round(scale * 100)}%
            </span>
          </Button>

          {/* Desktop-only: theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="hidden h-9 w-9 text-muted-foreground hover:text-foreground sm:inline-flex"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
          </Button>

          {/* Desktop-only: notifications */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-9 w-9 text-muted-foreground hover:text-foreground"
                aria-label="Notifications"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-destructive" />
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              style={{ zoom: scale }}
              className={cn("v2-theme w-80 p-0", isDark && "dark")}
            >
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-sm font-semibold">Notifications</span>
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-auto p-0 text-xs text-primary hover:bg-transparent"
                    onClick={() => setUnreadCount(0)}
                  >
                    Mark all as read
                  </Button>
                )}
              </div>
              <Separator />
              <div className="max-h-80 overflow-y-auto">
                {notifications.map((n, i) => (
                  <button
                    key={i}
                    className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <n.icon className="h-4 w-4" />
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm leading-snug">{n.title}</span>
                      <span className="block text-xs text-muted-foreground">{n.time}</span>
                    </span>
                    {n.unread && unreadCount > 0 && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-destructive" />
                    )}
                  </button>
                ))}
              </div>
              <Separator />
              <button className="w-full cursor-pointer px-4 py-2.5 text-center text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground">
                View all notifications
              </button>
            </DropdownMenuContent>
          </DropdownMenu>

          <Separator orientation="vertical" className="mx-1 hidden h-5 sm:block" />

          {/* Profile — on mobile it also holds theme, text size & notifications */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-9 w-9">
                <Avatar className="h-7 w-7">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt={userName} />}
                  <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                    {initial}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              style={{ zoom: scale }}
              className={cn("v2-theme w-64", isDark && "dark")}
            >
              <DropdownMenuLabel className="font-normal">
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    {avatarUrl && <AvatarImage src={avatarUrl} alt={userName} />}
                    <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{userName}</p>
                    <p className="truncate text-xs text-muted-foreground">{userEmail}</p>
                  </div>
                </div>
                <V2TierBadge tier={tier} className="mt-2" />
              </DropdownMenuLabel>
              <DropdownMenuSeparator />

              {/* Mobile-only: preferences */}
              <DropdownMenuGroup className="sm:hidden">
                <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">
                  Preferences
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onSelect={(e) => {
                    e.preventDefault();
                    onToggleTheme();
                  }}
                >
                  {isDark ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
                  {isDark ? "Light mode" : "Dark mode"}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={(e) => {
                    e.preventDefault();
                    onCycleScale();
                  }}
                >
                  <AArrowUp className="mr-2 h-4 w-4" />
                  Text size
                  <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                    {Math.round(scale * 100)}%
                  </span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </DropdownMenuGroup>

              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">
                  Account
                </DropdownMenuLabel>
                <V2MenuLink to="/v2/profile">
                  <User className="mr-2 h-4 w-4" /> Profile
                </V2MenuLink>
                <V2MenuLink to="/v2/billing">
                  <CreditCard className="mr-2 h-4 w-4" /> Plan &amp; Billing
                </V2MenuLink>
                <V2MenuLink to="/v2/knowledge-bases">
                  <BookOpen className="mr-2 h-4 w-4" /> Knowledge Bases
                </V2MenuLink>
                <V2MenuLink to="/v2/invites">
                  <Gift className="mr-2 h-4 w-4" /> Invites
                </V2MenuLink>
                <V2MenuLink to="/v2/suggestions">
                  <MessageSquarePlus className="mr-2 h-4 w-4" /> Suggestion Box
                </V2MenuLink>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">
                  Workspace
                </DropdownMenuLabel>
                <V2MenuLink to="/v2/admin">
                  <ShieldCheck className="mr-2 h-4 w-4" /> Admin Panel
                </V2MenuLink>
                <V2MenuLink to="/v2/settings">
                  <Settings className="mr-2 h-4 w-4" /> Settings
                </V2MenuLink>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

export default function V2Shell({
  children,
  pathname,
}: {
  children: ReactNode;
  pathname: string;
}) {
  const [isDark, setIsDark] = useState(true);
  const [scale, setScale] = useState(1);
  const cycleScale = () => setScale((s) => (s >= 1.2 ? 0.9 : Math.round((s + 0.1) * 100) / 100));

  return (
    <div className="v2-theme dark min-h-screen bg-background text-foreground">
      <SidebarProvider>
        <V2Sidebar pathname={pathname} />
        <SidebarInset>
          <V2Header
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            scale={scale}
            onCycleScale={cycleScale}
            userName={profile.display_name?.trim() || profile.email?.split("@")[0] || "User"}
            userEmail={profile.email || ""}
            avatarUrl={profile.avatar_url}
            tier={tier}
          />
          {children}
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
