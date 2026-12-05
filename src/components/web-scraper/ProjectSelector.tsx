import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit, Trash2 } from "lucide-react";
import { ProjectModal } from "./ProjectModal";
import { ScraperProject } from "@/pages/WebScraper";
import { useToast } from "@/hooks/use-toast";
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

interface ProjectSelectorProps {
  projects: ScraperProject[];
  selectedProject: ScraperProject | null;
  onSelectProject: (project: ScraperProject) => void;
  onSaveProject: (project: ScraperProject) => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectSelector = ({
  projects,
  selectedProject,
  onSelectProject,
  onSaveProject,
  onDeleteProject,
}: ProjectSelectorProps) => {
  const { toast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ScraperProject | undefined>();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);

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

  const handleDeleteClick = () => {
    if (selectedProject) {
      setProjectToDelete(selectedProject.id);
      setDeleteDialogOpen(true);
    }
  };

  const handleDeleteConfirm = () => {
    if (projectToDelete) {
      onDeleteProject(projectToDelete);
      setProjectToDelete(null);
      setDeleteDialogOpen(false);
    }
  };

  const handleSave = (project: ScraperProject) => {
    onSaveProject(project);
  };

  const formatProjectLabel = (project: ScraperProject) => {
    const format = project.defaultFormat;
    const aiText = project.aiAnalysisEnabled ? " + AI Analysis" : "";
    return `${project.projectName} (${format}${aiText})`;
  };

  if (projects.length === 0) {
    return (
      <>
        <Button onClick={handleNewProject} size="lg" className="bg-gradient-to-r from-primary to-secondary">
          <Plus className="h-5 w-5 mr-2" />
          Create Your First Scraper Project
        </Button>
        <ProjectModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          onSave={handleSave}
          project={editingProject}
        />
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Select
            value={selectedProject?.id}
            onValueChange={(value) => {
              const project = projects.find((p) => p.id === value);
              if (project) onSelectProject(project);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select a project" />
            </SelectTrigger>
            <SelectContent className="bg-background">
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {formatProjectLabel(project)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <Button variant="outline" size="icon" onClick={handleEditProject} disabled={!selectedProject}>
          <Edit className="h-4 w-4" />
        </Button>
        
        <Button variant="outline" size="icon" onClick={handleDeleteClick} disabled={!selectedProject}>
          <Trash2 className="h-4 w-4" />
        </Button>
        
        <Button onClick={handleNewProject} size="icon">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {selectedProject && (
        <div className="mt-4 p-4 rounded-sm bg-muted/30 border border-border">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-muted-foreground">Format:</span> {selectedProject.defaultFormat}
            </div>
            <div>
              <span className="text-muted-foreground">Main Content Only:</span>{" "}
              {selectedProject.extractMainContent ? "Yes" : "No"}
            </div>
            <div>
              <span className="text-muted-foreground">Screenshots:</span>{" "}
              {selectedProject.includeScreenshots ? "Enabled" : "Disabled"}
            </div>
            <div>
              <span className="text-muted-foreground">AI Analysis:</span>{" "}
              {selectedProject.aiAnalysisEnabled ? "Enabled" : "Disabled"}
            </div>
          </div>
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        project={editingProject}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedProject?.projectName}?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the scraper project and its saved URLs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
