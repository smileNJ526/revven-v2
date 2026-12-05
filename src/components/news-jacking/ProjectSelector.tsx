import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import { YouTubeScriptProject } from "@/pages/NewsJackingYouTube";

interface ProjectSelectorProps {
  projects: YouTubeScriptProject[];
  selectedProject: YouTubeScriptProject | null;
  onSelectProject: (project: YouTubeScriptProject) => void;
  onEditProject: (project: YouTubeScriptProject) => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectSelector = ({
  projects,
  selectedProject,
  onSelectProject,
  onEditProject,
  onDeleteProject,
}: ProjectSelectorProps) => {
  return (
    <div className="flex items-center gap-2">
      <Select
        value={selectedProject?.id || ""}
        onValueChange={(value) => {
          const project = projects.find((p) => p.id === value);
          if (project) onSelectProject(project);
        }}
      >
        <SelectTrigger className="w-[280px]">
          <SelectValue placeholder="Select a project" />
        </SelectTrigger>
        <SelectContent>
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id}>
              <div className="flex flex-col">
                <span>{project.projectName}</span>
                <span className="text-xs text-muted-foreground">{project.niche}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {selectedProject && (
        <>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onEditProject(selectedProject)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDeleteProject(selectedProject.id)}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </>
      )}
    </div>
  );
};
