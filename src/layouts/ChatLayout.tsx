import { ReactNode, useState, cloneElement, isValidElement } from "react";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";

interface ChatLayoutProps {
  children: ReactNode;
  sidebar: ReactNode;
}

export const ChatLayout = ({ children, sidebar }: ChatLayoutProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="fixed top-16 bottom-0 left-0 right-0 lg:left-72 flex overflow-hidden bg-background">
      {/* Mobile/Tablet sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-background/50 z-40 xl:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main chat area */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden relative w-full">
        {/* Mobile/Tablet toggle button - hidden on desktop (xl+) */}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="xl:hidden absolute top-4 right-4 z-30 p-2.5 rounded-sm bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted shadow-lg transition-all hover:shadow-xl"
        >
          <span className="sr-only">Open conversations</span>
          <Bars3Icon className="h-5 w-5" />
        </button>

        {children}
      </main>

      {/* Right sidebar - Conversation history */}
      <aside
        className={`
          fixed top-16 right-0 z-50 bottom-0
          transform transition-all duration-300 ease-in-out
          bg-background
          ${sidebarCollapsed ? 'xl:w-0' : 'xl:w-72'}
          w-full sm:w-80 md:w-72
          xl:transform-none xl:translate-x-0 xl:sticky xl:flex-shrink-0
          ${sidebarOpen ? 'translate-x-0' : 'translate-x-full xl:translate-x-0'}
        `}
      >
        <div className={`h-full overflow-hidden ${sidebarCollapsed ? 'xl:hidden' : ''}`}>
          {isValidElement(sidebar) ? cloneElement(sidebar as React.ReactElement<any>, { onCollapse: () => setSidebarCollapsed(true), onClose: () => setSidebarOpen(false) }) : sidebar}
        </div>
      </aside>

      {/* Floating expand button when sidebar is collapsed (desktop only) */}
      {sidebarCollapsed && (
        <button
          type="button"
          onClick={() => setSidebarCollapsed(false)}
          className="hidden xl:flex fixed top-20 right-4 z-30 p-2.5 rounded-sm bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted shadow-lg transition-all hover:shadow-xl"
          title="Show conversations"
        >
          <Bars3Icon className="h-5 w-5" />
        </button>
      )}
    </div>
  );
};
