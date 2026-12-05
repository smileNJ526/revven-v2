import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/SuggestionComments.tsx.
 * Same tables/queries/mutations, realtime subscription, and admin styling
 * semantics; restyled with v2 tokens + v2Toast. Do NOT modify the v1 file.
 */

interface V2SuggestionCommentsProps {
  suggestionId: string;
}

interface Comment {
  id: string;
  user_id: string;
  message: string;
  created_at: string;
  profiles: {
    display_name: string | null;
    email: string;
  } | null;
  is_admin: boolean;
}

export function V2SuggestionComments({ suggestionId }: V2SuggestionCommentsProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");

  // Fetch comments with profile and admin status
  const { data: comments = [], isLoading } = useQuery({
    queryKey: ["suggestion-comments", suggestionId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("suggestion_comments")
        .select("*")
        .eq("suggestion_id", suggestionId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      // Fetch profiles and roles separately
      const userIds = data.map((c) => c.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, email")
        .in("id", userIds);

      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds)
        .eq("role", "admin");

      // Combine data
      const enrichedComments = data.map((comment) => ({
        ...comment,
        profiles: profiles?.find((p) => p.id === comment.user_id) || null,
        is_admin: roles?.some((r) => r.user_id === comment.user_id) || false,
      }));

      return enrichedComments as Comment[];
    },
  });

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel(`comments-${suggestionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "suggestion_comments",
          filter: `suggestion_id=eq.${suggestionId}`,
        },
        () => {
          queryClient.invalidateQueries({
            queryKey: ["suggestion-comments", suggestionId],
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [suggestionId, queryClient]);

  // Send comment mutation
  const sendCommentMutation = useMutation({
    mutationFn: async (newMessage: string) => {
      const { error } = await supabase.from("suggestion_comments").insert({
        suggestion_id: suggestionId,
        user_id: user?.id,
        message: newMessage,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      setMessage("");
      queryClient.invalidateQueries({
        queryKey: ["suggestion-comments", suggestionId],
      });
      v2Toast.success({ title: "Comment sent" });
    },
    onError: (error: any) => {
      console.error("Send comment error:", error);
      v2Toast.error({ title: error.message || "Failed to send comment" });
    },
  });

  const handleSend = () => {
    if (!message.trim()) return;
    sendCommentMutation.mutate(message);
  };

  const isAdmin = (comment: Comment) => comment.is_admin;

  if (isLoading) {
    return <div className="text-sm text-muted-foreground">Loading comments...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Comments list */}
      {comments.length > 0 && (
        <div className="max-h-96 space-y-3 overflow-y-auto">
          {comments.map((comment) => (
            <div
              key={comment.id}
              className={cn(
                "flex gap-3 rounded-lg p-3",
                isAdmin(comment)
                  ? "border border-primary/20 bg-primary/5"
                  : "bg-muted/50",
              )}
            >
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback
                  className={cn(
                    isAdmin(comment) && "bg-primary text-primary-foreground",
                  )}
                >
                  {isAdmin(comment)
                    ? "A"
                    : comment.profiles?.display_name?.[0] || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-sm font-medium">
                    {isAdmin(comment)
                      ? "Admin"
                      : comment.profiles?.display_name || "User"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(comment.created_at), {
                      addSuffix: true,
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                  {comment.message}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {comments.length === 0 && (
        <p className="py-4 text-center text-sm text-muted-foreground">
          No comments yet. Start the conversation!
        </p>
      )}

      {/* Message input */}
      <div className="flex gap-2">
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write a message..."
          aria-label="Write a comment"
          className="min-h-[80px]"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <Button
          onClick={handleSend}
          disabled={!message.trim() || sendCommentMutation.isPending}
          size="icon"
          className="shrink-0"
          aria-label="Send comment"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
