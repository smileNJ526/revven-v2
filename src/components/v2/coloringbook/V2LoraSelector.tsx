import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, User } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { cn } from "@/lib/utils";

/**
 * v2 port of src/components/coloring-book/LoraSelector.tsx.
 * Same query (`trained_loras` completed) + selection semantics; restyled with
 * v2 tokens. useToast -> v2Toast.
 */

interface TrainedLora {
  id: string;
  name: string;
  trigger_phrase: string | null;
  lora_url: string;
  status: string;
  thumbnail_url: string | null;
}

interface V2LoraSelectorProps {
  selectedLoraUrl?: string;
  selectedLoraTrigger?: string | null;
  onSelectLora: (loraUrl: string | undefined, triggerPhrase: string | null) => void;
}

export const V2LoraSelector = ({
  selectedLoraUrl,
  selectedLoraTrigger,
  onSelectLora,
}: V2LoraSelectorProps) => {
  const [loras, setLoras] = useState<TrainedLora[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchLoras = async () => {
      try {
        const { data, error } = await supabase
          .from("trained_loras")
          .select("*")
          .eq("status", "completed")
          .order("created_at", { ascending: false });

        if (error) throw error;
        setLoras(data || []);
      } catch (error: any) {
        console.error("Error fetching LoRAs:", error);
        v2Toast.error({
          title: "Failed to load Clones",
          description: error.message,
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchLoras();
  }, []);

  const handleClearSelection = () => {
    onSelectLora(undefined, null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
        <span className="sr-only">Loading Clones</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="flex items-center gap-2 text-base font-semibold">
          <User className="h-4 w-4" aria-hidden />
          Character Clone (Optional)
        </Label>
        {selectedLoraUrl && (
          <Button variant="ghost" size="sm" onClick={handleClearSelection}>
            Clear Selection
          </Button>
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        Use a trained Clone to add consistent character features across all pages
      </p>

      {loras.length === 0 ? (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="text-base">No Clones Available</CardTitle>
            <CardDescription>
              Train a Clone in the "Clone Myself" section to use character
              consistency features
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {loras.map((lora) => (
            <Card
              key={lora.id}
              className={cn(
                "cursor-pointer transition-all hover:shadow-md",
                selectedLoraUrl === lora.lora_url
                  ? "border-primary bg-primary/5"
                  : "border-border",
              )}
              onClick={() => onSelectLora(lora.lora_url, lora.trigger_phrase)}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  {lora.thumbnail_url ? (
                    <img
                      src={lora.thumbnail_url}
                      alt={lora.name}
                      className="h-16 w-16 rounded object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded bg-muted">
                      <User className="h-8 w-8 text-muted-foreground" aria-hidden />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="truncate font-medium">{lora.name}</h4>
                      {selectedLoraUrl === lora.lora_url && (
                        <CheckCircle2
                          className="h-4 w-4 flex-shrink-0 text-primary"
                          aria-hidden
                        />
                      )}
                    </div>
                    {lora.trigger_phrase && (
                      <Badge variant="secondary" className="mt-1 text-xs">
                        {lora.trigger_phrase}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
