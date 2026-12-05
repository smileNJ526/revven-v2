import { VSLProject } from "@/pages/v2/VSLGenerator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useState } from "react";

interface ProjectSelectorProps {
  projects: VSLProject[];
  selectedProject: VSLProject | null;
  onSelectProject: (project: VSLProject) => void;
  onEditProject: (project: VSLProject) => void;
  onDeleteProject: (projectId: string) => void;
}

export function ProjectSelector({
  projects,
  selectedProject,
  onSelectProject,
  onEditProject,
  onDeleteProject,
}: ProjectSelectorProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  const formatProjectLabel = (project: VSLProject) => {
    return `${project.projectName} - ${project.productName} (${project.vslLength})`;
  };

  return (
    <div className="flex gap-2 items-center w-full">
      <Select
        value={selectedProject?.id}
        onValueChange={(value) => {
          const project = projects.find((p) => p.id === value);
          if (project) onSelectProject(project);
        }}
      >
        <SelectTrigger className="flex-1 min-w-0 h-9 bg-background border-border/60 hover:border-border transition-colors text-sm font-medium shadow-sm [&>span]:min-w-0 [&>span]:flex-1">
          {/* Render the trigger label ourselves so the closed control shows the
              project name rather than name + mode badge — the badge left the
              name roughly 60px and it truncated to "VSL …". The badge is still
              on every option in the list below. */}
          <SelectValue placeholder="Select a VSL project...">
            {selectedProject && (
              <span
                className="block truncate text-left"
                title={formatProjectLabel(selectedProject)}
              >
                {formatProjectLabel(selectedProject)}
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="v2-theme border-border/60 shadow-lg">
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id} className="text-sm font-medium">
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate" title={formatProjectLabel(project)}>
                  {formatProjectLabel(project)}
                </span>
                <span className={`shrink-0 text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-md ${
                  project.mode === 'advanced' 
                    ? 'bg-primary/10 text-primary border border-primary/20' 
                    : 'bg-muted text-muted-foreground border border-border/50'
                }`}>
                  {project.mode}
                </span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {selectedProject && (
        <div className="flex gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onEditProject(selectedProject)}
            className="h-9 w-9 text-muted-foreground hover:text-foreground"
            title="Edit Project"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          
          <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-destructive" title="Delete Project">
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="v2-theme border-border/60 shadow-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Project?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete "{selectedProject.projectName}" and its generated script. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => onDeleteProject(selectedProject.id)}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-medium"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
}
