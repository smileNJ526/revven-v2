import { Pencil, Trash2 } from "lucide-react";

import type { BusinessProject } from "@/pages/V2ContentCalendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

interface V2ProjectSelectorProps {
  projects: BusinessProject[];
  selectedProject: BusinessProject | null;
  onSelectProject: (project: BusinessProject) => void;
  onEditProject: (project: BusinessProject) => void;
  onDeleteProject: (projectId: string) => void;
  /** Re-theme class for the portaled Select content. */
  portalClass?: string;
}

/**
 * v2 port of src/components/content-calendar/ProjectSelector.tsx.
 * Restyle only — same selection/edit/delete callbacks.
 */
export const V2ProjectSelector = ({
  projects,
  selectedProject,
  onSelectProject,
  onEditProject,
  onDeleteProject,
  portalClass,
}: V2ProjectSelectorProps) => {
  return (
    <div className="flex items-center gap-2">
      <Select
        value={selectedProject?.id || ""}
        onValueChange={(value) => {
          const project = projects.find((p) => p.id === value);
          if (project) onSelectProject(project);
        }}
      >
        <SelectTrigger className="flex-1" aria-label="Select a project">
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
            aria-label="Edit project"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onDeleteProject(selectedProject.id)}
            title="Delete project"
            aria-label="Delete project"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </>
      )}
    </div>
  );
};
