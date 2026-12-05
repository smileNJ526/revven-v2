/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
}

interface WorkspaceContextType {
  currentWorkspace: Workspace | null;
  workspaces: Workspace[];
  setCurrentWorkspace: (workspace: Workspace | null) => void;
  refreshWorkspaces: () => Promise<void>;
  isLoading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(
  undefined,
);

export const WorkspaceProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(
    null,
  );
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastFetchedUserId, setLastFetchedUserId] = useState<string | null>(
    null,
  );

  const refreshWorkspaces = async () => {
    if (!user) {
      setWorkspaces([]);
      setCurrentWorkspace(null);
      setIsLoading(false);
      setLastFetchedUserId(null);
      return;
    }

    // Prevent redundant fetches for the same user
    if (lastFetchedUserId === user.id) {
      console.log("[WORKSPACE] Skipping fetch - already loaded for this user");
      return;
    }

    try {
      console.log("[WORKSPACE] Fetching workspaces for user:", user.id);

      const { data, error } = await supabase
        .from("workspaces")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("[WORKSPACE] Query error:", error);
        // Don't throw - just set empty array and continue
        setWorkspaces([]);
        setCurrentWorkspace(null);
        setIsLoading(false);
        return;
      }

      console.log(
        "[WORKSPACE] Successfully fetched",
        data?.length || 0,
        "workspaces",
      );
      setWorkspaces(data || []);
      setLastFetchedUserId(user.id);

      // Auto-select first workspace if none selected
      const savedWorkspaceId = localStorage.getItem("current-workspace-id");
      if (savedWorkspaceId && data) {
        const saved = data.find((w) => w.id === savedWorkspaceId);
        if (saved) {
          setCurrentWorkspace(saved);
        } else if (data.length > 0) {
          setCurrentWorkspace(data[0] ?? null);
        }
      } else if (data && data.length > 0 && !currentWorkspace) {
        setCurrentWorkspace(data[0] ?? null);
      }
    } catch (error) {
      console.error("[WORKSPACE] Fetch failed:", error);
      // Don't propagate error - just handle gracefully
      setWorkspaces([]);
      setCurrentWorkspace(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Only fetch when user.id actually changes
    if (user?.id && user.id !== lastFetchedUserId) {
      refreshWorkspaces();
    } else if (!user) {
      // User logged out
      setWorkspaces([]);
      setCurrentWorkspace(null);
      setIsLoading(false);
      setLastFetchedUserId(null);
    }
  }, [user?.id]); // Only re-run when user ID changes

  useEffect(() => {
    if (currentWorkspace) {
      localStorage.setItem("current-workspace-id", currentWorkspace.id);
    } else {
      localStorage.removeItem("current-workspace-id");
    }
  }, [currentWorkspace]);

  return (
    <WorkspaceContext.Provider
      value={{
        currentWorkspace,
        workspaces,
        setCurrentWorkspace,
        refreshWorkspaces,
        isLoading,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (context === undefined) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return context;
};
