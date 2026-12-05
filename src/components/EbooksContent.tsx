import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, Eye, Trash2, Palette, Share2 } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "@/hooks/use-toast";
import { ShareBookDialog } from "./ShareBookDialog";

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
  type: 'ebook' | 'coloring';
};

export const EbooksContent = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [shareProject, setShareProject] = useState<BookProject | null>(null);




  const { data: allProjects, refetch } = useQuery({
    queryKey: ["book-library", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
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
        ...(ebooks || []).map(book => ({ ...book, type: 'ebook' as const })),
        ...(coloringBooks || []).map(book => ({ ...book, type: 'coloring' as const }))
      ];

      // Sort by updated_at
      return allBooks.sort((a, b) => 
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    },
    enabled: !!user?.id,
  });

  const handleDelete = async (id: string, type: 'ebook' | 'coloring') => {
    const table = type === 'ebook' ? 'ebook_projects' : 'coloring_book_projects';
    const { error } = await supabase
      .from(table)
      .delete()
      .eq("id", id);

    if (error) {
      toast({ title: `Error deleting ${type}`, variant: "destructive" });
      return;
    }

    toast({ title: `✓ ${type === 'ebook' ? 'Ebook' : 'Coloring book'} deleted` });
    refetch();
  };

  const handleView = (id: string, type: 'ebook' | 'coloring') => {
    const path = type === 'ebook' ? '/ebook-generator' : '/coloring-book-generator';
    navigate(`${path}?project=${id}`);
  };




  if (!allProjects || allProjects.length === 0) {
    return (
      <Card className="glass-card">
        <CardContent className="py-12 text-center">
          <BookOpen className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-xl font-semibold mb-2">No Books Yet</h3>
          <p className="text-muted-foreground mb-4">
            Create your first ebook or coloring book
          </p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => navigate("/ebook-generator")}>
              Create Ebook
            </Button>
            <Button onClick={() => navigate("/coloring-book-generator")} variant="outline">
              Create Coloring Book
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {allProjects.map((project) => (
        <Card key={project.id} className="glass-card hover:border-primary/50 transition-colors">
          <CardHeader>
            <CardTitle className="text-lg flex items-start justify-between gap-2">
              <span className="line-clamp-2">{project.title}</span>
              {project.type === 'coloring' ? (
                <Palette className="h-5 w-5 text-primary flex-shrink-0" />
              ) : (
                <BookOpen className="h-5 w-5 text-primary flex-shrink-0" />
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {project.book_cover_url && (
              <div className="w-full">
                <img 
                  src={project.book_cover_url} 
                  alt="Book Cover" 
                  className="w-full h-48 object-cover rounded-sm shadow-md"
                />
              </div>
            )}
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Author:</span> {project.author_name}
              </p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">
                  {project.type === 'coloring' ? 'Theme:' : 'Topic:'}
                </span> {project.topic || project.theme}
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
                <Eye className="h-4 w-4 mr-2" />
                View
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShareProject(project)}
                title="Share"
              >
                <Share2 className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDelete(project.id, project.type)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      {shareProject && (
        <ShareBookDialog
          open={!!shareProject}
          onOpenChange={(open) => !open && setShareProject(null)}
          project={shareProject}
          onUpdated={() => refetch()}
        />
      )}
    </div>
  );
};