import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Download,
  FileText,
  BookOpen,
  FileType,
  File,
  Save,
  Edit,
  Check,
  X,
  Languages,
  Link,
  Copy,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EbookProject } from "./types";

/**
 * v2 port of src/components/ebook/ExportOptions.tsx.
 * Same edge fns / payloads reused verbatim:
 *  - export via direct fetch to export-ebook-{pdf,docx,epub}/export-ebook
 *    ({ bookId, format }) -> blob download,
 *  - save-to-library via ebook_projects insert/update (status "completed"),
 *  - share link via ebook_projects share_slug + allow_download,
 *  - translate-ebook ({ bookId, targetLanguage }).
 * Deviations (documented): the share URL and the post-translate redirect now
 * point at the /v2 routes (/v2/shared-book/<slug>, /v2/ebook-generator) so the
 * v2 flow never dead-ends into v1. useToast -> v2Toast; Select portal re-themed.
 */

interface V2ExportOptionsProps {
  project: EbookProject;
  onBack: () => void;
  onUpdate?: (updates: Partial<EbookProject>) => void;
  portalClass: string;
}

type ExportFormat = "text" | "epub" | "pdf" | "docx";

export const V2ExportOptions = ({
  project,
  onBack,
  onUpdate,
  portalClass,
}: V2ExportOptionsProps) => {
  const { user, session } = useAuth();
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [editingCta, setEditingCta] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [ctaText, setCtaText] = useState(project.ctaText || "");
  const [ctaUrl, setCtaUrl] = useState(project.ctaUrl || "");
  const [shareSlug, setShareSlug] = useState(project.shareSlug || "");
  const [publishing, setPublishing] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const normalizeSlug = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80);

  const defaultSlug = () =>
    normalizeSlug(project.title || "ebook") || `ebook-${Date.now()}`;

  const getShareUrl = (slug: string) =>
    `${window.location.origin}/v2/shared-book/${slug}`;

  const ensureSavedBook = async () => {
    let bookId = project.id;

    if (!bookId) {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");

      const { data: savedProject, error: saveError } = await supabase
        .from("ebook_projects")
        .insert({
          user_id: userData.user.id,
          title: project.title!,
          author_name: project.authorName,
          topic: project.topic,
          target_audience: project.targetAudience,
          tone: project.tone,
          cta_enabled: project.ctaEnabled,
          cta_text: project.ctaText,
          cta_url: project.ctaUrl,
          table_of_contents: project.tableOfContents,
          chapters: project.chapters,
          book_cover_url: project.bookCoverUrl,
          status: "completed",
        })
        .select()
        .single();

      if (saveError) throw saveError;
      bookId = savedProject.id;
      onUpdate?.({ id: savedProject.id });
    }

    return bookId;
  };

  const languages = [
    { code: "Spanish", name: "Spanish (Español)" },
    { code: "French", name: "French (Français)" },
    { code: "German", name: "German (Deutsch)" },
    { code: "Italian", name: "Italian (Italiano)" },
    { code: "Portuguese", name: "Portuguese (Português)" },
    { code: "Chinese", name: "Chinese (中文)" },
    { code: "Japanese", name: "Japanese (日本語)" },
    { code: "Korean", name: "Korean (한국어)" },
    { code: "Arabic", name: "Arabic (العربية)" },
    { code: "Russian", name: "Russian (Русский)" },
    { code: "Hindi", name: "Hindi (हिन्दी)" },
    { code: "Dutch", name: "Dutch (Nederlands)" },
  ];

  const handleExport = async (format: ExportFormat) => {
    setExportingFormat(format);
    try {
      const bookId = await ensureSavedBook();

      if (!session?.access_token) throw new Error("Not authenticated");

      const functionName =
        format === "pdf"
          ? "export-ebook-pdf"
          : format === "docx"
            ? "export-ebook-docx"
            : format === "epub"
              ? "export-ebook-epub"
              : "export-ebook"; // fallback for txt

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${functionName}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            bookId,
            format,
          }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Export failed with status ${response.status}`,
        );
      }

      const blob = await response.blob();
      console.log(`Export ${format}: blob size ${blob.size}, type ${blob.type}`);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      const extension =
        format === "epub"
          ? ".epub"
          : format === "pdf"
            ? ".pdf"
            : format === "docx"
              ? ".docx"
              : ".txt";
      a.download = `${project.title?.replace(/[^a-z0-9]/gi, "_").toLowerCase()}${extension}`;
      document.body.appendChild(a);

      // Trigger download
      a.click();

      // Cleanup after a delay to ensure download starts
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }, 100);

      v2Toast({
        title: "Export Successful",
        description: `Your book has been exported as ${format === "epub" ? "an EPUB" : format === "pdf" ? "a PDF" : format === "docx" ? "a DOCX" : "a text"} file`,
      });
    } catch (error: any) {
      console.error("Export error:", error);
      v2Toast.error({
        title: "Export Failed",
        description: error.message || "Failed to export book. Please try again.",
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const copyToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through to legacy fallback
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handlePublishShareLink = async () => {
    setPublishing(true);
    let desiredSlug = "";
    try {
      const bookId = await ensureSavedBook();
      desiredSlug = normalizeSlug(
        shareSlug || project.shareSlug || defaultSlug(),
      );

      if (!desiredSlug) {
        throw new Error("Please enter a valid custom link ending.");
      }

      const { data: existing } = await supabase
        .from("ebook_projects")
        .select("id")
        .eq("share_slug", desiredSlug)
        .maybeSingle();

      if (existing && existing.id !== bookId) {
        throw new Error("That custom link is already taken. Please choose another.");
      }

      const { error } = await supabase
        .from("ebook_projects")
        .update({ share_slug: desiredSlug, allow_download: true })
        .eq("id", bookId);

      if (error) throw error;

      setShareSlug(desiredSlug);
      onUpdate?.({ shareSlug: desiredSlug });
    } catch (error: any) {
      v2Toast.error({
        title: "Could not create share link",
        description: error.message || "Please try again.",
      });
      setPublishing(false);
      return;
    }

    // Share link is saved. Clipboard copy is best-effort and must not fail the flow.
    const copied = await copyToClipboard(getShareUrl(desiredSlug));
    if (copied) {
      setCopiedShareLink(true);
      setTimeout(() => setCopiedShareLink(false), 2000);
      v2Toast({
        title: "Share link copied",
        description: "Use this permanent link on your website or sales checkout.",
      });
    } else {
      v2Toast({
        title: "Share link created",
        description:
          "Copy it from the field below — your browser blocked automatic clipboard access.",
      });
    }
    setPublishing(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");

      if (project.id) {
        // Update existing project
        const { error: updateError } = await supabase
          .from("ebook_projects")
          .update({
            title: project.title!,
            author_name: project.authorName,
            topic: project.topic,
            target_audience: project.targetAudience,
            tone: project.tone,
            cta_enabled: project.ctaEnabled,
            cta_text: project.ctaText,
            cta_url: project.ctaUrl,
            table_of_contents: project.tableOfContents,
            chapters: project.chapters,
            book_cover_url: project.bookCoverUrl,
            status: "completed",
            updated_at: new Date().toISOString(),
          })
          .eq("id", project.id);

        if (updateError) throw updateError;
      } else {
        // Insert new project
        const { error: insertError } = await supabase
          .from("ebook_projects")
          .insert({
            user_id: userData.user.id,
            title: project.title!,
            author_name: project.authorName,
            topic: project.topic,
            target_audience: project.targetAudience,
            tone: project.tone,
            cta_enabled: project.ctaEnabled,
            cta_text: project.ctaText,
            cta_url: project.ctaUrl,
            table_of_contents: project.tableOfContents,
            chapters: project.chapters,
            book_cover_url: project.bookCoverUrl,
            status: "completed",
          });

        if (insertError) throw insertError;
      }

      v2Toast({
        title: "Saved to Library",
        description: "Your ebook has been saved successfully",
      });
    } catch (error: any) {
      v2Toast.error({
        title: "Save Failed",
        description: error.message || "Failed to save book",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTranslate = async () => {
    if (!selectedLanguage) {
      v2Toast.error({
        title: "Select Language",
        description: "Please select a target language for translation",
      });
      return;
    }

    setTranslating(true);
    try {
      if (!session?.access_token || !user) throw new Error("Not authenticated");

      let bookId = project.id;
      if (!bookId) {
        await handleSave();

        const { data: savedProject } = await supabase
          .from("ebook_projects")
          .select("id")
          .eq("user_id", user!.id)
          .eq("title", project.title)
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        bookId = savedProject?.id;
      }

      if (!bookId) {
        throw new Error("Failed to save project");
      }

      v2Toast({
        title: "Translation Started",
        description: "This may take a few minutes...",
      });

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/translate-ebook`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            bookId,
            targetLanguage: selectedLanguage,
          }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Translation failed");
      }

      const { newBookId, translatedTitle } = await response.json();

      v2Toast({
        title: "Translation Complete!",
        description: `Created: ${translatedTitle}`,
      });

      // Redirect to the new translated ebook (v2 route)
      window.location.href = `/v2/ebook-generator?project=${newBookId}`;
    } catch (error: any) {
      console.error("Translation error:", error);
      v2Toast.error({
        title: "Translation Failed",
        description:
          error.message || "Failed to translate book. Please try again.",
      });
    } finally {
      setTranslating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Export Your Book</CardTitle>
        <CardDescription>Choose your preferred format to download</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4 rounded-sm border border-primary/20 bg-primary/5 p-4">
          <div className="flex items-start gap-3">
            <div className="rounded-sm bg-primary/10 p-2">
              <Link className="h-5 w-5 text-primary" aria-hidden />
            </div>
            <div className="space-y-1">
              <h3 className="font-semibold">Permanent Ebook Link</h3>
              <p className="text-sm text-muted-foreground">
                Use this share link for customers. Download buttons below create
                local files only and blob links are temporary.
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <Label htmlFor="share-slug">Custom link ending</Label>
              <Input
                id="share-slug"
                value={shareSlug}
                onChange={(event) =>
                  setShareSlug(normalizeSlug(event.target.value))
                }
                placeholder={defaultSlug()}
              />
              <p className="break-all text-xs text-muted-foreground">
                {getShareUrl(shareSlug || defaultSlug())}
              </p>
            </div>
            <Button
              onClick={handlePublishShareLink}
              disabled={publishing}
              className="gap-2 self-end"
            >
              {copiedShareLink ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {publishing ? "Creating..." : copiedShareLink ? "Copied" : "Copy Link"}
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="border-2 border-primary/20">
            <CardContent className="p-6">
              <div className="flex flex-col gap-4">
                <div className="w-fit rounded-sm bg-primary/10 p-3">
                  <BookOpen className="h-8 w-8 text-primary" aria-hidden />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold">EPUB (.epub)</h3>
                  <p className="text-sm text-muted-foreground">
                    Industry-standard e-book format. Works with Kindle, Apple
                    Books, Google Play Books, and most e-readers.
                  </p>
                </div>
                <Button
                  onClick={() => handleExport("epub")}
                  disabled={exportingFormat !== null}
                  className="w-full gap-2"
                  size="lg"
                >
                  {exportingFormat === "epub" ? (
                    <>Exporting...</>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden />
                      Download EPUB
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-primary/20">
            <CardContent className="p-6">
              <div className="flex flex-col gap-4">
                <div className="w-fit rounded-sm bg-primary/10 p-3">
                  <FileType className="h-8 w-8 text-primary" aria-hidden />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold">PDF (.pdf)</h3>
                  <p className="text-sm text-muted-foreground">
                    Professional document format. Perfect for reading, printing,
                    and sharing.
                  </p>
                </div>
                <Button
                  onClick={() => handleExport("pdf")}
                  disabled={exportingFormat !== null}
                  className="w-full gap-2"
                  size="lg"
                >
                  {exportingFormat === "pdf" ? (
                    <>Exporting...</>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden />
                      Download PDF
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-primary/20">
            <CardContent className="p-6">
              <div className="flex flex-col gap-4">
                <div className="w-fit rounded-sm bg-primary/10 p-3">
                  <File className="h-8 w-8 text-primary" aria-hidden />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold">Word (.docx)</h3>
                  <p className="text-sm text-muted-foreground">
                    Editable Microsoft Word format. Great for further editing and
                    formatting.
                  </p>
                </div>
                <Button
                  onClick={() => handleExport("docx")}
                  disabled={exportingFormat !== null}
                  className="w-full gap-2"
                  size="lg"
                >
                  {exportingFormat === "docx" ? (
                    <>Exporting...</>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden />
                      Download DOCX
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-primary/20">
            <CardContent className="p-6">
              <div className="flex flex-col gap-4">
                <div className="w-fit rounded-sm bg-primary/10 p-3">
                  <FileText className="h-8 w-8 text-primary" aria-hidden />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold">Text File (.txt)</h3>
                  <p className="text-sm text-muted-foreground">
                    Universal plain text format. Perfect for further editing or
                    converting to other formats.
                  </p>
                </div>
                <Button
                  onClick={() => handleExport("text")}
                  disabled={exportingFormat !== null}
                  className="w-full gap-2"
                  size="lg"
                >
                  {exportingFormat === "text" ? (
                    <>Exporting...</>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden />
                      Download TXT
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="border-t pt-6">
          <h3 className="mb-4 font-semibold">Book Summary</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Title:</span>
              <span className="font-medium">{project.title}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Author:</span>
              <span className="font-medium">{project.authorName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Chapters:</span>
              <span className="font-medium">{project.chapters?.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Words:</span>
              <span className="font-medium">
                {project.chapters
                  ?.reduce((acc, ch) => acc + ch.content.split(" ").length, 0)
                  .toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {project.ctaEnabled && (
          <div className="border-t pt-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">Call-to-Action</h3>
              {!editingCta ? (
                <Button
                  onClick={() => setEditingCta(true)}
                  variant="outline"
                  size="sm"
                  className="gap-2"
                >
                  <Edit className="h-3 w-3" aria-hidden />
                  Edit CTA
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      if (onUpdate) {
                        onUpdate({ ctaText, ctaUrl });
                      }
                      setEditingCta(false);
                      v2Toast({
                        title: "CTA Updated",
                        description: "Your call-to-action has been updated",
                      });
                    }}
                    variant="default"
                    size="sm"
                    className="gap-2"
                  >
                    <Check className="h-3 w-3" aria-hidden />
                    Save
                  </Button>
                  <Button
                    onClick={() => {
                      setCtaText(project.ctaText || "");
                      setCtaUrl(project.ctaUrl || "");
                      setEditingCta(false);
                    }}
                    variant="outline"
                    size="sm"
                    className="gap-2"
                  >
                    <X className="h-3 w-3" aria-hidden />
                    Cancel
                  </Button>
                </div>
              )}
            </div>

            {editingCta ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="cta-text">CTA Text</Label>
                  <Input
                    id="cta-text"
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    placeholder="Enter your call-to-action text"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cta-url">Website URL</Label>
                  <Input
                    id="cta-url"
                    value={ctaUrl}
                    onChange={(e) => setCtaUrl(e.target.value)}
                    placeholder="https://yourwebsite.com"
                    type="url"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2 rounded-sm bg-muted/50 p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Text:</span>
                  <span className="font-medium">
                    {project.ctaText || "Not set"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">URL:</span>
                  <span className="break-all font-medium">
                    {project.ctaUrl || "Not set"}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="border-t pt-6">
          <h3 className="mb-4 flex items-center gap-2 font-semibold">
            <Languages className="h-5 w-5" aria-hidden />
            Translate to Another Language
          </h3>
          <p className="mb-4 text-sm text-muted-foreground">
            Create a translated version of your ebook in another language using AI
          </p>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="language">Select Target Language</Label>
              <Select
                value={selectedLanguage}
                onValueChange={setSelectedLanguage}
              >
                <SelectTrigger id="language">
                  <SelectValue placeholder="Choose a language..." />
                </SelectTrigger>
                <SelectContent className={portalClass}>
                  {languages.map((lang) => (
                    <SelectItem key={lang.code} value={lang.code}>
                      {lang.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleTranslate}
              disabled={translating || !selectedLanguage}
              className="w-full gap-2"
              size="lg"
            >
              <Languages className="h-4 w-4" aria-hidden />
              {translating ? "Translating..." : "Generate Translation"}
            </Button>
            {translating && (
              <p className="text-center text-sm text-muted-foreground">
                This may take a few minutes depending on the length of your
                book...
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-4">
          <Button
            onClick={handleSave}
            disabled={saving}
            variant="outline"
            className="flex-1 gap-2"
            size="lg"
          >
            <Save className="h-4 w-4" aria-hidden />
            {saving ? "Saving..." : "Save to Library"}
          </Button>
          <Button variant="outline" onClick={onBack} className="flex-1">
            Back to Preview
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
