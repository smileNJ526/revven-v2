import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import { Plus, Pencil, Trash2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProjectModal } from "./ProjectModal";
import type { ScraperProject } from "./types";

interface ProjectBarProps {
  projects: ScraperProject[];
  selectedProject: ScraperProject | null;
  onSelectProject: (project: ScraperProject) => void;
  onSaveProject: (project: ScraperProject) => void;
  onDeleteProject: (projectId: string) => void;
  isDark: boolean;
}

export function ProjectBar({
  projects,
  selectedProject,
  onSelectProject,
  onSaveProject,
  onDeleteProject,
  isDark,
}: ProjectBarProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<
    ScraperProject | undefined
  >();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const handleNewProject = () => {
    setEditingProject(undefined);
    setModalOpen(true);
  };

  const handleEditProject = () => {
    if (selectedProject) {
      setEditingProject(selectedProject);
      setModalOpen(true);
    }
  };

  const handleDeleteConfirm = () => {
    if (selectedProject) {
      onDeleteProject(selectedProject.id);
      setDeleteDialogOpen(false);
    }
  };

  const modal = (
    <ProjectModal
      open={modalOpen}
      onClose={() => setModalOpen(false)}
      onSave={onSaveProject}
      project={editingProject}
      isDark={isDark}
    />
  );

  if (projects.length === 0) {
    return (
      <>
        <Button onClick={handleNewProject} size="lg">
          <Plus className="mr-2 h-4 w-4" /> Create your first project
        </Button>
        {modal}
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Select
            value={selectedProject?.id}
            onValueChange={(value) => {
              const project = projects.find((p) => p.id === value);
              if (project) onSelectProject(project);
            }}
          >
            <SelectTrigger className="h-10 bg-background shadow-sm">
              <SelectValue placeholder="Select a project" />
            </SelectTrigger>
            <SelectContent className={cn("v2-theme", isDark && "dark")}>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  <span className="flex items-center gap-2">
                    {project.projectName}
                    <span className="text-xs text-muted-foreground">
                      {project.defaultFormat}
                    </span>
                    {project.aiAnalysisEnabled && (
                      <Sparkles className="h-3 w-3 text-primary" />
                    )}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10 shrink-0 bg-background"
              onClick={handleEditProject}
              disabled={!selectedProject}
              aria-label="Edit project"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Edit project</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-10 w-10 shrink-0 bg-background hover:text-destructive"
              onClick={() => setDeleteDialogOpen(true)}
              disabled={!selectedProject}
              aria-label="Delete project"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Delete project</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              className="h-10 w-10 shrink-0"
              onClick={handleNewProject}
              aria-label="New project"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>New project</TooltipContent>
        </Tooltip>
      </div>

      {modal}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className={cn("v2-theme", isDark && "dark")}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {selectedProject?.projectName}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. It permanently deletes the scraper project
              and its saved URLs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
