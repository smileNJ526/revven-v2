import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of EditCompetitorModal. Same update mutation on `competitors`
 * (name/industry/website; monitoring email is read-only). Restyled to v2 tokens.
 */

interface Competitor {
  id: string;
  name: string;
  industry: string;
  website: string;
  monitoring_email: string;
}

interface V2EditCompetitorModalProps {
  competitor: Competitor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function V2EditCompetitorModal({
  competitor,
  open,
  onOpenChange,
  onSuccess,
}: V2EditCompetitorModalProps) {
  const { isDark, scale } = useV2Shell();
  const [name, setName] = useState(competitor.name);
  const [industry, setIndustry] = useState(competitor.industry || "");
  const [website, setWebsite] = useState(competitor.website || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      v2Toast.error({ title: "Name is required" });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from("competitors")
        .update({
          name: name.trim(),
          industry: industry.trim() || null,
          website: website.trim() || null,
        })
        .eq("id", competitor.id);

      if (error) throw error;

      v2Toast.success({ title: "Competitor updated successfully" });
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("Error updating competitor:", error);
      v2Toast.error({ title: "Failed to update competitor" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("v2-theme", isDark && "dark")}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>Edit Competitor</DialogTitle>
          <DialogDescription>
            Update competitor information. The monitoring email cannot be
            changed.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="v2-edit-name">Name *</Label>
            <Input
              id="v2-edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Competitor name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="v2-edit-industry">Industry</Label>
            <Input
              id="v2-edit-industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g., SaaS, E-commerce, Coaching"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="v2-edit-website">Website</Label>
            <Input
              id="v2-edit-website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
              type="url"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="v2-edit-monitoring">Monitoring Email</Label>
            <Input
              id="v2-edit-monitoring"
              value={competitor.monitoring_email}
              disabled
              className="bg-muted"
            />
            <p className="text-xs text-muted-foreground">
              Monitoring email cannot be changed
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
