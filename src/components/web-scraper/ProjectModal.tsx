import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExternalLink } from "lucide-react";
import { ScraperProject } from "@/pages/WebScraper";

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (project: ScraperProject) => void;
  project?: ScraperProject;
}

export const ProjectModal = ({ open, onClose, onSave, project }: ProjectModalProps) => {
  const [formData, setFormData] = useState<Partial<ScraperProject>>({
    projectName: "",
    defaultFormat: "Markdown",
    extractMainContent: true,
    includeScreenshots: false,
    textOnly: false,
    savedUrls: [],
    aiAnalysisEnabled: false,
    analysisInstructions: "Provide a comprehensive summary with key takeaways and actionable insights.",
  });

  const [urlsText, setUrlsText] = useState("");

  useEffect(() => {
    if (project) {
      setFormData(project);
      setUrlsText(project.savedUrls.join("\n"));
    } else {
      setFormData({
        projectName: "",
        defaultFormat: "Markdown",
        extractMainContent: true,
        includeScreenshots: false,
        textOnly: false,
        savedUrls: [],
        aiAnalysisEnabled: false,
        analysisInstructions: "Provide a comprehensive summary with key takeaways and actionable insights.",
      });
      setUrlsText("");
    }
  }, [project, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.projectName?.trim()) {
      return;
    }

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
      analysisInstructions: formData.analysisInstructions || "Provide a comprehensive summary with key takeaways.",
      createdAt: project?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(projectData);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{project ? "Edit" : "New"} Scraper Project</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="projectName">Project Name *</Label>
            <Input
              id="projectName"
              value={formData.projectName}
              onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
              placeholder="Competitor Research"
              required
            />
          </div>

          <div>
            <Label htmlFor="defaultFormat">Default Output Format</Label>
            <Select
              value={formData.defaultFormat}
              onValueChange={(value: "Markdown" | "HTML" | "Both") =>
                setFormData({ ...formData, defaultFormat: value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[9999] pointer-events-auto">
                <SelectItem value="Markdown">Markdown</SelectItem>
                <SelectItem value="HTML">HTML</SelectItem>
                <SelectItem value="Both">Both</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="extractMainContent">Extract Main Content Only</Label>
            <Switch
              id="extractMainContent"
              checked={formData.extractMainContent}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, extractMainContent: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="includeScreenshots">Include Screenshots</Label>
            <Switch
              id="includeScreenshots"
              checked={formData.includeScreenshots}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, includeScreenshots: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="textOnly">Text Only (Exclude Images)</Label>
            <Switch
              id="textOnly"
              checked={formData.textOnly}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, textOnly: checked })
              }
            />
          </div>

          <div>
            <Label htmlFor="savedUrls">Saved URLs (optional, one per line)</Label>
            <Textarea
              id="savedUrls"
              value={urlsText}
              onChange={(e) => setUrlsText(e.target.value)}
              placeholder="https://competitor1.com/pricing&#10;https://competitor2.com/features"
              rows={4}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label htmlFor="aiAnalysisEnabled">AI Analysis Enabled</Label>
              <p className="text-sm text-muted-foreground">Use GPT-5 Mini to analyze content</p>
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
            <div>
              <Label htmlFor="analysisInstructions">Analysis Instructions (optional)</Label>
              <Textarea
                id="analysisInstructions"
                value={formData.analysisInstructions}
                onChange={(e) =>
                  setFormData({ ...formData, analysisInstructions: e.target.value })
                }
                placeholder="Extract key takeaways, summarize main points, find pricing information..."
                rows={3}
              />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save Project</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
