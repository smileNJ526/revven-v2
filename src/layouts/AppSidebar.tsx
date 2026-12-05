import { useState } from "react";
import { NavLink, Link, useLocation } from "react-router";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
  TransitionChild,
} from "@headlessui/react";
import { XMarkIcon, ChevronDownIcon, ArrowRightStartOnRectangleIcon, ArrowLeftIcon } from "@heroicons/react/24/outline";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { getNavigationLinks, getQuickLinks, COMMUNITY_NAV_LINKS, isCommunityRoute } from "@/config/navigation";
import { getProfileMenuItems } from "@/config/profileMenu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import revvenLogo from "@/assets/brand-icon.png";

export interface AppSidebarProps {
  /** Custom logo URL (optional, defaults to Revven logo) */
  logoUrl?: string;
  /** Logo alt text */
  logoAlt?: string;
  /** Home route when clicking logo (defaults to /dashboard) */
  homeRoute?: string;
  /** Custom class name for the sidebar */
  className?: string;
  /** Hide the quick links section */
  hideQuickLinks?: boolean;
  /** Hide the user profile footer */
  hideUserProfile?: boolean;
  /** Control sidebar open state (for mobile) */
  sidebarOpen?: boolean;
  /** Callback when sidebar state changes */
  onSidebarChange?: (open: boolean) => void;
}

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(" ");
}

