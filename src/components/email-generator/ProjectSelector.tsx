import { EmailProject } from "@/pages/EmailGenerator";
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
  return (
    <div className="flex gap-2 items-center w-full">
      <Select
        value={selectedProject?.id}
        onValueChange={(value) => {
          const project = projects.find((p) => p.id === value);
          if (project) onSelectProject(project);
        }}
      >
        <SelectTrigger className="flex-1 h-11">
          <SelectValue placeholder="Select an email project..." />
        </SelectTrigger>
        <SelectContent>
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id}>
              {project.projectName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {selectedProject && (
        <div className="flex gap-2 shrink-0">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onEditProject(selectedProject)}
            className="h-11 w-11"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="icon" className="h-11 w-11">
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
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
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
