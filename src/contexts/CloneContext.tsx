import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";

export interface CloneInfo {
  id: string;
  name: string;
  loraUrl: string;
  triggerPhrase: string | null;
  thumbnailUrl: string | null;
}

interface CloneContextType {
  activeClone: CloneInfo | null;
  setActiveClone: (clone: CloneInfo) => void;
  clearActiveClone: () => void;
}

const CloneContext = createContext<CloneContextType | undefined>(undefined);

export function CloneProvider({ children }: { children: React.ReactNode }) {
  const [activeClone, setActiveCloneState] = useState<CloneInfo | null>(null);
  const { user } = useAuth();

  // Clear active clone when user logs out
  useEffect(() => {
    if (!user) {
      setActiveCloneState(null);
    }
  }, [user]);

  const setActiveClone = useCallback((clone: CloneInfo) => {
    console.log("[CloneContext] Setting active clone:", clone.name);
    setActiveCloneState(clone);
  }, []);

  const clearActiveClone = useCallback(() => {
    console.log("[CloneContext] Clearing active clone");
    setActiveCloneState(null);
  }, []);

  return (
    <CloneContext.Provider value={{ activeClone, setActiveClone, clearActiveClone }}>
      {children}
    </CloneContext.Provider>
  );
}

export function useClone() {
  const context = useContext(CloneContext);
  if (context === undefined) {
    throw new Error("useClone must be used within a CloneProvider");
  }
  return context;
}
