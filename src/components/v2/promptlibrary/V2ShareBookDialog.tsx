import { useState } from "react";
import { Check, Copy, Download, Link as LinkIcon, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/ShareBookDialog.tsx (used by the v1 Library eBooks
 * tab). Behavior parity - same tables, slug normalization, uniqueness check,
 * toggle actions.
 *
 * Cross-links: v1 built `${origin}/shared-book/<slug>`. Retargeted to the
 * working v2 route `${origin}/v2/shared-book/<slug>` (verified in App.tsx).
 *
 * Restyle only: v1 use-toast (variant syntax) -> v2Toast. Portaled Radix
 * content re-themed via useV2Shell.
 */

type V2ShareBookDialogProps = {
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

export function V2ShareBookDialog({
  open,
  onOpenChange,
  project,
  onUpdated,
}: V2ShareBookDialogProps) {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const portalStyle = { zoom: scale };

  const [allowDownload, setAllowDownload] = useState(
    project.allow_download !== false,
  );
  const [isPublic, setIsPublic] = useState(project.is_public || false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customSlug, setCustomSlug] = useState(project.share_slug || "");

  const table =
    project.type === "ebook" ? "ebook_projects" : "coloring_book_projects";

  const normalizeSlug = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);

  const defaultSlug = () =>
    normalizeSlug(project.title) || `${project.type}-${Date.now()}`;

  const handleToggleDownload = async (checked: boolean) => {
    setAllowDownload(checked);
    const { error } = await supabase
      .from(table)
      .update({ allow_download: checked })
      .eq("id", project.id);
    if (error) {
      v2Toast.error({ title: "Error updating permission" });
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
      v2Toast.error({ title: "Error updating share status" });
      setIsPublic(!checked);
      return;
    }
    v2Toast.success({
      title: checked ? "\u2713 Shared to Community" : "\u2713 Removed from Community",
    });
    onUpdated();
  };

  const handleCopyLink = async () => {
    setSaving(true);
    try {
      const slug = normalizeSlug(
        customSlug || project.share_slug || defaultSlug(),
      );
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
        (existingEbook &&
          (project.type !== "ebook" || existingEbook.id !== project.id)) ||
        (existingColoringBook &&
          (project.type !== "coloring" ||
            existingColoringBook.id !== project.id));
      if (isTaken) throw new Error("That custom link is already taken");

      const { error } = await supabase
        .from(table)
        .update({ share_slug: slug })
        .eq("id", project.id);
      if (error) throw error;

      setCustomSlug(slug);
      onUpdated();
      const shareUrl = `${window.location.origin}/v2/shared-book/${slug}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      v2Toast.success({ title: "\u2713 Share link copied to clipboard!" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      v2Toast.error({ title: "Error generating share link" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-w-md", portalClass)} style={portalStyle}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LinkIcon className="h-5 w-5 text-primary" aria-hidden />
            Share "{project.title}"
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          {/* Copy Link */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Anyone with this permanent link can view this book. Downloaded file
              links that start with blob: are temporary.
            </p>
            <div className="space-y-2">
              <Label htmlFor="v2lib-custom-book-link" className="text-sm">
                Custom link ending
              </Label>
              <Input
                id="v2lib-custom-book-link"
                value={customSlug}
                onChange={(event) =>
                  setCustomSlug(normalizeSlug(event.target.value))
                }
                placeholder={defaultSlug()}
              />
              <p className="break-all text-xs text-muted-foreground">
                {window.location.origin}/v2/shared-book/
                {customSlug || defaultSlug()}
              </p>
            </div>
            <Button
              onClick={handleCopyLink}
              disabled={saving}
              className="w-full gap-2"
            >
              {copied ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copied ? "Copied!" : "Copy Share Link"}
            </Button>
          </div>

          {/* Permissions */}
          <div className="space-y-4 border-t border-border pt-4">
            <h4 className="text-sm font-semibold">Permissions</h4>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Download className="h-4 w-4 text-muted-foreground" aria-hidden />
                <Label
                  htmlFor="v2lib-allow-download"
                  className="cursor-pointer text-sm"
                >
                  Allow downloads
                </Label>
              </div>
              <Switch
                id="v2lib-allow-download"
                checked={allowDownload}
                onCheckedChange={handleToggleDownload}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Users className="h-4 w-4 text-muted-foreground" aria-hidden />
                <Label
                  htmlFor="v2lib-community-share"
                  className="cursor-pointer text-sm"
                >
                  Show in Community
                </Label>
              </div>
              <Switch
                id="v2lib-community-share"
                checked={isPublic}
                onCheckedChange={handleToggleCommunity}
              />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
