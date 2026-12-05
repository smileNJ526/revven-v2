/**
 * @file v2 top navbar: sidebar trigger, search slot, actions, profile menu.
 * @layer templates — layout scaffolds adapted from external templates
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Adapted from the Tailwind Plus "sidebar with header" template (Headless UI
 * Menu + Heroicons), translated to Tailwind 3.4 syntax and v2 semantic
 * tokens. The search input and notifications bell are UNWIRED placeholders —
 * slots for the team to implement. The profile menu is functional (shared
 * auth session; Account settings → the v2 Settings page, where theme lives).
 */
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { ChevronDownIcon } from "@heroicons/react/20/solid";
import { BellIcon, Bars3Icon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import { Link } from "react-router";
import { useAuth } from "@/shared/auth";
import { v2Path } from "@/v2/routes";

/** Shared look for every entry in the profile dropdown (Headless focus state). */
const PROFILE_MENU_ITEM_CLASS =
  "block px-4 py-2 text-sm text-muted-foreground transition-colors duration-150 data-[focus]:bg-accent data-[focus]:text-foreground data-[focus]:outline-none";

/** Props for {@link Navbar}. */
export interface NavbarProps {
  /** Opens the mobile sidebar drawer (owned by V2Layout). */
  onMenuClick: () => void;
}

/** Sticky top bar; renders the profile menu only for a signed-in session. */
export function Navbar({ onMenuClick }: NavbarProps): ReactElement {
  const { user, signOut } = useAuth();
  const email = user?.email ?? "";
  const initial = (email.charAt(0) || "?").toUpperCase();

  return (
    <div className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-x-4 border-b bg-card px-4 text-card-foreground shadow-sm sm:gap-x-6 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onMenuClick}
        className="-m-2.5 rounded-md p-2.5 text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <span className="sr-only">Open sidebar</span>
        <Bars3Icon aria-hidden="true" className="h-6 w-6" />
      </button>

      {/* Separator */}
      <div aria-hidden="true" className="h-6 w-px bg-border lg:hidden" />

      <div className="flex flex-1 gap-x-4 self-stretch lg:gap-x-6">
        {/* Search slot — placeholder, not wired up yet */}
        <form action="#" className="relative flex flex-1 items-center">
          <MagnifyingGlassIcon
            aria-hidden="true"
            className="pointer-events-none absolute left-0 h-5 w-5 text-muted-foreground"
          />
          <input
            type="search"
            name="search"
            placeholder="Search"
            aria-label="Search"
            className="block h-full w-full border-0 bg-transparent pl-8 text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </form>

        <div className="flex items-center gap-x-4 lg:gap-x-6">
          {/* Notifications slot — placeholder, not wired up yet */}
          <button
            type="button"
            className="-m-2.5 rounded-md p-2.5 text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="sr-only">View notifications</span>
            <BellIcon aria-hidden="true" className="h-6 w-6" />
          </button>

          {user && (
            <>
              {/* Separator */}
              <div aria-hidden="true" className="hidden lg:block lg:h-6 lg:w-px lg:bg-border" />

              {/* Profile dropdown */}
              <Menu as="div" className="relative">
                <MenuButton className="relative flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="absolute -inset-1.5" />
                  <span className="sr-only">Open user menu</span>
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium"
                  >
                    {initial}
                  </span>
                  <span className="hidden lg:flex lg:items-center">
                    <span className="ml-4 text-sm font-semibold leading-6">{email}</span>
                    <ChevronDownIcon
                      aria-hidden="true"
                      className="ml-2 h-5 w-5 text-muted-foreground"
                    />
                  </span>
                </MenuButton>
                {/* Sectioned dropdown ("dropdown with dividers" template):
                    signed-in header · nav links · sign out */}
                <MenuItems
                  transition
                  className="absolute right-0 z-10 mt-2.5 w-56 origin-top-right divide-y rounded-md border bg-popover text-popover-foreground shadow-lg transition data-[closed]:scale-95 data-[closed]:transform data-[closed]:opacity-0 data-[enter]:duration-100 data-[enter]:ease-out data-[leave]:duration-75 data-[leave]:ease-in motion-reduce:transition-none"
                >
                  <div className="px-4 py-3">
                    <p className="text-sm text-muted-foreground">Signed in as</p>
                    <p className="truncate text-sm font-medium">{email}</p>
                  </div>
                  <div className="py-1">
                    <MenuItem>
                      <Link to={v2Path("settings")} className={PROFILE_MENU_ITEM_CLASS}>
                        Account settings
                      </Link>
                    </MenuItem>
                    {/* Placeholder entries — wire up when the pages exist */}
                    <MenuItem>
                      <button type="button" className={`${PROFILE_MENU_ITEM_CLASS} w-full text-left`}>
                        Support
                      </button>
                    </MenuItem>
                    <MenuItem>
                      <button type="button" className={`${PROFILE_MENU_ITEM_CLASS} w-full text-left`}>
                        License
                      </button>
                    </MenuItem>
                  </div>
                  <div className="py-1">
                    {/* The template posts a form; in this SPA sign-out is the shared
                        supabase session's signOut. */}
                    <MenuItem>
                      <button
                        type="button"
                        onClick={() => void signOut("/v2/login")}
                        className={`${PROFILE_MENU_ITEM_CLASS} w-full text-left`}
                      >
                        Sign out
                      </button>
                    </MenuItem>
                  </div>
                </MenuItems>
              </Menu>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
