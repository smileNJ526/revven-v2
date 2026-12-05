/**
 * @file v2 application shell: sidebar + navbar chrome around the routed page.
 * @layer templates — layout scaffolds adapted from external templates
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Layout route element (rendered by V2App around every registered route).
 * Owns the mobile-drawer state; structure follows the Tailwind Plus
 * "sidebar with header" shell: fixed w-72 sidebar on desktop (content offset
 * by lg:pl-72), sticky navbar, padded main column. Route content re-enters
 * with the v2-fade-in animation (keyed by pathname; no-op under
 * prefers-reduced-motion — see styles/tokens.css).
 */
import type { ReactElement } from "react";
import { useState } from "react";
import { Outlet, useLocation } from "react-router";
import { Navbar } from "@/v2/templates/shell/Navbar";
import { Sidebar } from "@/v2/templates/shell/Sidebar";

/** Sidebar + navbar chrome; pages render into <Outlet>. */
export function V2Layout(): ReactElement {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div>
      <Sidebar open={sidebarOpen} onClose={() => { setSidebarOpen(false); }} />

      <div className="lg:pl-72">
        <Navbar onMenuClick={() => { setSidebarOpen(true); }} />
        <main className="py-10">
          <div key={pathname} className="v2-fade-in px-4 sm:px-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
