import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { YouTubeScriptProject } from "@/pages/NewsJackingYouTube";

interface ProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (project: Partial<YouTubeScriptProject>) => void;
  editingProject: YouTubeScriptProject | null;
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
}: ProjectModalProps) => {
  const { user } = useAuth();
  const [projectName, setProjectName] = useState("");
  const [niche, setNiche] = useState("");
  const [brandVoiceId, setBrandVoiceId] = useState<string>("");
  const [brandVoices, setBrandVoices] = useState<BrandVoice[]>([]);

  useEffect(() => {
    if (user) {
      loadBrandVoices();
    }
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

  const handleSave = () => {
    if (!projectName.trim() || !niche.trim()) return;
    
    onSave({
      projectName: projectName.trim(),
      niche: niche.trim(),
      brandVoiceId: brandVoiceId || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {editingProject ? "Edit Project" : "Create News Jacking Project"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="projectName">Project Name</Label>
            <Input
              id="projectName"
              placeholder="e.g., Tech News Commentary"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="niche">Your Niche / Topic</Label>
            <Input
              id="niche"
              placeholder="e.g., AI & Technology, Personal Finance, Fitness"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              This helps find relevant news and connect stories to your expertise
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="brandVoice">Brand Voice (Optional)</Label>
            <Select value={brandVoiceId || "none"} onValueChange={(val) => setBrandVoiceId(val === "none" ? "" : val)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a brand voice" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No brand voice</SelectItem>
                {brandVoices.map((voice) => (
                  <SelectItem key={voice.id} value={voice.id}>
                    <div className="flex items-center gap-2">
                      <span>{voice.name}</span>
                      {voice.completion_percentage === 100 && (
                        <span className="text-xs bg-green-500/20 text-green-500 px-1.5 py-0.5 rounded">
                          Complete
                        </span>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Scripts will be written in your brand voice for consistency
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!projectName.trim() || !niche.trim()}
            className="bg-red-500 hover:bg-red-600"
          >
            {editingProject ? "Update" : "Create Project"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
