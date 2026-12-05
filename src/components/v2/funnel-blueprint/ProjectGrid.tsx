import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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
import { Plus, Trash2, FolderOpen, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { FunnelProject } from "./types";

interface ProjectGridProps {
  selectedProjectId: string | null;
  onSelectProject: (project: FunnelProject) => void;
  onNewProject: () => void;
  isDark: boolean;
}

const statusStyles: Record<string, string> = {
  draft: "border border-border bg-muted text-muted-foreground",
  analyzing: "bg-primary/10 text-primary animate-pulse",
  completed: "bg-primary text-primary-foreground",
};

export function ProjectGrid({
  selectedProjectId,
  onSelectProject,
  onNewProject,
  isDark,
}: ProjectGridProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pendingDelete, setPendingDelete] = useState<FunnelProject | null>(
    null,
  );

  const { data: projects, isLoading } = useQuery({
    queryKey: ["funnel-blueprint-projects", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("funnel_blueprint_projects")
        .select("*")
        .eq("user_id", user!.id)
        .order("updated_at", { ascending: false });

      if (error) throw error;
      return data as FunnelProject[];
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
      queryClient.invalidateQueries({
        queryKey: ["funnel-blueprint-projects"],
      });
      toast({ title: "Project deleted" });
    },
    onError: (error) => {
      toast({ title: "Failed to delete project", variant: "destructive" });
      console.error(error);
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Your funnel blueprints
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Data-driven funnel strategies built from your competitor
            intelligence.
          </p>
        </div>
        <Button onClick={onNewProject} className="shrink-0 gap-2">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">New Blueprint</span>
          <span className="sm:hidden">New</span>
        </Button>
      </div>

      {!projects || projects.length === 0 ? (
        <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FolderOpen className="h-7 w-7" />
          </div>
          <h3 className="mt-5 text-lg font-semibold text-foreground">
            No blueprints yet
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Create your first funnel blueprint to get data-driven insights from
            your competitor intelligence.
          </p>
          <Button onClick={onNewProject} className="mt-6 gap-2">
            <Plus className="h-4 w-4" />
            Create your first blueprint
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <div
              key={project.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectProject(project)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectProject(project);
                }
              }}
              className={cn(
                "cursor-pointer rounded-2xl border bg-card p-5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selectedProjectId === project.id
                  ? "border-primary"
                  : "border-border/60 hover:border-primary/60",
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-foreground">
                      {project.name}
                    </h3>
                    <p className="truncate text-sm text-muted-foreground">
                      {project.business_name}
                    </p>
                  </div>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDelete(project);
                        }}
                        aria-label="Delete blueprint"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className={cn("v2-theme", isDark && "dark")}>
                      Delete
                    </TooltipContent>
                  </Tooltip>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 font-medium capitalize",
                      statusStyles[project.status ?? "draft"] ??
                        statusStyles.draft,
                    )}
                  >
                    {project.status ?? "draft"}
                  </span>
                  {project.updated_at && (
                    <span className="text-muted-foreground">
                      {formatDistanceToNow(new Date(project.updated_at), {
                        addSuffix: true,
                      })}
                    </span>
                  )}
                </div>

                {project.industry && (
                  <p className="text-xs text-muted-foreground">
                    Industry: {project.industry}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent className={cn("v2-theme", isDark && "dark")}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this blueprint?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `"${pendingDelete.name}" and its generated sections will be permanently removed. This cannot be undone.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete) deleteMutation.mutate(pendingDelete.id);
                setPendingDelete(null);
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
}
