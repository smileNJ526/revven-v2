import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";

interface TrainedLora {
  id: string;
  name: string;
  trigger_phrase: string | null;
  lora_url: string;
  status: string;
  thumbnail_url: string | null;
}

interface LoraSelectorProps {
  selectedLoraUrl?: string;
  selectedLoraTrigger?: string | null;
  onSelectLora: (loraUrl: string | undefined, triggerPhrase: string | null) => void;
}

export const LoraSelector = ({ selectedLoraUrl, selectedLoraTrigger, onSelectLora }: LoraSelectorProps) => {
  const [loras, setLoras] = useState<TrainedLora[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const fetchLoras = async () => {
      try {
        const { data, error } = await supabase
          .from('trained_loras')
          .select('*')
          .eq('status', 'completed')
          .order('created_at', { ascending: false });

        if (error) throw error;
        setLoras(data || []);
      } catch (error: any) {
        console.error('Error fetching LoRAs:', error);
        toast({
          title: "Failed to load Clones",
          description: error.message,
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchLoras();
  }, [toast]);

  const handleClearSelection = () => {
    onSelectLora(undefined, null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-base font-semibold flex items-center gap-2">
          <User className="w-4 h-4" />
          Character Clone (Optional)
        </Label>
        {selectedLoraUrl && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClearSelection}
          >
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
              Train a Clone in the "Clone Myself" section to use character consistency features
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {loras.map((lora) => (
            <Card
              key={lora.id}
              className={`cursor-pointer transition-all hover:shadow-md ${
                selectedLoraUrl === lora.lora_url
                  ? 'border-primary bg-primary/5'
                  : 'border-border'
              }`}
              onClick={() => onSelectLora(lora.lora_url, lora.trigger_phrase)}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  {lora.thumbnail_url ? (
                    <img
                      src={lora.thumbnail_url}
                      alt={lora.name}
                      className="w-16 h-16 object-cover rounded"
                    />
                  ) : (
                    <div className="w-16 h-16 bg-muted rounded flex items-center justify-center">
                      <User className="w-8 h-8 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium truncate">{lora.name}</h4>
                      {selectedLoraUrl === lora.lora_url && (
                        <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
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
