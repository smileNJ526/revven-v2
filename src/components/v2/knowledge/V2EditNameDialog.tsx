import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 port of src/components/kb/EditNameDialog.tsx.
 * Same behavior: trims name, blocks empty, saves via onSave, closes on success.
 * DialogContent re-themed for the portaled v2 shell via useV2Shell().
 */
interface V2EditNameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentName: string;
  onSave: (newName: string) => Promise<void>;
  title: string;
}

export function V2EditNameDialog({
  open,
  onOpenChange,
  currentName,
  onSave,
  title,
}: V2EditNameDialogProps) {
  const { isDark, scale } = useV2Shell();
  const [name, setName] = useState(currentName);
  const [saving, setSaving] = useState(false);

  // Keep field in sync when a different KB is opened.
  useEffect(() => {
    if (open) setName(currentName);
  }, [open, currentName]);

  const handleSave = async () => {
    if (!name.trim()) return;

    setSaving(true);
    try {
      await onSave(name.trim());
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving name:", error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("v2-theme sm:max-w-md", isDark && "dark")}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="v2-edit-kb-name">Name</Label>
            <Input
              id="v2-edit-kb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSave();
                }
              }}
              placeholder="Enter name"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !name.trim()}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                Saving...
              </>
            ) : (
              "Save"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
