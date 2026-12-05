import { BusinessProject } from "@/pages/ContentCalendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import { useV2PortalClass } from "@/hooks/v2-theme";

interface ProjectSelectorProps {
  projects: BusinessProject[];
  selectedProject: BusinessProject | null;
  onSelectProject: (project: BusinessProject) => void;
  onEditProject: (project: BusinessProject) => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectSelector = ({
  projects,
  selectedProject,
  onSelectProject,
  onEditProject,
  onDeleteProject,
}: ProjectSelectorProps) => {
  const portalClass = useV2PortalClass();

  return (
    <div className="flex items-center gap-2">
      <Select
        value={selectedProject?.id || ""}
        onValueChange={(value) => {
          const project = projects.find(p => p.id === value);
          if (project) onSelectProject(project);
        }}
      >
        <SelectTrigger className="flex-1">
          <SelectValue placeholder="Select a project..." />
        </SelectTrigger>
        <SelectContent className={portalClass}>
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id}>
              {project.projectName} - {project.businessName} ({project.platform})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {selectedProject && (
        <>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onEditProject(selectedProject)}
            title="Edit project"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onDeleteProject(selectedProject.id)}
            title="Delete project"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </>
      )}
    </div>
  );
};