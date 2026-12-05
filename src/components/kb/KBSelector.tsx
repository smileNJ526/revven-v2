import { useState, useEffect } from "react";
import { Database, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface KBSelectorProps {
  selectedKbId: string | null;
  onSelect: (kbId: string | null) => void;
  className?: string;
  compact?: boolean;
  contentClassName?: string;
}

interface KnowledgeBase {
  id: string;
  name: string;
  color: string;
}

export const KBSelector = ({ selectedKbId, onSelect, className, compact = false, contentClassName }: KBSelectorProps) => {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadKnowledgeBases();
  }, []);

  const loadKnowledgeBases = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Load KBs owned by user
      const { data, error } = await supabase
        .from("knowledge_bases")
        .select("id, name, color, is_shared, workspace_id")
        .eq("user_id", user.id)
        .order("name");

      if (error) throw error;
      setKnowledgeBases(data || []);
    } catch (error) {
      console.error("Error loading knowledge bases:", error);
      toast.error("Failed to load knowledge bases");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={className}>
        <div className={`${compact ? 'w-10 justify-center' : 'w-auto'} h-8 flex items-center gap-2 px-3 rounded-sm border-0 bg-muted/60 opacity-60`}>
          <Database className="h-3.5 w-3.5 text-muted-foreground animate-pulse" />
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
        <div className="flex items-center justify-between w-full h-8 px-3 rounded-sm bg-muted/60 animate-in fade-in">
          <div className="flex items-center gap-2 min-w-0">
            <div 
              className="w-2 h-2 rounded-full flex-shrink-0 animate-pulse" 
              style={{ backgroundColor: selectedKb?.color || '#10b981' }}
            />
            <Database className="h-3.5 w-3.5 flex-shrink-0" style={{ color: selectedKb?.color }} />
            <span className="text-xs font-medium truncate">{selectedKb?.name}</span>
          </div>
          <button
            type="button"
            className="flex-shrink-0 ml-2 rounded-sm p-1 text-foreground/50 hover:text-foreground transition-colors"
            onClick={() => {
              console.log('🔓 Knowledge Base deselected');
              onSelect(null);
            }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <Select 
          value={selectedKbId || "none"} 
          onValueChange={(value) => {
            if (value === "none") {
              console.log('🔓 Knowledge Base deselected');
              onSelect(null);
            } else {
              const kb = knowledgeBases.find(k => k.id === value);
              console.log('✅ Knowledge Base selected:', kb?.name, value);
              onSelect(value);
            }
          }}
        >
          <SelectTrigger className="w-full h-8 text-xs border-0 bg-muted/60 rounded-sm gap-1.5 px-3 font-medium text-foreground/70 hover:text-foreground hover:bg-muted transition-colors">
            <div className="flex items-center gap-2">
              <Database className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
              <SelectValue placeholder="No Knowledge Base" />
              {selectedKbId && (
                <div
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: selectedKb?.color || '#10b981' }}
                />
              )}
            </div>
          </SelectTrigger>
          <SelectContent className={`bg-popover border z-50 ${contentClassName || ""}`}>
            <SelectItem value="none">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">No Knowledge Base</span>
              </div>
            </SelectItem>
            {knowledgeBases.map((kb) => (
              <SelectItem key={kb.id} value={kb.id}>
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: kb.color }}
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