export function AppSidebar({
  logoUrl = revvenLogo,
  logoAlt = "Revven Logo",
  homeRoute = "/dashboard",
  className,
  hideQuickLinks = false,
  hideUserProfile = false,
  sidebarOpen: controlledSidebarOpen,
  onSidebarChange,
}: AppSidebarProps = {}) {
  const [internalSidebarOpen, setInternalSidebarOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { data: profile, isLoading: profileLoading } = useUserProfile();
  const location = useLocation();

  // Check if we're on a community route
  const isOnCommunityRoute = isCommunityRoute(location.pathname);

  // Use controlled or internal state
  const sidebarOpen = controlledSidebarOpen ?? internalSidebarOpen;
  const setSidebarOpen = (open: boolean) => {
    if (onSidebarChange) {
      onSidebarChange(open);
    } else {
      setInternalSidebarOpen(open);
    }
  };

  // Get navigation links based on user tier - use cached/loaded values
  // When profile is loading, check if we have cached tier values to prevent flickering
  const isBeast = profile?.is_beast || false;
  const isElite = profile?.is_elite || false;
  const navLinks = isOnCommunityRoute ? COMMUNITY_NAV_LINKS : getNavigationLinks(isBeast, isElite);

  // Get quick links
  const quickLinks = getQuickLinks(profile?.referrer_affiliate_link || undefined);

  // Get profile menu items based on permissions
  const profileMenuItems = getProfileMenuItems(
    profile?.is_beast || false,
    profile?.is_elite || false,
    profile?.is_admin || false
  );

  const SidebarContent = () => (
    <>
      {/* Brand/Logo Section */}
      <div className="flex shrink-0 items-center justify-center px-3 py-3">
        <Link to={homeRoute} className="flex items-center justify-center relative px-3 py-2.5 transition-all duration-300 hover:scale-105 group">
          {/* Rotating neon glow that follows icon shape */}
          <img
            src={logoUrl}
            alt=""
            className="absolute h-10 w-auto object-contain opacity-0 group-hover:opacity-70 transition-opacity neon-glow-inner"
            aria-hidden="true"
          />
          <img
            src={logoUrl}
            alt=""
            className="absolute h-10 w-auto object-contain opacity-0 group-hover:opacity-50 transition-opacity neon-glow-outer"
            aria-hidden="true"
          />
          {/* Main Logo */}
          <img
            alt={logoAlt}
            src={logoUrl}
            className="h-10 w-auto object-contain relative z-10 drop-shadow-[0_0_2px_rgba(99,102,241,0.4)] group-hover:drop-shadow-[0_0_4px_rgba(99,102,241,0.6)] transition-all duration-300"
          />
        </Link>
        <style>{`
          @keyframes hue-rotate-inner {
            from {
              filter: blur(4px) brightness(1.5) saturate(2) hue-rotate(0deg);
            }
            to {
              filter: blur(4px) brightness(1.5) saturate(2) hue-rotate(-360deg);
            }
          }
          @keyframes hue-rotate-outer {
            from {
              filter: blur(8px) brightness(2) saturate(2) hue-rotate(0deg);
            }
            to {
              filter: blur(8px) brightness(2) saturate(2) hue-rotate(-360deg);
            }
          }
          .neon-glow-inner {
            animation: hue-rotate-inner 4s linear infinite reverse;
          }
          .neon-glow-outer {
            animation: hue-rotate-outer 4s linear infinite reverse;
          }
        `}</style>
      </div>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col">
        <ul role="list" className="flex flex-1 flex-col gap-y-6 px-3">
          {/* Back to Main Nav (when on community routes) */}
          {isOnCommunityRoute && (
            <li>
              <Link
                to="/dashboard"
                className="group flex items-center gap-x-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-[hsl(var(--sidebar-hover))] transition-all duration-200"
              >
                <ArrowLeftIcon className="h-5 w-5 shrink-0" />
                <span>Back to Main</span>
              </Link>
              <div className="mt-3 mb-2 px-3">
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">Community</span>
              </div>
            </li>
          )}

          {/* Main Navigation Links */}
          <li>
            <ul role="list" className="space-y-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.exact !== false}
                      style={{ pointerEvents: 'auto' }}
                      className={({ isActive }) =>
                        classNames(
                          isActive
                            ? "bg-primary text-primary-foreground shadow-[var(--glow-cyan)]"
                            : "text-muted-foreground hover:text-foreground hover:bg-[hsl(var(--sidebar-hover))]",
                          "group flex items-center gap-x-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200"
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            aria-hidden="true"
                            className={classNames(
                              isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground",
                              "h-5 w-5 shrink-0 transition-colors duration-200"
                            )}
                          />
                          <span>{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </li>

          {/* Quick Links Section */}
          {!hideQuickLinks && quickLinks.length > 0 && (
            <li className="mt-auto">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">
                Quick Links
              </div>
              <ul role="list" className="space-y-1">
                {quickLinks.map((link) => {
                  const Icon = link.icon;
                  return (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        target={link.external ? "_blank" : undefined}
                        rel={link.external ? "noopener noreferrer" : undefined}
                        style={{ 
                          pointerEvents: 'auto',
                          animation: 'pulse-slow 6s ease-in-out infinite'
                        }}
                        className="group flex items-center gap-x-3 rounded-md mx-2 px-3 py-2.5 text-sm font-semibold bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition-all duration-200 shadow-[0_0_12px_hsl(var(--primary)/0.5)]"
                      >
                        <Icon
                          aria-hidden="true"
                          className="h-5 w-5 shrink-0 text-primary"
                        />
                        <span>{link.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </li>
          )}

          {/* Profile Section (if not hidden) */}
          {!hideUserProfile && (
            <li className="mt-auto border-t border-[hsl(var(--sidebar-border))] pt-4">
              <Menu as="div" className="relative">
                <MenuButton className="group w-full flex items-center gap-x-3 rounded-sm px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-[hsl(var(--sidebar-hover))] transition-all duration-200">
                  <Avatar className="h-9 w-9 ring-2 ring-primary/30">
                    {profile?.avatar_url && (
                      <AvatarImage src={profile.avatar_url} alt="Profile" />
                    )}
                    <AvatarFallback className="bg-gradient-to-br from-primary to-secondary text-primary-foreground font-semibold text-sm">
                      {profile?.display_name?.[0]?.toUpperCase() ||
                        user?.email?.[0]?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex-1 text-left">
                    <span className="block text-sm font-semibold text-foreground">
                      {profile?.display_name || "User"}
                    </span>
                    <span className="block text-xs text-muted-foreground truncate max-w-[150px]">
                      {user?.email}
                    </span>
                  </span>
                  <ChevronDownIcon
                    aria-hidden="true"
                    className="h-5 w-5 text-muted-foreground"
                  />
                </MenuButton>
                <MenuItems
                  transition
                  className="absolute bottom-full left-0 mb-2 z-10 w-full origin-bottom rounded-sm bg-popover border border-border py-2 shadow-xl ring-1 ring-black/5 transition focus:outline-hidden data-closed:scale-95 data-closed:transform data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-75 data-leave:ease-in backdrop-blur-xl"
                >
                  <div className="px-3 py-2 border-b border-border">
                    <p className="text-sm font-semibold text-foreground">
                      {profile?.display_name || "User"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {user?.email}
                    </p>
                  </div>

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
            </li>
          )}
        </ul>
      </nav>
    </>
  );

  return (
    <>
      {/* Mobile sidebar */}
      <Dialog
        open={sidebarOpen}
        onClose={setSidebarOpen}
        className="relative z-50 lg:hidden"
      >
        <DialogBackdrop
          transition
          className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-opacity duration-300 ease-linear data-closed:opacity-0"
        />

        <div className="fixed inset-0 flex">
          <DialogPanel
            transition
            className="relative mr-16 flex w-full max-w-xs flex-1 transform transition duration-300 ease-in-out data-closed:-translate-x-full"
          >
            <TransitionChild>
              <div className="absolute top-0 left-full flex w-16 justify-center pt-5 duration-300 ease-in-out data-closed:opacity-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="-m-2.5 p-2.5"
                >
                  <span className="sr-only">Close sidebar</span>
                  <XMarkIcon aria-hidden="true" className="h-6 w-6 text-foreground" />
                </button>
              </div>
            </TransitionChild>

            {/* Mobile Sidebar Content */}
            <div
              className={classNames(
                "flex grow flex-col gap-y-5 overflow-y-auto bg-[hsl(var(--sidebar-background))] border-r border-[hsl(var(--sidebar-border))] px-6 pb-4",
                className || ""
              )}
            >
              <SidebarContent />
            </div>
          </DialogPanel>
        </div>
      </Dialog>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-72 lg:flex-col" style={{ pointerEvents: 'auto' }}>
        <div
          className={classNames(
            "flex grow flex-col gap-y-5 overflow-y-auto border-r border-[hsl(var(--sidebar-border))] bg-[hsl(var(--sidebar-background))] px-6 pb-4",
            className || ""
          )}
        >
          <SidebarContent />
        </div>
      </div>
    </>
  );
}
