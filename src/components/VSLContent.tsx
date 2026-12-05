import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Eye, Trash2, Users, Check } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "@/hooks/use-toast";

export const VSLContent = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: vslProjects, refetch } = useQuery({
    queryKey: ["vsl-library", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("vsl_projects")
        .select("*")
        .eq("user_id", user.id)
        .not("generated_script", "is", null)
        .order("updated_at", { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from("vsl_projects")
      .delete()
      .eq("id", id);

    if (error) {
      toast({ title: "Error deleting VSL", variant: "destructive" });
      return;
    }

    toast({ title: "✓ VSL deleted" });
    refetch();
  };

  const handleView = (id: string) => {
    navigate(`/tools/vsl-generator?project=${id}`);
  };

  const handleToggleShare = async (id: string, currentlyPublic: boolean) => {
    const { error } = await supabase
      .from("vsl_projects")
      .update({ is_public: !currentlyPublic })
      .eq("id", id);

    if (error) {
      toast({ title: "Error updating share status", variant: "destructive" });
      return;
    }

    toast({ 
      title: currentlyPublic 
        ? "✓ Removed from Community" 
        : "✓ Shared to Community" 
    });
    refetch();
  };

  if (!vslProjects || vslProjects.length === 0) {
    return (
      <Card className="glass-card">
        <CardContent className="py-12 text-center">
          <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-xl font-semibold mb-2">No VSL Scripts Yet</h3>
          <p className="text-muted-foreground mb-4">
            Generate your first VSL script to see it here
          </p>
          <Button onClick={() => navigate("/tools/vsl-generator")}>
            Create VSL Script
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {vslProjects.map((project) => (
        <Card key={project.id} className="glass-card hover:border-primary/50 transition-colors">
          <CardHeader>
            <CardTitle className="text-lg flex items-start justify-between gap-2">
              <span className="line-clamp-2">{project.project_name}</span>
              <FileText className="h-5 w-5 text-primary flex-shrink-0" />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Product:</span> {project.product_name}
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
                <Eye className="h-4 w-4 mr-2" />
                View
              </Button>
              <Button
                variant={project.is_public ? "default" : "outline"}
                size="sm"
                onClick={() => handleToggleShare(project.id, project.is_public || false)}
                title={project.is_public ? "Remove from Community" : "Share to Community"}
              >
                {project.is_public ? <Check className="h-4 w-4" /> : <Users className="h-4 w-4" />}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDelete(project.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};