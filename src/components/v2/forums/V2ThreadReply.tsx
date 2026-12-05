import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { ArrowUp, ArrowDown, MessageSquare, CheckCircle, Trash2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { useVote } from "@/hooks/useForums";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2ForumUserProfile } from "@/components/v2/forums/V2ForumUserProfile";
import { V2ReplyForm } from "@/components/v2/forums/V2ReplyForm";

/**
 * v2 port of src/components/community/ThreadReply.tsx.
 *
 * Strict data parity with v1:
 *  - Vote via useVote() ({ replyId, voteType }).
 *  - Admin check via profiles_with_roles (queryKey ["user-profile", user.id]).
 *  - Delete via forum_replies delete + ["thread-replies", threadId]
 *    invalidation; canDelete = own reply OR admin.
 *  - Score display = upvote_count - downvote_count.
 *  - Accepted-answer badge, nested reply form (parent_reply_id), depth indent.
 *
 * Restyle only: v1's raw accepted-answer accent (border-green-500/30
 * bg-green-500/5, bg-green-500/20 text-green-500) is mapped to v2 primary
 * tokens. Delete toasts routed through v2Toast (v1 sonner never renders in /v2).
 */

export interface V2ForumReplyNode {
  id: string;
  content: string;
  user_id: string;
  created_at: string;
  upvote_count: number;
  downvote_count: number;
  is_accepted_answer: boolean;
  parent_reply_id: string | null;
  /** Child replies (built from parent_reply_id, same ordering as v1). */
  children?: V2ForumReplyNode[];
}

interface V2ThreadReplyProps {
  reply: V2ForumReplyNode;
  threadId: string;
  isThreadOwner: boolean;
  onReply?: () => void;
  depth?: number;
}

export function V2ThreadReply({
  reply,
  threadId,
  isThreadOwner,
  onReply,
  depth = 0,
}: V2ThreadReplyProps) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const voteMutation = useVote();

  // Check if user is admin (parity with v1 query).
  const { data: userProfile } = useQuery({
    queryKey: ["user-profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles_with_roles")
        .select("is_admin")
        .eq("id", user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  const isAdmin = userProfile?.is_admin;
  const canDelete = reply.user_id === user?.id || isAdmin;

  const deleteReply = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("forum_replies")
        .delete()
        .eq("id", reply.id);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Reply deleted" });
      queryClient.invalidateQueries({
        queryKey: ["thread-replies", threadId],
      });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete reply" });
    },
  });

  const handleVote = (voteType: "up" | "down") => {
    voteMutation.mutate({ replyId: reply.id, voteType });
  };

  const childReplies = reply.children ?? [];

  return (
    <div className={cn(depth > 0 && "ml-8", childReplies.length > 0 && "space-y-4")}>
    <Card
      className={cn(
        reply.is_accepted_answer && "border-primary/30 bg-primary/5",
      )}
    >
      <CardContent className="py-4">
        <div className="flex gap-4">
          {/* Vote Buttons */}
          <div className="flex flex-col items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => handleVote("up")}
              aria-label="Upvote reply"
            >
              <ArrowUp className="h-4 w-4" aria-hidden />
            </Button>
            <span className="text-sm font-medium">
              {reply.upvote_count - reply.downvote_count}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => handleVote("down")}
              aria-label="Downvote reply"
            >
              <ArrowDown className="h-4 w-4" aria-hidden />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1">
            <div className="mb-2 flex items-center gap-2">
              <V2ForumUserProfile userId={reply.user_id} compact inline />
              <span className="text-sm text-muted-foreground">
                {formatDistanceToNow(new Date(reply.created_at), {
                  addSuffix: true,
                })}
              </span>
              {reply.is_accepted_answer && (
                <Badge className="border-primary/30 bg-primary/20 text-primary">
                  <CheckCircle className="mr-1 h-3 w-3" aria-hidden />
                  Accepted Answer
                </Badge>
              )}
            </div>

            <p className="mb-3 whitespace-pre-wrap text-sm">{reply.content}</p>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs"
                onClick={() => setShowReplyForm(!showReplyForm)}
                aria-expanded={showReplyForm}
              >
                <MessageSquare className="mr-1 h-3 w-3" aria-hidden />
                Reply
              </Button>
              {canDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-destructive hover:text-destructive"
                  onClick={() => deleteReply.mutate()}
                  disabled={deleteReply.isPending}
                >
                  <Trash2 className="mr-1 h-3 w-3" aria-hidden />
                  Delete
                </Button>
              )}
            </div>

            {showReplyForm && (
              <div className="mt-4">
                <V2ReplyForm
                  threadId={threadId}
                  parentReplyId={reply.id}
                  onSuccess={() => setShowReplyForm(false)}
                  placeholder="Write a reply..."
                />
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>

      {childReplies.length > 0 && (
        <div className="space-y-4">
          {childReplies.map((child) => (
            <V2ThreadReply
              key={child.id}
              reply={child}
              threadId={threadId}
              isThreadOwner={isThreadOwner}
              onReply={onReply}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
