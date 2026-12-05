import {
  ChatBubbleLeftIcon,
  SparklesIcon,
  PaintBrushIcon,
  WrenchIcon,
  HeartIcon,
  UserGroupIcon,
  CalendarIcon,
  QuestionMarkCircleIcon,
  NewspaperIcon,
  ChatBubbleLeftRightIcon,
  TrophyIcon,
  FireIcon,
  StarIcon,
  ShareIcon,
} from "@heroicons/react/24/outline";

export interface NavLink {
  path: string;
  label: string;
  icon: typeof ChatBubbleLeftIcon;
  requiresBeast?: boolean;
  requiresElite?: boolean;
  requiresAdmin?: boolean;
  /** Whether to only match the exact path (default: true) */
  exact?: boolean;
}

export interface QuickLink {
  label: string;
  href: string;
  icon: typeof CalendarIcon;
  external?: boolean;
}

export interface ProfileMenuLink {
  path: string;
  label: string;
  icon: typeof ChatBubbleLeftIcon;
  requiresBeast?: boolean;
  requiresElite?: boolean;
  requiresAdmin?: boolean;
}

// Base navigation links available to all users
export const BASE_NAV_LINKS: NavLink[] = [
  { path: "/dashboard", label: "Prompter", icon: SparklesIcon },
  { path: "/library", label: "Library", icon: HeartIcon },
];

// Premium navigation links for Beast/Elite users
export const PREMIUM_NAV_LINKS: NavLink[] = [
  { path: "/chat", label: "Chat", icon: ChatBubbleLeftIcon, requiresBeast: true, exact: false },
  { path: "/creator", label: "Creator", icon: PaintBrushIcon, requiresBeast: true },
  { path: "/tools", label: "Tools", icon: WrenchIcon, requiresBeast: true, exact: false },
  { path: "/tools-helper", label: "Tools Guide", icon: QuestionMarkCircleIcon, requiresBeast: true },
  { path: "/community-hub", label: "Revven Community", icon: UserGroupIcon, requiresBeast: true },
];

// Community sub-navigation links
export const COMMUNITY_NAV_LINKS: NavLink[] = [
  { path: "/community-hub", label: "Hub", icon: UserGroupIcon, exact: true },
  { path: "/community-showcase", label: "Showcase", icon: ShareIcon, exact: true },
  { path: "/forums", label: "Forums", icon: ChatBubbleLeftRightIcon, exact: false },
  { path: "/feed", label: "Feed", icon: NewspaperIcon, exact: true },
  { path: "/challenges", label: "Challenges", icon: TrophyIcon, exact: true },
  { path: "/badges", label: "Badges", icon: StarIcon, exact: true },
  { path: "/my-rank", label: "My Progress", icon: FireIcon, exact: true },
];

// Default event link
export const DEFAULT_EVENT_LINK = "https://go.aiforbusiness.com/revven-summit-register";

/**
 * Check if current path is a community route
 */
export function isCommunityRoute(pathname: string): boolean {
  const communityPaths = [
    '/community-hub',
    '/community-showcase',
    '/forums',
    '/feed',
    '/challenges',
    '/badges',
    '/my-rank',
    '/messages',
    '/members',
  ];
  return communityPaths.some(path => pathname.startsWith(path));
}

/**
 * Get navigation links based on user tier
 * @param isBeast - Whether user has Beast tier
 * @param isElite - Whether user has Elite tier
 * @returns Ordered array of navigation links
 */
export function getNavigationLinks(isBeast: boolean, isElite: boolean): NavLink[] {
  if (isBeast || isElite) {
    // Order for Beast/Elite: Chat, Prompter, Creator, Tools, Tools Guide, Library, Community
    return [
      PREMIUM_NAV_LINKS[0], // Chat
      BASE_NAV_LINKS[0],    // Prompter
      PREMIUM_NAV_LINKS[1], // Creator
      PREMIUM_NAV_LINKS[2], // Tools
      PREMIUM_NAV_LINKS[3], // Tools Guide
      ...BASE_NAV_LINKS.slice(1), // Library
      PREMIUM_NAV_LINKS[4], // Revven Community
    ];
  }
  return BASE_NAV_LINKS;
}

/**
 * Get quick links (external links section)
 * @param eventLink - Custom event link (optional, falls back to default)
 * @returns Array of quick links
 */
export function getQuickLinks(eventLink?: string): QuickLink[] {
  return [
    {
      label: "Free AI Event",
      href: eventLink || DEFAULT_EVENT_LINK,
      icon: CalendarIcon,
      external: true,
    },
  ];
}
