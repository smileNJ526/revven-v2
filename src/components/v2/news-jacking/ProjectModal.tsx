import { useState, useEffect } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import type { YouTubeScriptProject } from "./types";

interface ProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (project: Partial<YouTubeScriptProject>) => void;
  editingProject: YouTubeScriptProject | null;
  isDark: boolean;
}

interface BrandVoice {
  id: string;
  name: string;
  completion_percentage: number;
}

export const ProjectModal = ({
  open,
  onOpenChange,
  onSave,
  editingProject,
  isDark,
}: ProjectModalProps) => {
  const { user } = useAuth();
  const [projectName, setProjectName] = useState("");
  const [niche, setNiche] = useState("");
  const [brandVoiceId, setBrandVoiceId] = useState<string>("");
  const [brandVoices, setBrandVoices] = useState<BrandVoice[]>([]);

  useEffect(() => {
    if (user) loadBrandVoices();
  }, [user]);

  useEffect(() => {
    if (editingProject) {
      setProjectName(editingProject.projectName);
      setNiche(editingProject.niche);
      setBrandVoiceId(editingProject.brandVoiceId || "");
    } else {
      setProjectName("");
      setNiche("");
      setBrandVoiceId("");
    }
  }, [editingProject, open]);

  const loadBrandVoices = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("brand_voices")
      .select("id, name, completion_percentage")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setBrandVoices(data);
    }
  };

  const canSave = projectName.trim().length > 0 && niche.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    onSave({
      projectName: projectName.trim(),
      niche: niche.trim(),
      brandVoiceId: brandVoiceId || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("v2-theme sm:max-w-[520px]", isDark && "dark")}>
        <DialogHeader>
          <DialogTitle>
            {editingProject ? "Edit project" : "Create news-jacking project"}
          </DialogTitle>
          <DialogDescription>
            Name your project and set a niche. We use it to find relevant news and
            keep every script on-topic.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="projectName">Project name</Label>
            <Input
              id="projectName"
              placeholder="e.g. Tech News Commentary"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="niche">Your niche or topic</Label>
            <Input
              id="niche"
              placeholder="e.g. AI and technology, personal finance, fitness"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              This helps us find relevant news and connect stories to your expertise.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="brandVoice">Brand voice (optional)</Label>
            <Select
              value={brandVoiceId || "none"}
              onValueChange={(val) => setBrandVoiceId(val === "none" ? "" : val)}
            >
              <SelectTrigger id="brandVoice">
                <SelectValue placeholder="Select a brand voice" />
              </SelectTrigger>
              <SelectContent className={cn("v2-theme", isDark && "dark")}>
                <SelectItem value="none">No brand voice</SelectItem>
                {brandVoices.map((voice) => (
                  <SelectItem key={voice.id} value={voice.id}>
                    <div className="flex items-center gap-2">
                      <span>{voice.name}</span>
                      {voice.completion_percentage === 100 && (
                        <span className="rounded bg-primary/15 px-1.5 py-0.5 text-xs text-primary">
                          Complete
                        </span>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Scripts are written in your brand voice for a consistent style.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!canSave}>
            {editingProject ? "Save changes" : "Create project"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
