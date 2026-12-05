import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, ArrowRight } from "lucide-react";

/**
 * v2 port of src/components/ebook/RecentProjects.tsx.
 * Same query (latest 3 ebook_projects for the user) and continue navigation,
 * but points to the /v2 route "/v2/ebook-generator?project=<id>".
 */

interface RecentProject {
  id: string;
  title: string;
  status: string;
  updated_at: string;
}

export const V2RecentProjects = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<RecentProject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    const fetchProjects = async () => {
      const { data } = await supabase
        .from("ebook_projects")
        .select("id, title, status, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(3);

      setProjects(data || []);
      setLoading(false);
    };

    fetchProjects();
  }, [user?.id]);

  if (loading || projects.length === 0) return null;

  return (
    <Card className="mb-6 border-primary/20 bg-primary/5">
      <CardContent className="py-4">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" aria-hidden />
          <h3 className="text-sm font-semibold">Continue an existing project</h3>
        </div>
        <div className="space-y-2">
          {projects.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-lg border bg-background px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{p.title || "Untitled"}</p>
                <p className="text-xs text-muted-foreground">
                  {p.status} · Updated {new Date(p.updated_at).toLocaleDateString()}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => navigate(`/v2/ebook-generator?project=${p.id}`)}
              >
                Continue <ArrowRight className="ml-1 h-3 w-3" aria-hidden />
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
