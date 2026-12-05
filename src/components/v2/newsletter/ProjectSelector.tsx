import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Settings2, Trash2, LayoutList, Target, Globe } from "lucide-react";
import { NewsletterProject } from "@/pages/v2/NewsletterGenerator";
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
    <div className="flex flex-col md:flex-row gap-4 md:items-center w-full">
      <div className="flex-1 max-w-sm flex items-center gap-2">
        <Select
          value={selectedProject?.id}
          onValueChange={(id) => {
            const project = projects.find((p) => p.id === id);
            if (project) onSelectProject(project);
          }}
        >
          <SelectTrigger className="h-10 w-full bg-background border-border hover:bg-accent/30 transition-colors shadow-none text-[13px]">
            <SelectValue placeholder="Select a project" />
          </SelectTrigger>
          <SelectContent className="v2-theme z-[9999]">
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id} className="text-[13px]">
                <span className="font-medium text-foreground">{project.projectName}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {selectedProject && (
          <div className="flex items-center shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 text-muted-foreground hover:text-foreground"
              onClick={() => onEditProject(selectedProject)}
              title="Project settings"
            >
              <Settings2 className="h-4 w-4" />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-10 w-10 text-muted-foreground hover:text-destructive" title="Delete project">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="v2-theme">
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {selectedProject.projectName}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete this newsletter project and its configuration.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => onDeleteProject(selectedProject.id)}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      {selectedProject && (
        <div className="flex items-center gap-3.5 text-[12px] text-muted-foreground md:border-l md:border-border md:pl-4">
          <div className="flex items-center gap-1.5" title="Industry">
            <Globe className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground/80 truncate max-w-[120px]">{selectedProject.industry}</span>
          </div>
          <div className="w-1 h-1 rounded-full bg-border hidden sm:block" />
          <div className="flex items-center gap-1.5 hidden sm:flex" title="Target Audience">
            <Target className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground/80 truncate max-w-[120px]">{selectedProject.targetAudience}</span>
          </div>
          <div className="w-1 h-1 rounded-full bg-border hidden lg:block" />
          <div className="flex items-center gap-1.5 hidden lg:flex" title="Tone">
            <LayoutList className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground/80">{selectedProject.tone}</span>
          </div>
        </div>
      )}
    </div>
  );
};
