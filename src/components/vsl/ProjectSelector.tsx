import { VSLProject } from "@/pages/VSLGenerator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Edit2, Trash2 } from "lucide-react";
import { useState } from "react";

interface ProjectSelectorProps {
  projects: VSLProject[];
  selectedProject: VSLProject | null;
  onSelectProject: (project: VSLProject) => void;
  onEditProject: (project: VSLProject) => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectSelector = ({
  projects,
  selectedProject,
  onSelectProject,
  onEditProject,
  onDeleteProject,
}: ProjectSelectorProps) => {
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);

  const handleDeleteClick = (projectId: string) => {
    setProjectToDelete(projectId);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (projectToDelete) {
      onDeleteProject(projectToDelete);
      setProjectToDelete(null);
    }
    setDeleteConfirmOpen(false);
  };

  const formatProjectLabel = (project: VSLProject) => {
    return `${project.projectName} - ${project.productName} (${project.vslLength})`;
  };

  return (
    <div className="flex items-center gap-2 flex-1">
      <Select
        value={selectedProject?.id}
        onValueChange={(value) => {
          const project = projects.find((p) => p.id === value);
          if (project) onSelectProject(project);
        }}
      >
        <SelectTrigger className="w-full max-w-md">
          <SelectValue placeholder="Select a VSL project" />
        </SelectTrigger>
        <SelectContent>
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id}>
              <div className="flex items-center gap-2">
                <span>{formatProjectLabel(project)}</span>
                <span className={`text-xs px-2 py-0.5 rounded ${
                  project.mode === 'advanced' 
                    ? 'bg-primary/20 text-primary' 
                    : 'bg-secondary/50 text-secondary-foreground'
                }`}>
                  {project.mode}
                </span>
              </div>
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
            <Edit2 className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => handleDeleteClick(selectedProject.id)}
            title="Delete project"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </>
      )}

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete VSL Project?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this VSL project. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
