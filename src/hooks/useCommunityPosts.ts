import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useEffect } from "react";

export type PostType = "tip" | "win" | "question" | "resource" | "general";

export function useCommunityPosts(postType?: PostType, limit = 50) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["community-posts", postType, limit],
    queryFn: async () => {
      let queryBuilder = supabase
        .from("community_posts")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);

      if (postType) {
        queryBuilder = queryBuilder.eq("post_type", postType);
      }

      const { data, error } = await queryBuilder;
      if (error) throw error;
      return data;
    },
  });

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel("community-posts-updates")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "community_posts",
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["community-posts"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return query;
}

export function useCreatePost() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ content, postType, imageUrls }: { content: string; postType: PostType; imageUrls?: string[] }) => {
      if (!user?.id) throw new Error("Must be logged in");

      const { error } = await supabase.from("community_posts").insert({
        user_id: user.id,
        content,
        post_type: postType,
        image_urls: imageUrls || [],
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      toast.success("Post created!");
    },
    onError: (error) => {
      console.error("Create post error:", error);
      toast.error("Failed to create post");
    },
  });
}

export function usePostReactions(postId: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["post-reactions", postId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("post_reactions")
        .select("*")
        .eq("post_id", postId);

      if (error) throw error;

      const userReaction = data.find((r) => r.user_id === user?.id);
      const reactionCounts = data.reduce((acc, r) => {
        acc[r.reaction_type] = (acc[r.reaction_type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      return { reactions: data, userReaction, reactionCounts };
    },
    enabled: !!postId,
  });
}

export function useReactToPost() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId, reactionType }: { postId: string; reactionType: string }) => {
      if (!user?.id) throw new Error("Must be logged in");

      // Check if reaction exists
      const { data: existing } = await supabase
        .from("post_reactions")
        .select("id, reaction_type")
        .eq("post_id", postId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (existing) {
        if (existing.reaction_type === reactionType) {
          // Remove reaction
          await supabase.from("post_reactions").delete().eq("id", existing.id);
        } else {
          // Update reaction
          await supabase.from("post_reactions").update({ reaction_type: reactionType }).eq("id", existing.id);
        }
      } else {
        // Create reaction
        await supabase.from("post_reactions").insert({
          post_id: postId,
          user_id: user.id,
          reaction_type: reactionType,
        });
      }
    },
    onSuccess: (_, { postId }) => {
      queryClient.invalidateQueries({ queryKey: ["post-reactions", postId] });
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
    },
  });
}

export function usePostComments(postId: string) {
  return useQuery({
    queryKey: ["post-comments", postId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("post_comments")
        .select("*")
        .eq("post_id", postId)
        .order("created_at");

      if (error) throw error;
      return data;
    },
    enabled: !!postId,
  });
}

export function useCreatePostComment() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId, content, parentCommentId }: { postId: string; content: string; parentCommentId?: string }) => {
      if (!user?.id) throw new Error("Must be logged in");

      const { error } = await supabase.from("post_comments").insert({
        post_id: postId,
        user_id: user.id,
        content,
        parent_comment_id: parentCommentId,
      });

      if (error) throw error;
    },
    onSuccess: (_, { postId }) => {
      queryClient.invalidateQueries({ queryKey: ["post-comments", postId] });
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
      toast.success("Comment added!");
    },
    onError: (error) => {
      console.error("Create comment error:", error);
      toast.error("Failed to add comment");
    },
  });
}
