import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  Heart,
  Flame,
  ThumbsUp,
  Sparkles,
  MessageCircle,
  Loader2,
  Send,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import {
  usePostReactions,
  useReactToPost,
  usePostComments,
  useCreatePostComment,
} from "@/hooks/useCommunityPosts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2FeedUserProfile } from "@/components/v2/feed/V2FeedUserProfile";

/**
 * v2 port of src/components/community/CommunityPostCard.tsx.
 *
 * Strict data parity with v1:
 *  - Reactions via usePostReactions/useReactToPost (post_reactions).
 *  - Comments via usePostComments/useCreatePostComment (post_comments).
 *  - Admin check via profiles_with_roles (queryKey ["user-profile", user.id]).
 *  - Delete via community_posts delete + ["community-posts"] invalidation.
 *  - canDelete = own post OR admin.
 *  - Same reaction set (like/love/fire/mindblown), same active-reaction
 *    highlight, same comment counts, same relative timestamp.
 *
 * Restyle only: v1's raw per-type / per-reaction color utilities
 * (text-blue-500, bg-amber-500/20, etc.) are mapped to tokenized treatments.
 * Post types keep visual distinction via distinct icons + a single active/muted
 * outline style; reaction highlight uses `text-primary` when selected. Delete
 * toasts routed through v2Toast (the v1 sonner store never renders in /v2).
 */

interface V2CommunityPostCardProps {
  post: {
    id: string;
    user_id: string;
    post_type: string;
    content: string;
    reactions_count: number;
    comments_count: number;
    created_at: string;
  };
}

const REACTION_ICONS: Record<string, LucideIcon> = {
  like: ThumbsUp,
  love: Heart,
  fire: Flame,
  mindblown: Sparkles,
};

/** Emoji prefix preserves v1's per-type distinction without raw colors. */
const POST_TYPE_EMOJI: Record<string, string> = {
  tip: "💡",
  win: "🎉",
  question: "❓",
  resource: "📚",
  general: "💬",
};

export function V2CommunityPostCard({ post }: V2CommunityPostCardProps) {
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: reactionData } = usePostReactions(post.id);
  const { data: comments, isLoading: loadingComments } = usePostComments(post.id);
  const reactToPost = useReactToPost();
  const createComment = useCreatePostComment();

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
  const canDelete = post.user_id === user?.id || isAdmin;

  const deletePost = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("community_posts")
        .delete()
        .eq("id", post.id);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Post deleted" });
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete post" });
    },
  });

  const handleReaction = (reactionType: string) => {
    reactToPost.mutate({ postId: post.id, reactionType });
  };

  const handleComment = () => {
    if (!newComment.trim()) return;
    createComment.mutate(
      { postId: post.id, content: newComment.trim() },
      {
        onSuccess: () => {
          setNewComment("");
          v2Toast.success({ title: "Comment added!" });
        },
        onError: (error) => {
          v2Toast.error({
            title: "Failed to add comment",
            description: error instanceof Error ? error.message : undefined,
          });
        },
      },
    );
  };

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <V2FeedUserProfile userId={post.user_id} />
                <Badge variant="outline" className="text-xs capitalize">
                  <span aria-hidden className="mr-1">
                    {POST_TYPE_EMOJI[post.post_type] || "💬"}
                  </span>
                  {post.post_type}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(post.created_at), {
                    addSuffix: true,
                  })}
                </span>
              </div>
              {canDelete && (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => deletePost.mutate()}
                  disabled={deletePost.isPending}
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  aria-label="Delete post"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </Button>
              )}
            </div>
            <p className="mt-2 whitespace-pre-wrap">{post.content}</p>
          </div>
        </div>
      </CardContent>

      <CardFooter className="flex flex-col items-stretch gap-3 pt-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            {Object.entries(REACTION_ICONS).map(([type, Icon]) => {
              const active =
                reactionData?.userReaction?.reaction_type === type;
              return (
                <Button
                  key={type}
                  variant="ghost"
                  size="sm"
                  onClick={() => handleReaction(type)}
                  className={cn("h-8 px-2", active && "text-primary")}
                  aria-pressed={active}
                  aria-label={`React ${type}`}
                >
                  <Icon className="mr-1 h-4 w-4" aria-hidden />
                  <span className="text-xs">
                    {reactionData?.reactionCounts?.[type] || 0}
                  </span>
                </Button>
              );
            })}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowComments(!showComments)}
            className="h-8"
            aria-expanded={showComments}
            aria-label="Toggle comments"
          >
            <MessageCircle className="mr-1 h-4 w-4" aria-hidden />
            <span className="text-xs">{comments?.length || 0}</span>
          </Button>
        </div>

        {showComments && (
          <div className="space-y-3 border-t pt-2">
            {loadingComments ? (
              <div className="flex justify-center py-2">
                <Loader2
                  className="h-4 w-4 animate-spin text-muted-foreground"
                  aria-hidden
                />
                <span className="sr-only">Loading comments</span>
              </div>
            ) : (
              <>
                {comments?.map((comment) => (
                  <div
                    key={comment.id}
                    className="flex items-start gap-2 text-sm"
                  >
                    <V2FeedUserProfile userId={comment.user_id} />
                    <span className="text-muted-foreground">
                      {comment.content}
                    </span>
                  </div>
                ))}
              </>
            )}

            <div className="flex gap-2">
              <Textarea
                placeholder="Add a comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="min-h-[60px] resize-none text-sm"
                aria-label="Add a comment"
              />
              <Button
                size="sm"
                onClick={handleComment}
                disabled={!newComment.trim() || createComment.isPending}
                aria-label="Send comment"
              >
                {createComment.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Send className="h-4 w-4" aria-hidden />
                )}
              </Button>
            </div>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
