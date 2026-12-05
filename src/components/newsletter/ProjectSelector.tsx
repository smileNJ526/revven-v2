import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Edit, Trash2, Calendar, Users, Briefcase } from "lucide-react";
import { NewsletterProject } from "@/pages/NewsletterGenerator";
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
  projects: NewsletterProject[];
  selectedProject: NewsletterProject | null;
  onSelectProject: (project: NewsletterProject) => void;
  onEditProject: (project: NewsletterProject) => void;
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
    <div className="flex-1 space-y-4">
      <div className="flex gap-2">
        <Select
          value={selectedProject?.id}
          onValueChange={(id) => {
            const project = projects.find((p) => p.id === id);
            if (project) onSelectProject(project);
          }}
        >
          <SelectTrigger className="flex-1">
            <SelectValue placeholder="Select a project" />
          </SelectTrigger>
          <SelectContent>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.projectName} - {project.newsletterName} ({project.industry})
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
              <Edit className="h-4 w-4" />
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="icon" title="Delete project">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {selectedProject.projectName}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This cannot be undone. This will permanently delete your newsletter project and all
                    associated data.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => onDeleteProject(selectedProject.id)}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>

      {selectedProject && (
        <Card className="p-4">
          <h3 className="font-semibold mb-3">{selectedProject.newsletterName}</h3>
          <div className="space-y-2 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              <span>{selectedProject.industry}</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span>{selectedProject.targetAudience}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              <span>
                {selectedProject.defaultArticles} articles • {selectedProject.defaultDateRange} • {selectedProject.tone} tone
              </span>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
