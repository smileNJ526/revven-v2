import { ReactNode, useState, cloneElement, isValidElement } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * v2 restyle of src/layouts/ChatLayout.tsx.
 * Behavior parity: fullscreen chat area + right conversation sidebar
 * (desktop sticky, mobile overlay + toggle), collapse/expand.
 *
 * Offsets use `--v2-header-height` (fallback 3.5rem) instead of v1's fixed
 * `top-16`, and the left offset is 0 because the v2 shell (V2Layout) already
 * places page content inside `SidebarInset` (the primary v2 nav sidebar sits
 * outside this layout). Icons switched to lucide (v1 used heroicons).
 */
interface V2ChatLayoutProps {
  children: ReactNode;
  sidebar: ReactNode;
}

const HEADER_OFFSET = "var(--v2-header-height, 3.5rem)";

export const V2ChatLayout = ({ children, sidebar }: V2ChatLayoutProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div
      className="absolute bottom-0 left-0 right-0 flex overflow-hidden bg-background"
      style={{ top: HEADER_OFFSET }}
    >
      {/* Mobile/Tablet sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-background/50 xl:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main chat area */}
      <main className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden">
        {/* Mobile/Tablet toggle button - hidden on desktop (xl+) */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(true)}
          className="absolute right-4 top-4 z-30 h-auto w-auto rounded-sm border border-border bg-card p-2.5 text-muted-foreground shadow-lg transition-all hover:bg-muted hover:text-foreground hover:shadow-xl xl:hidden"
        >
          <span className="sr-only">Open conversations</span>
          <Menu className="h-5 w-5" />
        </Button>

        {children}
      </main>

      {/* Right sidebar - Conversation history */}
      <aside
        className={`
          fixed bottom-0 right-0 z-50
          transform border-l border-t border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-300 ease-in-out
          ${sidebarCollapsed ? "xl:border-l-0 xl:border-t-0" : ""}
          ${sidebarCollapsed ? "xl:w-0" : "xl:w-72"}
          w-full sm:w-80 md:w-72
          xl:sticky xl:flex-shrink-0 xl:translate-x-0 xl:transform-none
          ${sidebarOpen ? "translate-x-0" : "translate-x-full xl:translate-x-0"}
        `}
        style={{ top: HEADER_OFFSET }}
      >
        <div className={`h-full overflow-hidden ${sidebarCollapsed ? "xl:hidden" : ""}`}>
          {isValidElement(sidebar)
            ? cloneElement(sidebar as React.ReactElement<any>, {
                onCollapse: () => setSidebarCollapsed(true),
                onClose: () => setSidebarOpen(false),
              })
            : sidebar}
        </div>
      </aside>

      {/* Floating expand button when sidebar is collapsed (desktop only) */}
      {sidebarCollapsed && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setSidebarCollapsed(false)}
          className="fixed right-4 z-30 hidden h-auto w-auto rounded-sm border border-border bg-card p-2.5 text-muted-foreground shadow-lg transition-all hover:bg-muted hover:text-foreground hover:shadow-xl xl:flex"
          style={{ top: `calc(${HEADER_OFFSET} + 1rem)` }}
          title="Show conversations"
        >
          <Menu className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
};
