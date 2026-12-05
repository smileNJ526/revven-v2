import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { NewsletterProject } from "@/pages/v2/NewsletterGenerator";
import { supabase } from "@/integrations/supabase/client";
import { Database, LayoutTemplate } from "lucide-react";

interface ProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (project: Omit<NewsletterProject, "id" | "createdAt" | "updatedAt">) => void;
  editingProject: NewsletterProject | null;
}

export const ProjectModal = ({ open, onOpenChange, onSave, editingProject }: ProjectModalProps) => {
  const [formData, setFormData] = useState({
    projectName: "",
    newsletterName: "",
    industry: "",
    targetAudience: "",
    tone: "Professional" as NewsletterProject["tone"],
    defaultArticles: 5,
    defaultDateRange: "Last Week" as NewsletterProject["defaultDateRange"],
    brandContext: "",
    kbId: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [knowledgeBases, setKnowledgeBases] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    if (open) {
      loadKnowledgeBases();
    }

    if (editingProject) {
      setFormData({
        projectName: editingProject.projectName,
        newsletterName: editingProject.newsletterName,
        industry: editingProject.industry,
        targetAudience: editingProject.targetAudience,
        tone: editingProject.tone,
        defaultArticles: editingProject.defaultArticles,
        defaultDateRange: editingProject.defaultDateRange,
        brandContext: editingProject.brandContext || "",
        kbId: editingProject.kbId || "",
      });
    } else {
      setFormData({
        projectName: "",
        newsletterName: "",
        industry: "",
        targetAudience: "",
        tone: "Professional",
        defaultArticles: 5,
        defaultDateRange: "Last Week",
        brandContext: "",
        kbId: "",
      });
    }
    setErrors({});
  }, [editingProject, open]);

  const loadKnowledgeBases = async () => {
    const { data } = await supabase
      .from("knowledge_bases")
      .select("id, name")
      .order("created_at", { ascending: false });
    setKnowledgeBases(data || []);
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.projectName.trim()) newErrors.projectName = "Required";
    if (!formData.newsletterName.trim()) newErrors.newsletterName = "Required";
    if (!formData.industry.trim()) newErrors.industry = "Required";
    if (!formData.targetAudience.trim()) newErrors.targetAudience = "Required";
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (validate()) {
      onSave(formData);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="v2-theme sm:max-w-[600px] max-h-[90vh] overflow-hidden flex flex-col p-0 gap-0 bg-background border-border shadow-lg rounded-xl">
        <DialogHeader className="p-6 pb-5 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border bg-muted/50">
              <LayoutTemplate className="w-5 h-5 text-foreground/80" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold tracking-tight">{editingProject ? "Project Settings" : "New Project"}</DialogTitle>
              <DialogDescription className="text-[13px] mt-0.5">
                Configure topic, audience, and tone.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 overflow-y-auto space-y-8 scrollbar-thin bg-card/30">
          <div className="space-y-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Basic Info</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label htmlFor="projectName" className="text-[13px] font-medium">Project Name <span className="text-destructive">*</span></Label>
                <Input
                  id="projectName"
                  value={formData.projectName}
                  onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                  placeholder="e.g., Weekly Tech Digest"
                  className={`h-9 text-[13px] shadow-sm ${errors.projectName ? "border-destructive focus-visible:ring-destructive" : ""}`}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="newsletterName" className="text-[13px] font-medium">Header Name <span className="text-destructive">*</span></Label>
                <Input
                  id="newsletterName"
                  value={formData.newsletterName}
                  onChange={(e) => setFormData({ ...formData, newsletterName: e.target.value })}
                  placeholder="e.g., The AI Insider"
                  className={`h-9 text-[13px] shadow-sm ${errors.newsletterName ? "border-destructive focus-visible:ring-destructive" : ""}`}
                />
              </div>
            </div>
          </div>

          <div className="space-y-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Content Strategy</h3>
            
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="industry" className="text-[13px] font-medium">Industry / Keywords <span className="text-destructive">*</span></Label>
                <Input
                  id="industry"
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  placeholder="e.g., Artificial Intelligence, Fintech"
                  className={`h-9 text-[13px] shadow-sm ${errors.industry ? "border-destructive focus-visible:ring-destructive" : ""}`}
                />
                <p className="text-xs text-muted-foreground/80">Default search term for finding news.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="targetAudience" className="text-[13px] font-medium">Target Audience <span className="text-destructive">*</span></Label>
                <Textarea
                  id="targetAudience"
                  value={formData.targetAudience}
                  onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                  placeholder="e.g., Busy tech executives who need high-level summaries"
                  rows={2}
                  className={`resize-none text-[13px] shadow-sm ${errors.targetAudience ? "border-destructive focus-visible:ring-destructive" : ""}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label htmlFor="tone" className="text-[13px] font-medium">Writing Tone</Label>
                <Select value={formData.tone} onValueChange={(value) => setFormData({ ...formData, tone: value as NewsletterProject["tone"] })}>
                  <SelectTrigger className="h-9 text-[13px] bg-background shadow-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="v2-theme z-[9999]">
                    <SelectItem value="Professional">Professional</SelectItem>
                    <SelectItem value="Casual">Casual</SelectItem>
                    <SelectItem value="Witty">Witty</SelectItem>
                    <SelectItem value="Educational">Educational</SelectItem>
                    <SelectItem value="Inspirational">Inspirational</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dateRange" className="text-[13px] font-medium">Default Timeframe</Label>
                <Select value={formData.defaultDateRange} onValueChange={(value) => setFormData({ ...formData, defaultDateRange: value as NewsletterProject["defaultDateRange"] })}>
                  <SelectTrigger className="h-9 text-[13px] bg-background shadow-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="v2-theme z-[9999]">
                    <SelectItem value="Today">Today</SelectItem>
                    <SelectItem value="Last 3 Days">Last 3 Days</SelectItem>
                    <SelectItem value="Last Week">Last Week</SelectItem>
                    <SelectItem value="Last Month">Last Month</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-4 bg-muted/40 p-4 rounded-lg border border-border/50">
              <div className="flex items-center justify-between">
                <Label className="text-[13px] font-medium">Default Article Count</Label>
                <span className="text-xs font-semibold bg-background px-2.5 py-0.5 rounded border border-border">{formData.defaultArticles}</span>
              </div>
              <Slider
                value={[formData.defaultArticles]}
                onValueChange={([value]) => setFormData({ ...formData, defaultArticles: value })}
                min={3}
                max={10}
                step={1}
                className="py-1"
              />
            </div>
          </div>

          <div className="space-y-5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Brand Intelligence</h3>
            
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="brandContext" className="text-[13px] font-medium">Brand Context <span className="text-muted-foreground font-normal">(Optional)</span></Label>
                <Textarea
                  id="brandContext"
                  value={formData.brandContext}
                  onChange={(e) => setFormData({ ...formData, brandContext: e.target.value })}
                  placeholder="e.g., We're a B2B SaaS helping startups scale. Emphasize growth."
                  rows={2}
                  className="resize-none text-[13px] shadow-sm"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 mb-1">
                  <Database className="h-3.5 w-3.5 text-muted-foreground" />
                  <Label htmlFor="kbId" className="text-[13px] font-medium">Knowledge Base <span className="text-muted-foreground font-normal">(Optional)</span></Label>
                </div>
                <Select
                  value={formData.kbId || "none"}
                  onValueChange={(value) => setFormData({ ...formData, kbId: value === "none" ? "" : value })}
                >
                  <SelectTrigger className="h-9 text-[13px] bg-background shadow-sm">
                    <SelectValue placeholder="No knowledge base selected" />
                  </SelectTrigger>
                  <SelectContent className="v2-theme z-[9999]">
                    <SelectItem value="none" className="text-muted-foreground italic">No knowledge base</SelectItem>
                    {knowledgeBases.map((kb) => (
                      <SelectItem key={kb.id} value={kb.id}>
                        {kb.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 p-5 border-t border-border bg-card shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-9 text-[13px]">
            Cancel
          </Button>
          <Button onClick={handleSave} className="h-9 text-[13px] min-w-[120px]">
            {editingProject ? "Save Settings" : "Create Project"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
