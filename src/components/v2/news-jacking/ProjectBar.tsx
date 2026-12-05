import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Pencil, Trash2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { YouTubeScriptProject } from "./types";

interface ProjectBarProps {
  projects: YouTubeScriptProject[];
  selectedProject: YouTubeScriptProject | null;
  onSelectProject: (project: YouTubeScriptProject) => void;
  onNewProject: () => void;
  onEditProject: (project: YouTubeScriptProject) => void;
  onDeleteProject: (projectId: string) => void;
  isDark: boolean;
}

export const ProjectBar = ({
  projects,
  selectedProject,
  onSelectProject,
  onNewProject,
  onEditProject,
  onDeleteProject,
  isDark,
}: ProjectBarProps) => {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-1.5">
        <Select
          value={selectedProject?.id || ""}
          onValueChange={(value) => {
            const project = projects.find((p) => p.id === value);
            if (project) onSelectProject(project);
          }}
        >
          <SelectTrigger className="w-full sm:w-[280px]">
            <SelectValue placeholder="Select a project" />
          </SelectTrigger>
          <SelectContent className={cn("v2-theme", isDark && "dark")}>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                <div className="flex flex-col text-left">
                  <span className="font-medium">{project.projectName}</span>
                  <span className="text-xs text-muted-foreground">
                    {project.niche}
                  </span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {selectedProject && (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onEditProject(selectedProject)}
                  aria-label="Edit project"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className={cn("v2-theme", isDark && "dark")}>
                Edit project
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteOpen(true)}
                  aria-label="Delete project"
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className={cn("v2-theme", isDark && "dark")}>
                Delete project
              </TooltipContent>
            </Tooltip>
          </>
        )}
      </div>

      <Button onClick={onNewProject} className="w-full sm:w-auto">
        <Plus className="mr-2 h-4 w-4" />
        New project
      </Button>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className={cn("v2-theme", isDark && "dark")}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this project?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedProject
                ? `"${selectedProject.projectName}" and its saved script will be permanently removed. This cannot be undone.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (selectedProject) onDeleteProject(selectedProject.id);
                setDeleteOpen(false);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
