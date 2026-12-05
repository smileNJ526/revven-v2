import { useState, useEffect } from "react";
import { Database, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 restyle of src/components/kb/KBSelector.tsx. Portaled SelectContent
 * re-themed via useV2Shell(). KB accent color is data-driven (per-KB color
 * from the DB) so it stays an inline style, not a raw color utility.
 */
interface V2KBSelectorProps {
  selectedKbId: string | null;
  onSelect: (kbId: string | null) => void;
  className?: string;
  compact?: boolean;
}

interface KnowledgeBase {
  id: string;
  name: string;
  color: string;
}

export const V2KBSelector = ({ selectedKbId, onSelect, className, compact = false }: V2KBSelectorProps) => {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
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
      v2Toast.error({ description: "Failed to load knowledge bases" });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={className}>
        <div
          className={`${compact ? "w-10 justify-center" : "w-auto"} flex h-8 items-center gap-2 rounded-sm border-0 bg-muted/60 px-3 opacity-60`}
        >
          <Database className="h-3.5 w-3.5 animate-pulse text-muted-foreground" />
          {!compact && <span className="text-xs text-muted-foreground">Loading...</span>}
        </div>
      </div>
    );
  }

  if (knowledgeBases.length === 0) {
    return null;
  }

  const selectedKb = knowledgeBases.find((kb) => kb.id === selectedKbId);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {selectedKbId ? (
        <div className="flex h-8 w-full items-center justify-between rounded-sm bg-muted/60 px-3 animate-in fade-in">
          <div className="flex min-w-0 items-center gap-2">
            <div
              className="h-2 w-2 flex-shrink-0 animate-pulse rounded-full"
              style={{ backgroundColor: selectedKb?.color || "hsl(var(--primary))" }}
            />
            <Database className="h-3.5 w-3.5 flex-shrink-0" style={{ color: selectedKb?.color }} />
            <span className="truncate text-xs font-medium text-foreground">{selectedKb?.name}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="ml-2 h-auto w-auto flex-shrink-0 rounded-sm p-1 text-foreground/50 transition-colors hover:bg-transparent hover:text-foreground"
            onClick={() => {
              onSelect(null);
            }}
            aria-label="Deselect knowledge base"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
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
          <SelectTrigger
            className="h-8 w-full gap-1.5 rounded-sm border-0 bg-muted/60 px-3 text-xs font-medium text-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
            data-testid="select-kb"
          >
            <div className="flex items-center gap-2">
              <Database className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
              <SelectValue placeholder="No Knowledge Base" />
            </div>
          </SelectTrigger>
          <SelectContent className={portalClass} style={{ zoom: scale }}>
            <SelectItem value="none">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">No Knowledge Base</span>
              </div>
            </SelectItem>
            {knowledgeBases.map((kb) => (
              <SelectItem key={kb.id} value={kb.id}>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 flex-shrink-0 rounded-full" style={{ backgroundColor: kb.color }} />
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
