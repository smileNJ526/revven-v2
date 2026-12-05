import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ArrowLeft, FileText, Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

export default function PerfectHireSaved() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [deleteId, setDeleteId] = useState<string | null>(null);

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
    navigate(`/tools/perfect-hire/results/${id}`);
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
      const titleLine = lines.find((line: string) => 
        line.toLowerCase().includes("role") || 
        line.toLowerCase().includes("position")
      );
      if (titleLine) {
        return titleLine.replace(/^[#*\s-]+/, "").slice(0, 100);
      }
    } catch (e) {
      console.error("Error extracting role title:", e);
    }
    return "Untitled Role";
  };

  if (isLoading) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="flex items-center justify-center min-h-[50vh]">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-4 sm:py-8 max-w-6xl">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate("/tools")}
            className="mb-4 sm:mb-6 min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Tools
          </Button>

          <div className="flex flex-col gap-4">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">My Saved Hire Packages</h1>
            <Button 
              onClick={() => navigate("/tools/perfect-hire")} 
              size="lg"
              className="w-full sm:w-auto min-h-[48px] sm:min-h-[44px] text-base font-semibold"
            >
              Generate New Package
            </Button>
          </div>
        </div>

        {/* Empty State */}
        {!postings || postings.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-4">
            <FileText className="h-16 w-16 sm:h-20 sm:w-20 text-muted-foreground mb-4 sm:mb-6" />
            <h2 className="text-xl sm:text-2xl font-bold mb-2">No hire packages yet</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-4 sm:mb-6 max-w-md">
              Create your first perfect hire package to get started
            </p>
            <Button 
              onClick={() => navigate("/tools/perfect-hire")} 
              size="lg"
              className="w-full sm:w-auto min-h-[48px] text-base"
            >
              Get Started
            </Button>
          </div>
        ) : (
          /* Grid of Cards */
          <div className="grid gap-4 sm:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {postings.map((posting) => {
              const roleTitle = extractRoleTitle(posting.generated_content);
              const createdDate = formatDistanceToNow(new Date(posting.created_at), {
                addSuffix: true,
              });
              const preview = posting.initial_description.slice(0, 100);
              const needsEllipsis = posting.initial_description.length > 100;

              return (
                <Card
                  key={posting.id}
                  className="flex flex-col hover:shadow-lg transition-all duration-200 hover:border-primary/50"
                >
                  <CardHeader className="p-4 sm:p-6">
                    <CardTitle className="line-clamp-2 text-lg sm:text-xl leading-tight">{roleTitle}</CardTitle>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      Created {createdDate}
                    </p>
                  </CardHeader>
                  <CardContent className="flex-1 p-4 sm:p-6 pt-0">
                    <p className="text-sm text-muted-foreground mb-3 line-clamp-3">
                      {preview}
                      {needsEllipsis && "..."}
                    </p>
                    {posting.budget_range && (
                      <p className="text-xs text-muted-foreground font-medium">
                        Budget: {posting.budget_range}
                      </p>
                    )}
                  </CardContent>
                  <CardFooter className="flex gap-2 p-4 sm:p-6 pt-0">
                    <Button
                      onClick={() => handleView(posting.id)}
                      className="flex-1 min-h-[44px] text-sm sm:text-base font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
                    >
                      View Package
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteId(posting.id)}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10 min-h-[44px] min-w-[44px] transition-all"
                      aria-label="Delete package"
                    >
                      <Trash2 className="h-4 w-4 sm:h-5 sm:w-5" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Hire Package?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this hire package? This action cannot be undone.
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
