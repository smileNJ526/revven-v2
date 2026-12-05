import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus, Trash2, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

interface Project {
  id: string;
  name: string;
  business_name: string;
  industry: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface ProjectSelectorProps {
  selectedProjectId: string | null;
  onSelectProject: (projectId: string) => void;
  onNewProject: () => void;
}

export function ProjectSelector({ selectedProjectId, onSelectProject, onNewProject }: ProjectSelectorProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: projects, isLoading } = useQuery({
    queryKey: ["funnel-blueprint-projects", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("funnel_blueprint_projects")
        .select("*")
        .eq("user_id", user!.id)
        .order("updated_at", { ascending: false });

      if (error) throw error;
      return data as Project[];
    },
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: async (projectId: string) => {
      const { error } = await supabase
        .from("funnel_blueprint_projects")
        .delete()
        .eq("id", projectId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["funnel-blueprint-projects"] });
      toast.success("Project deleted");
    },
    onError: (error) => {
      toast.error("Failed to delete project");
      console.error(error);
    },
  });

  const getStatusBadge = (status: string) => {
    const colors = {
      draft: "bg-secondary text-secondary-foreground",
      analyzing: "bg-primary text-primary-foreground animate-pulse",
      completed: "bg-green-500 text-white"
    };
    return colors[status as keyof typeof colors] || colors.draft;
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading projects...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Your Funnel Blueprints</h2>
        <Button onClick={onNewProject} className="gap-2">
          <Plus className="h-4 w-4" />
          New Blueprint
        </Button>
      </div>

      {!projects || projects.length === 0 ? (
        <Card className="p-12 text-center">
          <FolderOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">No Blueprints Yet</h3>
          <p className="text-muted-foreground mb-4">
            Create your first funnel blueprint to get data-driven insights from competitor intelligence.
          </p>
          <Button onClick={onNewProject}>Create Your First Blueprint</Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <Card
              key={project.id}
              className={`p-4 cursor-pointer hover:border-primary transition-colors ${
                selectedProjectId === project.id ? "border-primary" : ""
              }`}
              onClick={() => onSelectProject(project.id)}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold truncate">{project.name}</h3>
                    <p className="text-sm text-muted-foreground truncate">
                      {project.business_name}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 ml-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMutation.mutate(project.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className={`px-2 py-1 rounded-full ${getStatusBadge(project.status)}`}>
                    {project.status}
                  </span>
                  <span className="text-muted-foreground">
                    {formatDistanceToNow(new Date(project.updated_at), { addSuffix: true })}
                  </span>
                </div>

                {project.industry && (
                  <p className="text-xs text-muted-foreground">
                    Industry: {project.industry}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
