import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Copy, Check, Download, Users, Link } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

type ShareBookDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: {
    id: string;
    title: string;
    type: "ebook" | "coloring";
    share_slug?: string | null;
    allow_download?: boolean;
    is_public?: boolean;
  };
  onUpdated: () => void;
};

export const ShareBookDialog = ({ open, onOpenChange, project, onUpdated }: ShareBookDialogProps) => {
  const [allowDownload, setAllowDownload] = useState(project.allow_download !== false);
  const [isPublic, setIsPublic] = useState(project.is_public || false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customSlug, setCustomSlug] = useState(project.share_slug || "");

  const table = project.type === "ebook" ? "ebook_projects" : "coloring_book_projects";

  const normalizeSlug = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);

  const defaultSlug = () => normalizeSlug(project.title) || `${project.type}-${Date.now()}`;

  const handleToggleDownload = async (checked: boolean) => {
    setAllowDownload(checked);
    const { error } = await supabase
      .from(table)
      .update({ allow_download: checked })
      .eq("id", project.id);
    if (error) {
      toast({ title: "Error updating permission", variant: "destructive" });
      setAllowDownload(!checked);
      return;
    }
    onUpdated();
  };

  const handleToggleCommunity = async (checked: boolean) => {
    setIsPublic(checked);
    const { error } = await supabase
      .from(table)
      .update({ is_public: checked })
      .eq("id", project.id);
    if (error) {
      toast({ title: "Error updating share status", variant: "destructive" });
      setIsPublic(!checked);
      return;
    }
    toast({ title: checked ? "✓ Shared to Community" : "✓ Removed from Community" });
    onUpdated();
  };

  const handleCopyLink = async () => {
    setSaving(true);
    try {
      const slug = normalizeSlug(customSlug || project.share_slug || defaultSlug());
      if (!slug) throw new Error("Please enter a valid custom link ending");

      const { data: existingEbook } = await supabase
        .from("ebook_projects")
        .select("id")
        .eq("share_slug", slug)
        .maybeSingle();
      const { data: existingColoringBook } = await supabase
        .from("coloring_book_projects")
        .select("id")
        .eq("share_slug", slug)
        .maybeSingle();

      const isTaken =
        (existingEbook && (project.type !== "ebook" || existingEbook.id !== project.id)) ||
        (existingColoringBook && (project.type !== "coloring" || existingColoringBook.id !== project.id));
      if (isTaken) throw new Error("That custom link is already taken");

      const { error } = await supabase
        .from(table)
        .update({ share_slug: slug })
        .eq("id", project.id);
      if (error) throw error;

      setCustomSlug(slug);
      onUpdated();
      const shareUrl = `${window.location.origin}/shared-book/${slug}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: "✓ Share link copied to clipboard!" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Error generating share link", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link className="h-5 w-5 text-primary" />
            Share "{project.title}"
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          {/* Copy Link */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Anyone with this permanent link can view this book. Downloaded file links that start with blob: are temporary.
            </p>
            <div className="space-y-2">
              <Label htmlFor="custom-book-link" className="text-sm">
                Custom link ending
              </Label>
              <Input
                id="custom-book-link"
                value={customSlug}
                onChange={(event) => setCustomSlug(normalizeSlug(event.target.value))}
                placeholder={defaultSlug()}
              />
              <p className="text-xs text-muted-foreground break-all">
                {window.location.origin}/shared-book/{customSlug || defaultSlug()}
              </p>
            </div>
            <Button onClick={handleCopyLink} disabled={saving} className="w-full gap-2">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy Share Link"}
            </Button>
          </div>

          {/* Permissions */}
          <div className="space-y-4 border-t pt-4">
            <h4 className="text-sm font-semibold">Permissions</h4>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Download className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="allow-download" className="text-sm cursor-pointer">
                  Allow downloads
                </Label>
              </div>
              <Switch
                id="allow-download"
                checked={allowDownload}
                onCheckedChange={handleToggleDownload}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Users className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="community-share" className="text-sm cursor-pointer">
                  Show in Community
                </Label>
              </div>
              <Switch
                id="community-share"
                checked={isPublic}
                onCheckedChange={handleToggleCommunity}
              />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
