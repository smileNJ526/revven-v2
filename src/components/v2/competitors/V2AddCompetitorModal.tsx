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
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of AddCompetitorModal. Same tables/mutations verbatim:
 *  - update competitors (name/industry/website/notes/updated_at) when editing
 *  - insert competitors + invoke analyze-optin-page edge fn when creating with a
 *    website. Monitoring email generated identically.
 * Restyled to v2 tokens; portal re-themed via useV2Shell(); v2Toast per callsite.
 */

interface Competitor {
  id: string;
  name: string;
  industry: string;
  website: string;
  monitoring_email: string;
  notes: string;
}

interface V2AddCompetitorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  competitor?: Competitor | null;
  onSuccess: () => void;
}

export function V2AddCompetitorModal({
  open,
  onOpenChange,
  competitor,
  onSuccess,
}: V2AddCompetitorModalProps) {
  const { user } = useAuth();
  const { isDark, scale } = useV2Shell();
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
    const slug =
      competitorName.toLowerCase().replace(/[^a-z0-9]/g, "") || "comp";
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
      v2Toast.error({ title: "Competitor name is required" });
      return;
    }

    setLoading(true);
    try {
      if (competitor) {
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
        v2Toast.success({ title: "Competitor updated" });
      } else {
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
        v2Toast.success({ title: "Competitor added" });

        if (website && newCompetitor) {
          v2Toast({ title: "Analyzing opt-in page…" });
          try {
            const { error: analysisError } = await supabase.functions.invoke(
              "analyze-optin-page",
              {
                body: { competitor_id: newCompetitor.id },
              },
            );
            if (analysisError) {
              console.error("Opt-in page analysis error:", analysisError);
              v2Toast.error({ title: "Failed to analyze opt-in page" });
            } else {
              v2Toast.success({ title: "Opt-in page analyzed successfully" });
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
      v2Toast.error({ title: "Failed to save competitor" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("max-w-2xl", "v2-theme", isDark && "dark")}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>
            {competitor ? "Edit Competitor" : "Add New Competitor"}
          </DialogTitle>
          <DialogDescription>
            Monitor a competitor's email marketing strategy
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="v2-competitor-name">Competitor Name *</Label>
            <Input
              id="v2-competitor-name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Competitor A"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="v2-competitor-industry">Industry</Label>
            <Input
              id="v2-competitor-industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g., Online Business, Marketing"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="v2-competitor-website">Website</Label>
            <Input
              id="v2-competitor-website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="v2-competitor-notes">Notes</Label>
            <Textarea
              id="v2-competitor-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any notes about this competitor..."
              rows={3}
            />
          </div>

          <div className="space-y-2 rounded-lg bg-muted p-4">
            <Label>Your Monitoring Email</Label>
            <div className="rounded bg-background p-2 font-mono text-sm">
              {monitoringEmail}
            </div>
            {!competitor && (
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>📝 Instructions:</p>
                <ol className="ml-2 list-inside list-decimal space-y-1">
                  <li>Use this email to sign up for their mailing list</li>
                  <li>Their emails will auto-forward here</li>
                  <li>We'll analyze everything automatically</li>
                </ol>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving…" : competitor ? "Update" : "Add Competitor"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
