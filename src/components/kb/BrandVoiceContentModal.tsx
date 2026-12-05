import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface BrandVoiceResponse {
  question_text: string;
  response_text: string | null;
  response_method: string | null;
  answered_at: string;
}

interface BrandVoiceContentModalProps {
  brandVoiceId: string;
  brandVoiceName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const BrandVoiceContentModal = ({
  brandVoiceId,
  brandVoiceName,
  open,
  onOpenChange,
}: BrandVoiceContentModalProps) => {
  const [responses, setResponses] = useState<BrandVoiceResponse[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && brandVoiceId) {
      loadResponses();
    }
  }, [open, brandVoiceId]);

  const loadResponses = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("brand_voice_responses")
        .select("question_text, response_text, response_method, answered_at")
        .eq("brand_voice_id", brandVoiceId)
        .order("answered_at", { ascending: true });

      if (error) throw error;
      setResponses(data || []);
    } catch (error) {
      console.error("Error loading responses:", error);
      toast.error("Failed to load responses");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>{brandVoiceName} - Responses</DialogTitle>
        </DialogHeader>
        <ScrollArea className="h-[60vh] pr-4">
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading responses...</div>
          ) : responses.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No responses yet</div>
          ) : (
            <div className="space-y-6">
              {responses.map((response, index) => (
                <div key={index} className="space-y-2">
                  <h4 className="font-semibold text-sm">Q{index + 1}: {response.question_text}</h4>
                  <p className="text-sm text-muted-foreground pl-4">
                    {response.response_text || `[${response.response_method || "Audio"} response]`}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
