import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { NewsletterProject } from "@/pages/NewsletterGenerator";
import { supabase } from "@/integrations/supabase/client";
import { Database } from "lucide-react";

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
    if (!formData.projectName.trim()) newErrors.projectName = "Project name is required";
    if (!formData.newsletterName.trim()) newErrors.newsletterName = "Newsletter name is required";
    if (!formData.industry.trim()) newErrors.industry = "Industry/Topic is required";
    if (!formData.targetAudience.trim()) newErrors.targetAudience = "Target audience is required";
    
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editingProject ? "Edit Project" : "New Newsletter Project"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="projectName">Project Name *</Label>
            <Input
              id="projectName"
              value={formData.projectName}
              onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
              placeholder="e.g., Weekly Tech Digest"
            />
            {errors.projectName && <p className="text-sm text-destructive mt-1">{errors.projectName}</p>}
          </div>

          <div>
            <Label htmlFor="newsletterName">Newsletter Name *</Label>
            <Input
              id="newsletterName"
              value={formData.newsletterName}
              onChange={(e) => setFormData({ ...formData, newsletterName: e.target.value })}
              placeholder="e.g., The AI Insider"
            />
            {errors.newsletterName && <p className="text-sm text-destructive mt-1">{errors.newsletterName}</p>}
          </div>

          <div>
            <Label htmlFor="industry">Industry/Topic *</Label>
            <Input
              id="industry"
              value={formData.industry}
              onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
              placeholder="e.g., Artificial Intelligence, Digital Marketing, Fintech"
            />
            {errors.industry && <p className="text-sm text-destructive mt-1">{errors.industry}</p>}
          </div>

          <div>
            <Label htmlFor="targetAudience">Target Audience *</Label>
            <Textarea
              id="targetAudience"
              value={formData.targetAudience}
              onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
              placeholder="e.g., Tech executives, Small business owners, Marketing professionals"
              rows={3}
            />
            {errors.targetAudience && <p className="text-sm text-destructive mt-1">{errors.targetAudience}</p>}
          </div>

          <div>
            <Label htmlFor="tone">Newsletter Tone</Label>
            <Select value={formData.tone} onValueChange={(value) => setFormData({ ...formData, tone: value as NewsletterProject["tone"] })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[9999] bg-popover">
                <SelectItem value="Professional">Professional</SelectItem>
                <SelectItem value="Casual">Casual</SelectItem>
                <SelectItem value="Witty">Witty</SelectItem>
                <SelectItem value="Educational">Educational</SelectItem>
                <SelectItem value="Inspirational">Inspirational</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Default # of Articles: {formData.defaultArticles}</Label>
            <Slider
              value={[formData.defaultArticles]}
              onValueChange={([value]) => setFormData({ ...formData, defaultArticles: value })}
              min={3}
              max={10}
              step={1}
              className="mt-2"
            />
          </div>

          <div>
            <Label htmlFor="dateRange">Default Date Range</Label>
            <Select value={formData.defaultDateRange} onValueChange={(value) => setFormData({ ...formData, defaultDateRange: value as NewsletterProject["defaultDateRange"] })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="z-[9999] bg-popover">
                <SelectItem value="Today">Today</SelectItem>
                <SelectItem value="Last 3 Days">Last 3 Days</SelectItem>
                <SelectItem value="Last Week">Last Week</SelectItem>
                <SelectItem value="Last Month">Last Month</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="brandContext">Company/Brand Context (Optional)</Label>
            <Textarea
              id="brandContext"
              value={formData.brandContext}
              onChange={(e) => setFormData({ ...formData, brandContext: e.target.value })}
              placeholder="e.g., We're a B2B SaaS helping startups scale"
              rows={3}
            />
          </div>

          <div className="space-y-4 pt-4 border-t">
            <div className="flex items-start gap-2">
              <Database className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div className="flex-1">
                <Label className="text-lg font-semibold">Knowledge Base (Optional)</Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Select a knowledge base to include brand voice and documents. Completed brand voices are automatically available as knowledge bases.
                </p>
              </div>
            </div>

            <div>
              <Label htmlFor="kbId">Select Knowledge Base</Label>
              <Select
                value={formData.kbId || "none"}
                onValueChange={(value) => setFormData({ ...formData, kbId: value === "none" ? "" : value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No knowledge base selected" />
                </SelectTrigger>
                <SelectContent className="z-[9999] bg-popover">
                  <SelectItem value="none">No knowledge base</SelectItem>
                  {knowledgeBases.map((kb) => (
                    <SelectItem key={kb.id} value={kb.id}>
                      {kb.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {knowledgeBases.length === 0 && (
                <p className="text-xs text-muted-foreground mt-2">
                  No knowledge bases available. <a href="/knowledge-bases" className="text-primary hover:underline">Create one first</a> or <a href="/brand-voice-creator" className="text-primary hover:underline">complete a brand voice</a>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            {editingProject ? "Save Changes" : "Create Project"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
