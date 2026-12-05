import { ReactNode, useState } from "react";
import { Link } from "react-router";
import {
  Bars3Icon,
  MagnifyingGlassIcon,
  ChevronDownIcon,
  ArrowRightStartOnRectangleIcon,
} from "@heroicons/react/24/outline";
import NotificationBell from "@/components/NotificationBell";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { AppSidebar } from "./AppSidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { getProfileMenuItems } from "@/config/profileMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useStreakTracker } from "@/hooks/useStreakTracker";

interface ApplicationLayoutProps {
  children: ReactNode;
  /** Hide the top header bar */
  hideHeader?: boolean;
  /** Hide search in header */
  hideSearch?: boolean;
  /** Hide notifications in header */
  hideNotifications?: boolean;
  /** Render children without padding wrapper (for fullscreen layouts like chat) */
  fullscreen?: boolean;
}

export function ApplicationLayout({
  children,
  hideHeader = false,
  hideSearch = false,
  hideNotifications = false,
  fullscreen = false,
}: ApplicationLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { data: profile } = useUserProfile();

  // Track user streak on app load
  useStreakTracker();

  // Get profile menu items based on permissions
  const profileMenuItems = getProfileMenuItems(
    profile?.is_beast || false,
    profile?.is_elite || false,
    profile?.is_admin || false,
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar with mobile dialog and desktop fixed sidebar - hide user profile */}
      <AppSidebar
        sidebarOpen={sidebarOpen}
        onSidebarChange={setSidebarOpen}
        hideUserProfile={true}
      />

      {/* Main content area */}
      <div className="lg:pl-72">
        {/* Top header bar (optional) */}
        {!hideHeader && (
          <div className="fixed top-0 right-0 left-0 lg:left-72 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b border-border bg-card px-4 sm:gap-x-6 sm:px-6 lg:px-8">
            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="-m-2.5 p-2.5 text-muted-foreground hover:text-foreground lg:hidden transition-colors"
            >
              <span className="sr-only">Open sidebar</span>
              <Bars3Icon aria-hidden="true" className="h-6 w-6" />
            </button>

            {/* Separator */}
            <div aria-hidden="true" className="h-6 w-px bg-border lg:hidden" />

            {/* Search and right side items */}
            <div className="flex flex-1 gap-x-4 self-stretch lg:gap-x-6">
              {/* Search */}
              {!hideSearch && (
                <form action="#" method="GET" className="relative flex flex-1">
                  <label htmlFor="search-field" className="sr-only">
                    Search
                  </label>
                  <MagnifyingGlassIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 h-full w-5 text-muted-foreground"
                  />
                  <input
                    id="search-field"
                    name="search"
                    type="search"
                    placeholder="Search"
                    className="block h-full w-full border-0 bg-transparent py-0 pl-8 pr-0 text-foreground placeholder:text-muted-foreground focus:ring-0 focus:outline-none sm:text-sm"
                  />
                </form>
              )}

              {/* Right side: Theme toggle, Notifications and Profile */}
              <div className="flex items-center gap-x-4 lg:gap-x-6">
                {/* Theme toggle */}
                <ThemeToggle />

                {/* Notifications */}
                {!hideNotifications && <NotificationBell />}

                {/* Separator */}
                <div
                  aria-hidden="true"
                  className="hidden lg:block lg:h-6 lg:w-px lg:bg-border"
                />

                {/* Profile dropdown */}
                <Menu as="div" className="relative">
                  <MenuButton className="-m-1.5 flex items-center gap-x-3 p-1.5 hover:bg-muted rounded-sm transition-colors">
                    <span className="sr-only">Open user menu</span>
                    <Avatar className="h-8 w-8 ring-2 ring-primary/20">
                      {profile?.avatar_url && (
                        <AvatarImage src={profile.avatar_url} alt="Profile" />
                      )}
                      <AvatarFallback className="bg-gradient-to-br from-primary to-secondary text-primary-foreground text-xs font-semibold">
                        {profile?.display_name?.[0]?.toUpperCase() ||
                          user?.email?.[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden lg:flex lg:items-center">
                      <span
                        aria-hidden="true"
                        className="ml-1 text-sm font-semibold text-foreground"
                      >
                        {profile?.display_name || "User"}
                      </span>
                      <ChevronDownIcon
                        aria-hidden="true"
                        className="ml-2 h-5 w-5 text-muted-foreground"
                      />
                    </span>
                  </MenuButton>
                  <MenuItems
                    transition
                    className="absolute right-0 z-10 mt-2.5 w-56 origin-top-right rounded-sm bg-popover border border-border py-2 shadow-xl ring-1 ring-black/5 transition focus:outline-hidden data-closed:scale-95 data-closed:transform data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-75 data-leave:ease-in backdrop-blur-xl"
                  >
                    {/* User info header */}
                    <div className="px-3 py-2 border-b border-border">
                      <p className="text-sm font-semibold text-foreground">
                        {profile?.display_name || "User"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {user?.email}
                      </p>
                    </div>

                    {/* Profile menu items */}
                    {profileMenuItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <MenuItem key={item.path}>
                          <Link
                            to={item.path}
                            className="flex items-center gap-x-3 px-3 py-2 text-sm text-muted-foreground hover:text-foreground data-focus:bg-muted transition-colors"
                          >
                            <Icon className="h-4 w-4" />
                            {item.label}
                          </Link>
                        </MenuItem>
                      );
                    })}

                    {/* Sign out */}
                    <MenuItem>
                      <button
                        onClick={() => void signOut()}
                        className="flex w-full items-center gap-x-3 px-3 py-2 text-sm text-destructive hover:text-destructive/80 data-focus:bg-muted transition-colors"
                      >
                        <ArrowRightStartOnRectangleIcon className="h-4 w-4" />
                        Sign Out
                      </button>
                    </MenuItem>
                  </MenuItems>
                </Menu>
              </div>
            </div>
          </div>
        )}

        {/* Page content */}
        <main
          className={`min-h-screen rounded-3xl ${!hideHeader ? "pt-16" : ""}`}
        >
          {fullscreen ? (
            children
          ) : (
            <div className="px-4 py-8 sm:px-6 lg:px-8">{children}</div>
          )}
        </main>
      </div>
    </div>
  );
}
