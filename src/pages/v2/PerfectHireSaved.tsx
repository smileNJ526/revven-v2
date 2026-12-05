import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  ArrowLeft,
  Bookmark,
  FileText,
  Loader2,
  Moon,
  Plus,
  Sun,
  Trash2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

export default function PerfectHireSaved() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const { data: postings, isLoading } = useQuery({
    queryKey: ["hire-postings", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("hire_postings")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("hire_postings")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hire-postings", user?.id] });
      toast({
        title: "Package deleted",
        description: "Your hire package has been removed",
      });
      setDeleteId(null);
    },
    onError: () => {
      toast({
        title: "Delete failed",
        description: "Could not delete the package. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleView = (id: string) => {
    navigate(`/v2/tools/perfect-hire/results/${id}`);
  };

  const handleDelete = () => {
    if (deleteId) {
      deleteMutation.mutate(deleteId);
    }
  };

  const extractRoleTitle = (content: any): string => {
    try {
      if (typeof content === "string") {
        content = JSON.parse(content);
      }
      const jobPosting = content.jobPosting || "";
      const lines = jobPosting.split("\n");
      const titleLine = lines.find(
        (line: string) =>
          line.toLowerCase().includes("role") ||
          line.toLowerCase().includes("position"),
      );
      if (titleLine) {
        return titleLine.replace(/^[#*\s-]+/, "").slice(0, 100);
      }
    } catch (e) {
      console.error("Error extracting role title:", e);
    }
    return "Untitled Role";
  };

  return (
    <div
      className={cn(
        "v2-theme flex min-h-[100dvh] flex-col bg-background font-sans text-foreground antialiased selection:bg-primary/20",
        isDark && "dark",
      )}
    >
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Link to="/v2/tools" aria-label="Back to Tools">
              <ArrowLeft />
              <span className="hidden sm:inline">Back to Tools</span>
            </Link>
          </Button>
          <div className="h-6 w-px bg-border/60" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <Bookmark className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight tracking-tight text-foreground">
                Saved Hire Packages
              </h1>
              <p className="hidden text-xs font-medium text-muted-foreground sm:block">
                Revisit and manage packages you've generated
              </p>
            </div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button size="sm" asChild>
              <Link to="/v2/tools/perfect-hire">
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">New package</span>
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsDark((d) => !d)}
              className="text-muted-foreground hover:text-foreground"
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-6xl">
          {isLoading ? (
            <div className="flex items-center justify-center py-24 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : !postings || postings.length === 0 ? (
            <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <FileText className="h-7 w-7" />
              </div>
              <h2 className="mt-5 text-lg font-semibold text-foreground">
                No saved packages yet
              </h2>
              <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">
                Create your first perfect hire package to see it saved here.
              </p>
              <Button asChild>
                <Link to="/v2/tools/perfect-hire">
                  <Plus className="h-4 w-4" />
                  Create your first package
                </Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
              {postings.map((posting) => {
                const roleTitle = extractRoleTitle(posting.generated_content);
                const createdDate = formatDistanceToNow(
                  new Date(posting.created_at),
                  { addSuffix: true },
                );
                const preview = posting.initial_description.slice(0, 100);
                const needsEllipsis = posting.initial_description.length > 100;

                return (
                  <Card
                    key={posting.id}
                    className="flex flex-col border-border transition-all duration-200 hover:border-primary/40 hover:shadow-md"
                  >
                    <CardHeader className="p-4 sm:p-5">
                      <CardTitle className="line-clamp-2 text-base font-semibold leading-tight sm:text-lg">
                        {roleTitle}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">
                        Created {createdDate}
                      </p>
                    </CardHeader>
                    <CardContent className="flex-1 p-4 pt-0 sm:p-5 sm:pt-0">
                      <p className="mb-3 line-clamp-3 text-sm text-muted-foreground">
                        {preview}
                        {needsEllipsis && "..."}
                      </p>
                      {posting.budget_range && (
                        <p className="text-xs font-medium text-muted-foreground">
                          Budget: {posting.budget_range}
                        </p>
                      )}
                    </CardContent>
                    <CardFooter className="flex gap-2 p-4 pt-0 sm:p-5 sm:pt-0">
                      <Button
                        onClick={() => handleView(posting.id)}
                        className="flex-1"
                      >
                        View package
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteId(posting.id)}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Delete package"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className={cn("v2-theme", isDark && "dark")}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete hire package?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this hire package? This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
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
