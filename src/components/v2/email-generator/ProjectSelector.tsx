import { EmailProject } from "@/pages/v2/EmailGenerator";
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
  projects: EmailProject[];
  selectedProject: EmailProject | null;
  onSelectProject: (project: EmailProject) => void;
  onEditProject: (project: EmailProject) => void;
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

  return (
    <div className="flex gap-2 items-center w-full">
      <Select
        value={selectedProject?.id}
        onValueChange={(value) => {
          const project = projects.find((p) => p.id === value);
          if (project) onSelectProject(project);
        }}
      >
        <SelectTrigger className="flex-1 h-9 bg-background border-border/60 hover:border-border transition-colors text-sm font-medium shadow-sm">
          <SelectValue placeholder="Select an email project..." />
        </SelectTrigger>
        <SelectContent className="v2-theme border-border/60 shadow-lg">
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id} className="text-sm font-medium">
              {project.projectName}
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
                  This will permanently delete "{selectedProject.projectName}" and all generated emails. This action cannot be undone.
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
