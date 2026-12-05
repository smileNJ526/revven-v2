import { Link, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { supabase } from "@/integrations/supabase/client";
import {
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
  AArrowUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import V2HeaderSearch from "@/components/v2/V2HeaderSearch";
import { V2TierBadge, type V2Tier } from "@/components/v2/tier-lock/V2TierLock";
import { useSubscriptionsEnabled } from "@/hooks/useSubscriptionsEnabled";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface V2HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  scale: number;
  onCycleScale: () => void;
  userName?: string;
  userEmail?: string;
  avatarUrl?: string | null;
  tier?: V2Tier;
}

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

/**
 * A navigating row in the profile dropdown.
 *
 * These rows used to be a bare `<DropdownMenuItem asChild>` wrapping a
 * `<Link>`, and the plain left-click silently did nothing: Radix closes the
 * menu on selection, which unmounts the anchor before the browser finishes
 * dispatching the click, so the anchor's own navigation never runs. The menu
 * shutting with the page unchanged was the whole symptom.
 *
 * `onSelect` fires while the item is still mounted, so navigation is driven
 * from there. The `<Link>` is kept (rather than swapping in a plain div) so
 * the row still renders a real href — middle-click, cmd/ctrl-click and
 * "open in new tab" keep working, and those paths bypass `onSelect` entirely.
 */
function V2MenuLink({ to, children }: { to: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <DropdownMenuItem asChild onSelect={() => navigate(to)}>
      <Link to={to}>{children}</Link>
    </DropdownMenuItem>
  );
}

export default function V2Header({
  isDark,
  onToggleTheme,
  scale,
  onCycleScale,
  userName = "User",
  userEmail = "",
  avatarUrl,
  tier = "basic",
}: V2HeaderProps) {
  const { user, signOut } = useAuth();
  const { data: profile } = useUserProfile();
  const { enabled: subscriptionsEnabled } = useSubscriptionsEnabled();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const initial = userName.slice(0, 1).toUpperCase();

  // Same data as the 1.0 bell: the member's 10 most recent notifications.
  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, type, title, message, is_read, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data as Notification[];
    },
    enabled: !!user,
  });
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markRead = useMutation({
    mutationFn: async (id?: string) => {
      let query = supabase.from("notifications").update({ is_read: true }).eq("user_id", user!.id);
      query = id ? query.eq("id", id) : query.eq("is_read", false);
      const { error } = await query;
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const openNotification = (n: Notification) => {
    if (!n.is_read) markRead.mutate(n.id);
    if (n.type.includes("suggestion")) navigate("/v2/suggestions");
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur-md">
      <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <SidebarTrigger className="-ml-1 h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground sm:-ml-3" />

        {/* Search — always visible, always in the header (wired to the tools
            catalog via toolRoute; see V2HeaderSearch) */}
        <V2HeaderSearch />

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
                    onClick={() => markRead.mutate(undefined)}
                  >
                    Mark all as read
                  </Button>
                )}
              </div>
              <Separator />
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 && (
                  <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                    No notifications yet
                  </p>
                )}
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => openNotification(n)}
                    className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Bell className="h-4 w-4" />
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm leading-snug">{n.title}</span>
                      <span className="block text-xs text-muted-foreground">{n.message}</span>
                      <span className="block text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                      </span>
                    </span>
                    {!n.is_read && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-destructive" />
                    )}
                  </button>
                ))}
              </div>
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
                {subscriptionsEnabled && (
                  <V2MenuLink to="/v2/billing">
                    <CreditCard className="mr-2 h-4 w-4" /> Plan &amp; Billing
                  </V2MenuLink>
                )}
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
                {profile?.is_admin && (
                  <V2MenuLink to="/v2/admin">
                    <ShieldCheck className="mr-2 h-4 w-4" /> Admin Panel
                  </V2MenuLink>
                )}
                <V2MenuLink to="/v2/settings">
                  <Settings className="mr-2 h-4 w-4" /> Settings
                </V2MenuLink>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => void signOut()}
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
