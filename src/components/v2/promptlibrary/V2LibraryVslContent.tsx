import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Check, Eye, FileText, Trash2, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState } from "@/components/v2/states/V2States";

/**
 * v2 port of the "VSL Scripts" tab of the v1 Library page. v1 source:
 * src/components/VSLContent.tsx (rendered inside src/pages/Library.tsx, v1
 * route "/library").
 *
 * Data parity - same tables, queryKeys, actions:
 *  - vslProjects: table "vsl_projects", queryKey ["vsl-library", user.id],
 *    generated_script not null, ordered updated_at desc.
 *  - delete, toggle-share actions replicated verbatim (using refetch, not
 *    invalidation, exactly like v1).
 *
 * Delete behavior (matched EXACTLY to v1): v1 has NO confirm() for VSL delete,
 * so NO AlertDialog is added - immediate delete.
 *
 * Cross-links (verified in App.tsx - the v2 VSL generator now ships at
 * /v2/tools/vsl-generator, so both links point there):
 *  - View: -> /v2/tools/vsl-generator?project=<id>.
 *  - Empty-state "Create VSL Script": same v2 route.
 *
 * Restyle only: glass-card -> shadcn Card; v1 use-toast (variant syntax) ->
 * v2Toast. No portaled Radix content in this tab.
 */

interface VslProject {
  id: string;
  project_name: string;
  product_name: string;
  tone: string;
  updated_at: string | null;
  is_public: boolean | null;
}

export function V2LibraryVslContent() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: vslProjects, refetch } = useQuery({
    queryKey: ["vsl-library", user?.id],
    queryFn: async () => {
      if (!user?.id) return [] as VslProject[];
      const { data, error } = await supabase
        .from("vsl_projects")
        .select("*")
        .eq("user_id", user.id)
        .not("generated_script", "is", null)
        .order("updated_at", { ascending: false });

      if (error) throw error;
      return (data || []) as VslProject[];
    },
    enabled: !!user?.id,
  });

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("vsl_projects").delete().eq("id", id);

    if (error) {
      v2Toast.error({ title: "Error deleting VSL" });
      return;
    }

    v2Toast.success({ title: "\u2713 VSL deleted" });
    refetch();
  };

  const handleView = (id: string) => {
    navigate(`/v2/tools/vsl-generator?project=${id}`);
  };

  const handleToggleShare = async (id: string, currentlyPublic: boolean) => {
    const { error } = await supabase
      .from("vsl_projects")
      .update({ is_public: !currentlyPublic })
      .eq("id", id);

    if (error) {
      v2Toast.error({ title: "Error updating share status" });
      return;
    }

    v2Toast.success({
      title: currentlyPublic
        ? "\u2713 Removed from Community"
        : "\u2713 Shared to Community",
    });
    refetch();
  };

  if (!vslProjects || vslProjects.length === 0) {
    return (
      <V2EmptyState
        icon={FileText}
        title="No VSL Scripts Yet"
        description="Generate your first VSL script to see it here"
        action={
          <Button onClick={() => navigate("/v2/tools/vsl-generator")}>
            Create VSL Script
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {vslProjects.map((project) => (
        <Card key={project.id} className="transition-colors hover:border-primary/50">
          <CardHeader>
            <CardTitle className="flex items-start justify-between gap-2 text-lg">
              <span className="line-clamp-2">{project.project_name}</span>
              <FileText
                className="h-5 w-5 flex-shrink-0 text-primary"
                aria-hidden
              />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Product:</span>{" "}
                {project.product_name}
              </p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Tone:</span> {project.tone}
              </p>
              {project.updated_at && (
                <p className="text-xs text-muted-foreground">
                  Updated: {new Date(project.updated_at).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => handleView(project.id)}
              >
                <Eye className="mr-2 h-4 w-4" aria-hidden />
                View
              </Button>
              <Button
                variant={project.is_public ? "default" : "outline"}
                size="sm"
                onClick={() =>
                  handleToggleShare(project.id, project.is_public || false)
                }
                aria-label={
                  project.is_public
                    ? "Remove from Community"
                    : "Share to Community"
                }
                title={
                  project.is_public
                    ? "Remove from Community"
                    : "Share to Community"
                }
              >
                {project.is_public ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  <Users className="h-4 w-4" aria-hidden />
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDelete(project.id)}
                aria-label="Delete VSL script"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
