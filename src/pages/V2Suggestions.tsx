import { useState } from "react";
import {
  Lightbulb,
  Send,
  Star,
  MessageSquare,
  ChevronDown,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import V2Layout from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { V2SuggestionComments } from "@/components/v2/suggestions/V2SuggestionComments";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/pages/Suggestions.tsx (Suggestion Box).
 * Strict behavior parity: same `suggestions` table queries/mutations,
 * same completed/active split, same status labels, same submit validation
 * and invalidations. Restyled with shadcn primitives + v2 tokens.
 * v1 file is left untouched.
 */

export default function V2Suggestions() {
  return (
    <V2Layout>
      <V2SuggestionsContent />
    </V2Layout>
  );
}

/** Status pill classes — parity with v1 getStatusBadge. */
function getStatusBadge(status: string) {
  const colors: Record<string, string> = {
    pending: "bg-muted text-muted-foreground",
    approved: "bg-primary/15 text-primary",
    rejected: "bg-destructive/15 text-destructive",
    completed: "bg-accent text-accent-foreground",
  };
  return colors[status] || colors.pending;
}

function V2SuggestionsContent() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const { data: userSuggestions } = useQuery({
    queryKey: ["user-suggestions", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("suggestions")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const submitSuggestionMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim() || !description.trim()) {
        throw new Error("Please fill in all fields");
      }

      const { error } = await supabase.from("suggestions").insert({
        user_id: user!.id,
        title: title.trim(),
        description: description.trim(),
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-suggestions"] });
      v2Toast.success({ title: "Suggestion submitted successfully!" });
      setTitle("");
      setDescription("");
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      v2Toast.error({
        title: getFriendlyErrorMessage(error.message, "Suggestion submission"),
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitSuggestionMutation.mutate();
  };

  // Separate completed and active suggestions (parity with v1)
  const completedSuggestions =
    userSuggestions?.filter((s) => s.status === "completed") || [];
  const activeSuggestions =
    userSuggestions?.filter((s) => s.status !== "completed") || [];

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10">
      <V2PageHeader
        title={
          <span className="flex items-center gap-2">
            <Lightbulb className="h-6 w-6 text-primary" aria-hidden />
            Suggestion Box
          </span>
        }
        description="Have an idea to improve our platform? We'd love to hear it!"
      />

      {/* Submit Form */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Submit a Suggestion</CardTitle>
          <CardDescription>
            Share your ideas for new features, improvements, or any feedback
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="suggestion-title">Title</Label>
              <Input
                id="suggestion-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Brief summary of your suggestion"
                maxLength={200}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="suggestion-description">Description</Label>
              <Textarea
                id="suggestion-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Provide more details about your suggestion..."
                className="min-h-[150px]"
                maxLength={2000}
              />
            </div>

            <Button
              type="submit"
              disabled={submitSuggestionMutation.isPending}
              className="w-full gap-2"
            >
              <Send className="h-4 w-4" aria-hidden />
              {submitSuggestionMutation.isPending
                ? "Submitting..."
                : "Submit Suggestion"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Recently Completed */}
      {completedSuggestions.length > 0 && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              🎉 Recently Completed
            </CardTitle>
            <CardDescription>
              Your suggestions that have been implemented
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {completedSuggestions.map((suggestion) => (
              <div
                key={suggestion.id}
                className="rounded-md border border-primary/20 bg-primary/5 p-4"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{suggestion.title}</h3>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-1 text-xs",
                      getStatusBadge(suggestion.status),
                    )}
                  >
                    {suggestion.status}
                  </span>
                </div>
                <p className="mb-2 text-sm text-muted-foreground">
                  {suggestion.description}
                </p>
                {suggestion.admin_notes && (
                  <div className="mt-3 rounded-md bg-background/50 p-3">
                    <p className="mb-1 text-xs font-medium text-muted-foreground">
                      Implementation Notes:
                    </p>
                    <p className="text-sm">{suggestion.admin_notes}</p>
                  </div>
                )}
                {suggestion.completed_at && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Completed{" "}
                    {new Date(suggestion.completed_at).toLocaleDateString()}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Active Suggestions */}
      {activeSuggestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your Suggestions</CardTitle>
            <CardDescription>
              Track the status of your submitted suggestions
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeSuggestions.map((suggestion) => (
              <Card key={suggestion.id}>
                <Collapsible>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{suggestion.title}</h3>
                          {suggestion.is_priority && (
                            <Badge variant="secondary" className="gap-1">
                              <Star className="h-3 w-3 fill-primary text-primary" />
                              Priority
                            </Badge>
                          )}
                          <span
                            className={cn(
                              "rounded-full px-2 py-1 text-xs",
                              getStatusBadge(suggestion.status),
                            )}
                          >
                            {suggestion.status}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {suggestion.description}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Submitted{" "}
                          {new Date(suggestion.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <CollapsibleTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="shrink-0 gap-2"
                          aria-label="Toggle comments"
                        >
                          <MessageSquare className="h-4 w-4" />
                          <ChevronDown className="h-4 w-4" />
                        </Button>
                      </CollapsibleTrigger>
                    </div>
                    <CollapsibleContent className="mt-4 border-t pt-4">
                      <V2SuggestionComments suggestionId={suggestion.id} />
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              </Card>
            ))}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
