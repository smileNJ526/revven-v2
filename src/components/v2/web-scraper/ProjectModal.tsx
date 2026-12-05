import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  DEFAULT_ANALYSIS_INSTRUCTIONS,
  FORMAT_OPTIONS,
  type ScrapeFormat,
  type ScraperProject,
} from "./types";

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (project: ScraperProject) => void;
  project?: ScraperProject;
  isDark: boolean;
}

const emptyForm: Partial<ScraperProject> = {
  projectName: "",
  defaultFormat: "Markdown",
  extractMainContent: true,
  includeScreenshots: false,
  textOnly: false,
  savedUrls: [],
  aiAnalysisEnabled: false,
  analysisInstructions: DEFAULT_ANALYSIS_INSTRUCTIONS,
};

export function ProjectModal({
  open,
  onClose,
  onSave,
  project,
  isDark,
}: ProjectModalProps) {
  const [formData, setFormData] = useState<Partial<ScraperProject>>(emptyForm);
  const [urlsText, setUrlsText] = useState("");

  useEffect(() => {
    if (project) {
      setFormData(project);
      setUrlsText(project.savedUrls.join("\n"));
    } else {
      setFormData(emptyForm);
      setUrlsText("");
    }
  }, [project, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.projectName?.trim()) return;

    const urls = urlsText
      .split("\n")
      .map((url) => url.trim())
      .filter((url) => url.length > 0);

    const projectData: ScraperProject = {
      id: project?.id || crypto.randomUUID(),
      projectName: formData.projectName,
      defaultFormat: formData.defaultFormat || "Markdown",
      extractMainContent: formData.extractMainContent ?? true,
      includeScreenshots: formData.includeScreenshots ?? false,
      textOnly: formData.textOnly ?? false,
      savedUrls: urls,
      aiAnalysisEnabled: formData.aiAnalysisEnabled ?? false,
      analysisInstructions:
        formData.analysisInstructions || DEFAULT_ANALYSIS_INSTRUCTIONS,
      createdAt: project?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(projectData);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className={cn(
          "v2-theme max-h-[90vh] max-w-2xl overflow-y-auto",
          isDark && "dark",
        )}
      >
        <DialogHeader>
          <DialogTitle>
            {project ? "Edit project" : "New project"}
          </DialogTitle>
          <DialogDescription>
            A project saves your scrape settings and favorite URLs so you can
            reuse them in one click.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-1">
          <div className="space-y-2">
            <Label htmlFor="projectName">
              Project name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="projectName"
              value={formData.projectName}
              onChange={(e) =>
                setFormData({ ...formData, projectName: e.target.value })
              }
              placeholder="e.g. Competitor research"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="defaultFormat">Output format</Label>
            <Select
              value={formData.defaultFormat}
              onValueChange={(value: ScrapeFormat) =>
                setFormData({ ...formData, defaultFormat: value })
              }
            >
              <SelectTrigger id="defaultFormat">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={cn("v2-theme", isDark && "dark")}>
                {FORMAT_OPTIONS.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="extractMainContent">Main content only</Label>
                <p className="text-xs text-muted-foreground">
                  Strip nav, ads, and footers.
                </p>
              </div>
              <Switch
                id="extractMainContent"
                checked={formData.extractMainContent}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, extractMainContent: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="includeScreenshots">Include screenshot</Label>
                <p className="text-xs text-muted-foreground">
                  Capture a full-page image.
                </p>
              </div>
              <Switch
                id="includeScreenshots"
                checked={formData.includeScreenshots}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, includeScreenshots: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="textOnly">Text only</Label>
                <p className="text-xs text-muted-foreground">
                  Exclude images from the markdown.
                </p>
              </div>
              <Switch
                id="textOnly"
                checked={formData.textOnly}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, textOnly: checked })
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="savedUrls">Saved URLs</Label>
            <Textarea
              id="savedUrls"
              value={urlsText}
              onChange={(e) => setUrlsText(e.target.value)}
              placeholder={
                "https://competitor1.com/pricing\nhttps://competitor2.com/features"
              }
              rows={4}
            />
            <p className="text-xs text-muted-foreground">
              Optional, one per line. These show up as quick-select buttons.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="aiAnalysisEnabled">AI analysis</Label>
                <p className="text-xs text-muted-foreground">
                  Summarize scraped pages automatically.
                </p>
              </div>
              <Switch
                id="aiAnalysisEnabled"
                checked={formData.aiAnalysisEnabled}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, aiAnalysisEnabled: checked })
                }
              />
            </div>

            {formData.aiAnalysisEnabled && (
              <div className="space-y-2">
                <Label htmlFor="analysisInstructions">
                  Analysis instructions
                </Label>
                <Textarea
                  id="analysisInstructions"
                  value={formData.analysisInstructions}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      analysisInstructions: e.target.value,
                    })
                  }
                  placeholder="Extract key takeaways, summarize main points, find pricing information..."
                  rows={3}
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save project</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
