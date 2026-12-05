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
import { toast } from "sonner";
import { useV2PortalClass } from "@/hooks/v2-theme";

interface Competitor {
  id: string;
  name: string;
  industry: string;
  website: string;
  monitoring_email: string;
}

interface EditCompetitorModalProps {
  competitor: Competitor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function EditCompetitorModal({
  competitor,
  open,
  onOpenChange,
  onSuccess,
}: EditCompetitorModalProps) {
  const portalClass = useV2PortalClass();
  const [name, setName] = useState(competitor.name);
  const [industry, setIndustry] = useState(competitor.industry || "");
  const [website, setWebsite] = useState(competitor.website || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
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

      toast.success("Competitor updated successfully");
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("Error updating competitor:", error);
      toast.error("Failed to update competitor");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={portalClass}>
        <DialogHeader>
          <DialogTitle>Edit Competitor</DialogTitle>
          <DialogDescription>
            Update competitor information. The monitoring email cannot be changed.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Competitor name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="industry">Industry</Label>
            <Input
              id="industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g., SaaS, E-commerce, Coaching"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
              type="url"
            />
          </div>

          <div className="space-y-2">
            <Label>Monitoring Email</Label>
            <Input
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
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
