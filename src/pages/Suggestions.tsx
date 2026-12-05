import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useAuth } from "@/contexts/AuthContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Lightbulb, Send, Star, MessageSquare, ChevronDown } from "lucide-react";
import { SuggestionComments } from "@/components/SuggestionComments";

export default function Suggestions() {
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
        .order("created_at", { ascending: false });
      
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
      toast.success("Suggestion submitted successfully!");
      setTitle("");
      setDescription("");
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error.message, "Suggestion submission"));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitSuggestionMutation.mutate();
  };

  const getStatusBadge = (status: string) => {
    const colors = {
      pending: "bg-yellow-500/20 text-yellow-500",
      approved: "bg-green-500/20 text-green-500",
      rejected: "bg-red-500/20 text-red-500",
      completed: "bg-purple-500/20 text-purple-500",
    };
    return colors[status as keyof typeof colors] || colors.pending;
  };

  // Separate completed and active suggestions
  const completedSuggestions = userSuggestions?.filter(s => s.status === 'completed') || [];
  const activeSuggestions = userSuggestions?.filter(s => s.status !== 'completed') || [];

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent flex items-center gap-2">
            <Lightbulb className="h-8 w-8" />
            Suggestion Box
          </h1>
          <p className="text-muted-foreground">
            Have an idea to improve our platform? We'd love to hear it!
          </p>
        </div>

        {/* Submit Form */}
        <Card className="glass-card border-white/20 mb-8">
          <CardHeader>
            <CardTitle>Submit a Suggestion</CardTitle>
            <CardDescription>
              Share your ideas for new features, improvements, or any feedback
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Brief summary of your suggestion"
                  className="input-glow"
                  maxLength={200}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide more details about your suggestion..."
                  className="input-glow min-h-[150px]"
                  maxLength={2000}
                />
              </div>

              <Button
                type="submit"
                disabled={submitSuggestionMutation.isPending}
                className="btn-glow w-full"
              >
                <Send className="mr-2 h-4 w-4" />
                {submitSuggestionMutation.isPending ? "Submitting..." : "Submit Suggestion"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Recently Completed */}
        {completedSuggestions.length > 0 && (
          <Card className="glass-card border-white/20 mb-8">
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
                  className="p-4 rounded-sm bg-purple-500/10 border border-purple-500/20"
                >
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-semibold">{suggestion.title}</h3>
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${getStatusBadge(
                        suggestion.status
                      )}`}
                    >
                      {suggestion.status}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">
                    {suggestion.description}
                  </p>
                  {suggestion.admin_notes && (
                    <div className="mt-3 p-3 bg-background/50 rounded-sm">
                      <p className="text-xs font-medium text-muted-foreground mb-1">
                        Implementation Notes:
                      </p>
                      <p className="text-sm">{suggestion.admin_notes}</p>
                    </div>
                  )}
                  {suggestion.completed_at && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Completed {new Date(suggestion.completed_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Active Suggestions */}
        {activeSuggestions.length > 0 && (
          <Card className="glass-card border-white/20">
            <CardHeader>
              <CardTitle>Your Suggestions</CardTitle>
              <CardDescription>
                Track the status of your submitted suggestions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeSuggestions.map((suggestion) => (
                <Card key={suggestion.id} className="border-white/10">
                  <Collapsible>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold">{suggestion.title}</h3>
                            {suggestion.is_priority && (
                              <Badge variant="secondary" className="gap-1">
                                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                                Priority
                              </Badge>
                            )}
                            <span
                              className={`text-xs px-2 py-1 rounded-full ${getStatusBadge(
                                suggestion.status
                              )}`}
                            >
                              {suggestion.status}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">{suggestion.description}</p>
                          <p className="text-xs text-muted-foreground">
                            Submitted {new Date(suggestion.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" size="sm" className="gap-2 shrink-0">
                            <MessageSquare className="h-4 w-4" />
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </CollapsibleTrigger>
                      </div>
                      <CollapsibleContent className="mt-4 pt-4 border-t">
                        <SuggestionComments suggestionId={suggestion.id} />
                      </CollapsibleContent>
                    </div>
                  </Collapsible>
                </Card>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
