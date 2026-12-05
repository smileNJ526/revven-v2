/**
 * @file v2 sidebar: static desktop column + Headless UI mobile drawer.
 * @layer templates — layout scaffolds adapted from external templates
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Adapted from the Tailwind Plus "sidebar with header" application-shell
 * template (Headless UI Dialog + Heroicons), translated to Tailwind 3.4
 * syntax and to v2 semantic tokens — restyle it in styles/tokens.css, not
 * here. Nav items come exclusively from the route registry (routes.tsx);
 * grouped sections (the template's "Your teams") and the mt-auto bottom slot
 * (the template's "Settings") follow the same <li> pattern when needed.
 */
import { Dialog, DialogBackdrop, DialogPanel, TransitionChild } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import { Link, NavLink } from "react-router";
import { cn } from "@/shared/utils";
import { v2Path, v2Routes } from "@/v2/routes";

/** Props for {@link Sidebar}. */
export interface SidebarProps {
  /** Whether the MOBILE drawer is open (the desktop column is always shown). */
  open: boolean;
  /** Closes the mobile drawer (backdrop, close button, or nav click). */
  onClose: () => void;
}

/** Inner sidebar UI, shared by the drawer and the static column (DRY). */
function SidebarContent({ onNavigate }: { onNavigate?: () => void }): ReactElement {
  return (
    <div className="flex grow flex-col gap-y-5 overflow-y-auto border-r bg-card px-6 pb-4 text-card-foreground">
      <div className="flex h-16 shrink-0 items-center gap-3">
        <Link to={v2Path("")} onClick={onNavigate} className="font-semibold tracking-tight">
          Revven v2
        </Link>
        <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
          preview scaffold
        </span>
      </div>
      <nav className="flex flex-1 flex-col">
        <ul role="list" className="flex flex-1 flex-col gap-y-7">
          <li>
            <ul role="list" className="-mx-2 space-y-1">
              {v2Routes.filter((route) => route.hideFromNav !== true).map((route) => {
                const Icon = route.icon;
                return (
                  <li key={route.path}>
                    <NavLink
                      to={v2Path(route.path)}
                      end={route.path === ""}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          "group flex gap-x-3 rounded-md p-2 text-sm font-semibold leading-6 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isActive
                            ? "bg-accent text-accent-foreground"
                            : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                        )
                      }
                    >
                      <Icon aria-hidden="true" className="h-6 w-6 shrink-0" />
                      {route.label}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </li>
          {/* mt-auto bottom slot (e.g. Settings) goes here as a last <li className="mt-auto"> */}
        </ul>
      </nav>
    </div>
  );
}

/** Registry-driven sidebar; mobile drawer state is owned by V2Layout. */
export function Sidebar({ open, onClose }: SidebarProps): ReactElement {
  return (
    <>
      {/* Mobile drawer */}
      <Dialog open={open} onClose={() => { onClose(); }} className="relative z-50 lg:hidden">
        <DialogBackdrop
          transition
          className="fixed inset-0 bg-black/80 transition-opacity duration-300 ease-linear data-[closed]:opacity-0 motion-reduce:transition-none"
        />
        <div className="fixed inset-0 flex">
          <DialogPanel
            transition
            className="relative mr-16 flex w-full max-w-xs flex-1 transform transition duration-300 ease-in-out data-[closed]:-translate-x-full motion-reduce:transition-none"
          >
            <TransitionChild>
              <div className="absolute left-full top-0 flex w-16 justify-center pt-5 duration-300 ease-in-out data-[closed]:opacity-0 motion-reduce:transition-none">
                <button
                  type="button"
                  onClick={() => { onClose(); }}
                  className="-m-2.5 rounded-md p-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span className="sr-only">Close sidebar</span>
                  <XMarkIcon aria-hidden="true" className="h-6 w-6 text-white" />
                </button>
              </div>
            </TransitionChild>
            <SidebarContent onNavigate={onClose} />
          </DialogPanel>
        </div>
      </Dialog>

      {/* Static sidebar for desktop */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:w-72 lg:flex-col">
        <SidebarContent />
      </div>
    </>
  );
}
