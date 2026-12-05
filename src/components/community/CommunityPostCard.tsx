import { useState } from "react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { usePostReactions, useReactToPost, usePostComments, useCreatePostComment } from "@/hooks/useCommunityPosts";
import { UserProfileCard } from "@/components/community/UserProfileCard";
import { formatDistanceToNow } from "date-fns";
import { Heart, Flame, ThumbsUp, Sparkles, MessageCircle, Loader2, Send, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface CommunityPostCardProps {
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

const REACTION_ICONS: Record<string, { icon: React.ElementType; color: string }> = {
  like: { icon: ThumbsUp, color: "text-blue-500" },
  love: { icon: Heart, color: "text-red-500" },
  fire: { icon: Flame, color: "text-orange-500" },
  mindblown: { icon: Sparkles, color: "text-purple-500" },
};

const POST_TYPE_COLORS: Record<string, string> = {
  tip: "bg-amber-500/20 text-amber-500",
  win: "bg-emerald-500/20 text-emerald-500",
  question: "bg-blue-500/20 text-blue-500",
  resource: "bg-purple-500/20 text-purple-500",
  general: "bg-zinc-500/20 text-zinc-500",
};

export function CommunityPostCard({ post }: CommunityPostCardProps) {
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState("");
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: reactionData } = usePostReactions(post.id);
  const { data: comments, isLoading: loadingComments } = usePostComments(post.id);
  const reactToPost = useReactToPost();
  const createComment = useCreatePostComment();

  // Check if user is admin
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
      const { error } = await supabase.from("community_posts").delete().eq("id", post.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Post deleted");
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
    },
    onError: () => {
      toast.error("Failed to delete post");
    },
  });

  const handleReaction = (reactionType: string) => {
    reactToPost.mutate({ postId: post.id, reactionType });
  };

  const handleComment = () => {
    if (!newComment.trim()) return;
    createComment.mutate(
      { postId: post.id, content: newComment.trim() },
      { onSuccess: () => setNewComment("") }
    );
  };

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <UserProfileCard userId={post.user_id} inline />
                <Badge variant="outline" className={cn("text-xs", POST_TYPE_COLORS[post.post_type])}>
                  {post.post_type}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                </span>
              </div>
              {canDelete && (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => deletePost.mutate()}
                  disabled={deletePost.isPending}
                  className="h-7 w-7 text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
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
            {Object.entries(REACTION_ICONS).map(([type, { icon: Icon, color }]) => (
              <Button
                key={type}
                variant="ghost"
                size="sm"
                onClick={() => handleReaction(type)}
                className={cn(
                  "h-8 px-2",
                  reactionData?.userReaction?.reaction_type === type && color
                )}
              >
                <Icon className="h-4 w-4 mr-1" />
                <span className="text-xs">{reactionData?.reactionCounts?.[type] || 0}</span>
              </Button>
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowComments(!showComments)}
            className="h-8"
          >
            <MessageCircle className="h-4 w-4 mr-1" />
            <span className="text-xs">{comments?.length || 0}</span>
          </Button>
        </div>

        {showComments && (
          <div className="space-y-3 pt-2 border-t">
            {loadingComments ? (
              <div className="flex justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {comments?.map((comment) => (
                  <div key={comment.id} className="flex gap-2 text-sm items-start">
                    <UserProfileCard userId={comment.user_id} inline />
                    <span className="text-muted-foreground">{comment.content}</span>
                  </div>
                ))}
              </>
            )}

            <div className="flex gap-2">
              <Textarea
                placeholder="Add a comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="min-h-[60px] text-sm resize-none"
              />
              <Button size="sm" onClick={handleComment} disabled={!newComment.trim() || createComment.isPending}>
                {createComment.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
