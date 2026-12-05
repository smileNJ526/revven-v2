import { useState, useEffect } from "react";
import { Database, X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/kb/KBSelector.tsx.
 * Same query (knowledge_bases owned by user) and select/deselect semantics.
 * sonner toast -> v2Toast; Select portal re-themed via portalClass.
 *
 * The small color dots use inline `backgroundColor` from the KB's `color`
 * column (user-authored output data, kept verbatim — this is NOT a UI theme
 * color and cannot be a semantic token).
 */

interface V2KBSelectorProps {
  selectedKbId: string | null;
  onSelect: (kbId: string | null) => void;
  className?: string;
  portalClass: string;
}

interface KnowledgeBase {
  id: string;
  name: string;
  color: string;
}

export const V2KBSelector = ({
  selectedKbId,
  onSelect,
  className,
  portalClass,
}: V2KBSelectorProps) => {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadKnowledgeBases();
  }, []);

  const loadKnowledgeBases = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("knowledge_bases")
        .select("id, name, color, is_shared, workspace_id")
        .eq("user_id", user.id)
        .order("name");

      if (error) throw error;
      setKnowledgeBases(data || []);
    } catch (error) {
      console.error("Error loading knowledge bases:", error);
      v2Toast.error({ title: "Failed to load knowledge bases" });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={className}>
        <div className="flex h-8 w-auto items-center gap-2 rounded-md border border-border bg-card px-3 opacity-60 shadow-sm">
          <Database className="h-3.5 w-3.5 animate-pulse text-muted-foreground" aria-hidden />
          <span className="text-xs text-muted-foreground">Loading...</span>
        </div>
      </div>
    );
  }

  if (knowledgeBases.length === 0) {
    return null;
  }

  const selectedKb = knowledgeBases.find((kb) => kb.id === selectedKbId);

  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`}>
      {selectedKbId ? (
        <div className="flex h-8 w-full items-center justify-between rounded-md border border-border bg-card px-3 shadow-sm">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-2 w-2 flex-shrink-0 animate-pulse rounded-full"
              style={{ backgroundColor: selectedKb?.color || "hsl(var(--primary))" }}
              aria-hidden
            />
            <Database
              className="h-3.5 w-3.5 flex-shrink-0 text-primary"
              aria-hidden
            />
            <span className="truncate text-xs font-medium">{selectedKb?.name}</span>
          </div>
          <button
            type="button"
            className="ml-2 flex-shrink-0 rounded-sm p-1 text-foreground/50 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onSelect(null)}
            aria-label="Deselect knowledge base"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : (
        <Select
          value={selectedKbId || "none"}
          onValueChange={(value) => {
            if (value === "none") {
              onSelect(null);
            } else {
              onSelect(value);
            }
          }}
        >
          <SelectTrigger className="h-8 w-full gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground">
            <div className="flex items-center gap-2">
              <Database className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" aria-hidden />
              <SelectValue placeholder="No Knowledge Base" />
            </div>
          </SelectTrigger>
          <SelectContent className={portalClass}>
            <SelectItem value="none">
              <span className="text-muted-foreground">No Knowledge Base</span>
            </SelectItem>
            {knowledgeBases.map((kb) => (
              <SelectItem key={kb.id} value={kb.id}>
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: kb.color }}
                    aria-hidden
                  />
                  {kb.name}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
};
