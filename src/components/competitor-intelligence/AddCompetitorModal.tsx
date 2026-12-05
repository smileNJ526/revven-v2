import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useV2PortalClass } from "@/hooks/v2-theme";

interface Competitor {
  id: string;
  name: string;
  industry: string;
  website: string;
  monitoring_email: string;
  notes: string;
}

interface AddCompetitorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  competitor?: Competitor | null;
  onSuccess: () => void;
}

export function AddCompetitorModal({ open, onOpenChange, competitor, onSuccess }: AddCompetitorModalProps) {
  const { user } = useAuth();
  const portalClass = useV2PortalClass();
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [notes, setNotes] = useState("");
  const [monitoringEmail, setMonitoringEmail] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (competitor) {
      setName(competitor.name);
      setIndustry(competitor.industry || "");
      setWebsite(competitor.website || "");
      setNotes(competitor.notes || "");
      setMonitoringEmail(competitor.monitoring_email);
    } else {
      setName("");
      setIndustry("");
      setWebsite("");
      setNotes("");
      generateMonitoringEmail("");
    }
  }, [competitor, open]);

  const generateMonitoringEmail = (competitorName: string) => {
    const slug = competitorName.toLowerCase().replace(/[^a-z0-9]/g, "") || "comp";
    const random = Math.random().toString(36).substring(2, 8);
    setMonitoringEmail(`${slug}-${random}@kareorkers.resend.app`);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (!competitor) {
      generateMonitoringEmail(value);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Competitor name is required");
      return;
    }

    setLoading(true);
    try {
      if (competitor) {
        // Update existing
        const { error } = await supabase
          .from("competitors")
          .update({
            name,
            industry,
            website,
            notes,
            updated_at: new Date().toISOString(),
          })
          .eq("id", competitor.id);

        if (error) throw error;
        toast.success("Competitor updated");
      } else {
        // Create new
        const { data: newCompetitor, error } = await supabase
          .from("competitors")
          .insert({
            user_id: user?.id,
            name,
            industry,
            website,
            notes,
            monitoring_email: monitoringEmail,
          })
          .select()
          .single();

        if (error) throw error;
        toast.success("Competitor added");

        // Auto-analyze opt-in page if website is provided
        if (website && newCompetitor) {
          toast.info("Analyzing opt-in page...");
          try {
            const { error: analysisError } = await supabase.functions.invoke(
              "analyze-optin-page",
              {
                body: { competitor_id: newCompetitor.id },
              }
            );
            if (analysisError) {
              console.error("Opt-in page analysis error:", analysisError);
              toast.error("Failed to analyze opt-in page");
            } else {
              toast.success("Opt-in page analyzed successfully");
            }
          } catch (analysisError) {
            console.error("Opt-in page analysis error:", analysisError);
          }
        }
      }

      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving competitor:", error);
      toast.error("Failed to save competitor");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-w-2xl ${portalClass ?? ""}`}>
        <DialogHeader>
          <DialogTitle>
            {competitor ? "Edit Competitor" : "Add New Competitor"}
          </DialogTitle>
          <DialogDescription>
            Monitor a competitor's email marketing strategy
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Competitor Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Competitor A"
              required
            />
          </div>

          <div>
            <Label htmlFor="industry">Industry</Label>
            <Input
              id="industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g., Online Business, Marketing"
            />
          </div>

          <div>
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
            />
          </div>

          <div>
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any notes about this competitor..."
              rows={3}
            />
          </div>

          <div className="bg-muted p-4 rounded-lg space-y-2">
            <Label>Your Monitoring Email</Label>
            <div className="font-mono text-sm bg-background p-2 rounded">
              {monitoringEmail}
            </div>
            {!competitor && (
              <div className="text-sm text-muted-foreground space-y-1">
                <p>📝 Instructions:</p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                  <li>Use this email to sign up for their mailing list</li>
                  <li>Their emails will auto-forward here</li>
                  <li>We'll analyze everything automatically</li>
                </ol>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : competitor ? "Update" : "Add Competitor"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
