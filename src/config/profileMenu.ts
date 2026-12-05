import {
  UserIcon,
  GiftIcon,
  LightBulbIcon,
  UserGroupIcon,
  ShieldCheckIcon,
  BookOpenIcon,
} from "@heroicons/react/24/outline";

export interface ProfileMenuItem {
  path: string;
  label: string;
  icon: typeof UserIcon;
  requiresBeast?: boolean;
  requiresElite?: boolean;
  requiresAdmin?: boolean;
}

// Profile dropdown menu items
export const PROFILE_MENU_ITEMS: ProfileMenuItem[] = [
  {
    path: "/profile",
    label: "Profile",
    icon: UserIcon,
  },
  {
    path: "/knowledge-bases",
    label: "Knowledge Bases",
    icon: BookOpenIcon,
  },
  {
    path: "/invites",
    label: "Invites",
    icon: GiftIcon,
  },
  {
    path: "/suggestions",
    label: "Suggestion Box",
    icon: LightBulbIcon,
  },
  // Temporarily hidden - uncomment to restore
  // {
  //   path: "/workspaces",
  //   label: "Workspaces",
  //   icon: UserGroupIcon,
  //   requiresBeast: true, // Also Elite or Admin
  // },
  {
    path: "/admin",
    label: "Admin Panel",
    icon: ShieldCheckIcon,
    requiresAdmin: true,
  },
];

/**
 * Filter profile menu items based on user permissions
 * @param isBeast - Whether user has Beast tier
 * @param isElite - Whether user has Elite tier
 * @param isAdmin - Whether user is an admin
 * @returns Filtered array of menu items
 */
export function getProfileMenuItems(
  isBeast: boolean,
  isElite: boolean,
  isAdmin: boolean
): ProfileMenuItem[] {
  return PROFILE_MENU_ITEMS.filter((item) => {
    if (item.requiresAdmin && !isAdmin) return false;
    if (item.requiresBeast && !(isBeast || isElite || isAdmin)) return false;
    return true;
  });
}
