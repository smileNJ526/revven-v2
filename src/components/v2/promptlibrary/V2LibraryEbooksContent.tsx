import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { BookOpen, Eye, Palette, Share2, Trash2 } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState } from "@/components/v2/states/V2States";
import { V2ShareBookDialog } from "@/components/v2/promptlibrary/V2ShareBookDialog";

/**
 * v2 port of the "Ebooks" tab of the v1 Library page. v1 source:
 * src/components/EbooksContent.tsx (rendered inside src/pages/Library.tsx, v1
 * route "/library").
 *
 * Data parity - same tables, queryKeys, actions:
 *  - allProjects: combines ebook_projects + coloring_book_projects (tagged with
 *    a `type` discriminant), queryKey ["book-library", user.id], sorted by
 *    updated_at desc. Same client-side merge/sort as v1.
 *  - delete action replicated verbatim (using refetch, exactly like v1).
 *  - Share uses the ported V2ShareBookDialog (see its notes).
 *
 * Delete behavior (matched EXACTLY to v1): v1 has NO confirm() for book delete,
 * so NO AlertDialog is added - immediate delete.
 *
 * Cross-links (v2 equivalents verified in App.tsx):
 *  - View ebook: v1 -> /ebook-generator?project=<id>; retargeted to the working
 *    /v2/ebook-generator?project=<id>.
 *  - View coloring book: v1 -> /coloring-book-generator?project=<id>;
 *    retargeted to /v2/coloring-book-generator?project=<id>.
 *  - Empty-state actions retargeted to the same /v2 generator routes.
 *
 * Restyle only: glass-card -> shadcn Card; v1 use-toast (variant syntax) ->
 * v2Toast.
 */

type BookProject = {
  id: string;
  title: string;
  author_name: string;
  topic?: string;
  theme?: string;
  book_cover_url?: string;
  status: string;
  updated_at: string;
  is_public?: boolean;
  allow_download?: boolean;
  share_slug?: string | null;
  type: "ebook" | "coloring";
};

export function V2LibraryEbooksContent() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [shareProject, setShareProject] = useState<BookProject | null>(null);

  const { data: allProjects, refetch } = useQuery({
    queryKey: ["book-library", user?.id],
    queryFn: async () => {
      if (!user?.id) return [] as BookProject[];

      // Fetch ebooks
      const { data: ebooks, error: ebooksError } = await supabase
        .from("ebook_projects")
        .select("*")
        .eq("user_id", user.id);

      if (ebooksError) throw ebooksError;

      // Fetch coloring books
      const { data: coloringBooks, error: coloringError } = await supabase
        .from("coloring_book_projects")
        .select("*")
        .eq("user_id", user.id);

      if (coloringError) throw coloringError;

      // Combine and mark types
      const allBooks: BookProject[] = [
        ...(ebooks || []).map((book) => ({ ...book, type: "ebook" as const })),
        ...(coloringBooks || []).map((book) => ({
          ...book,
          type: "coloring" as const,
        })),
      ];

      // Sort by updated_at
      return allBooks.sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
      );
    },
    enabled: !!user?.id,
  });

  const handleDelete = async (id: string, type: "ebook" | "coloring") => {
    const table =
      type === "ebook" ? "ebook_projects" : "coloring_book_projects";
    const { error } = await supabase.from(table).delete().eq("id", id);

    if (error) {
      v2Toast.error({ title: `Error deleting ${type}` });
      return;
    }

    v2Toast.success({
      title: `\u2713 ${type === "ebook" ? "Ebook" : "Coloring book"} deleted`,
    });
    refetch();
  };

  const handleView = (id: string, type: "ebook" | "coloring") => {
    // v2 generator routes verified in App.tsx.
    const path =
      type === "ebook" ? "/v2/ebook-generator" : "/v2/coloring-book-generator";
    navigate(`${path}?project=${id}`);
  };

  if (!allProjects || allProjects.length === 0) {
    return (
      <V2EmptyState
        icon={BookOpen}
        title="No Books Yet"
        description="Create your first ebook or coloring book"
        action={
          <div className="flex justify-center gap-2">
            <Button onClick={() => navigate("/v2/ebook-generator")}>
              Create Ebook
            </Button>
            <Button
              onClick={() => navigate("/v2/coloring-book-generator")}
              variant="outline"
            >
              Create Coloring Book
            </Button>
          </div>
        }
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {allProjects.map((project) => (
        <Card key={project.id} className="transition-colors hover:border-primary/50">
          <CardHeader>
            <CardTitle className="flex items-start justify-between gap-2 text-lg">
              <span className="line-clamp-2">{project.title}</span>
              {project.type === "coloring" ? (
                <Palette
                  className="h-5 w-5 flex-shrink-0 text-primary"
                  aria-hidden
                />
              ) : (
                <BookOpen
                  className="h-5 w-5 flex-shrink-0 text-primary"
                  aria-hidden
                />
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {project.book_cover_url && (
              <div className="w-full">
                <img
                  src={project.book_cover_url}
                  alt="Book Cover"
                  className="h-48 w-full rounded-sm object-cover shadow-md"
                />
              </div>
            )}
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Author:</span>{" "}
                {project.author_name}
              </p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">
                  {project.type === "coloring" ? "Theme:" : "Topic:"}
                </span>{" "}
                {project.topic || project.theme}
              </p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Status:</span> {project.status}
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
                onClick={() => handleView(project.id, project.type)}
              >
                <Eye className="mr-2 h-4 w-4" aria-hidden />
                View
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShareProject(project)}
                aria-label="Share"
                title="Share"
              >
                <Share2 className="h-4 w-4" aria-hidden />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDelete(project.id, project.type)}
                aria-label="Delete book"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      {shareProject && (
        <V2ShareBookDialog
          open={!!shareProject}
          onOpenChange={(open) => !open && setShareProject(null)}
          project={shareProject}
          onUpdated={() => refetch()}
        />
      )}
    </div>
  );
}
