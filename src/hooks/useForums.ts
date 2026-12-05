import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export function useForumCategories() {
  return useQuery({
    queryKey: ["forum-categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forum_categories")
        .select("*")
        .eq("is_active", true)
        .order("display_order");

      if (error) throw error;
      return data;
    },
  });
}

export function useForumThreads(categoryId?: string, sortBy: "hot" | "new" | "top" = "new") {
  return useQuery({
    queryKey: ["forum-threads", categoryId, sortBy],
    queryFn: async () => {
      let query = supabase
        .from("forum_threads")
        .select(`
          *,
          category:category_id (id, name, slug, icon)
        `);

      if (categoryId) {
        query = query.eq("category_id", categoryId);
      }

      // Apply sorting
      query = query.order("is_pinned", { ascending: false });
      if (sortBy === "new") {
        query = query.order("created_at", { ascending: false });
      } else if (sortBy === "top") {
        query = query.order("upvote_count", { ascending: false });
      } else {
        query = query.order("last_reply_at", { ascending: false, nullsFirst: false });
      }

      const { data, error } = await query.limit(50);
      if (error) throw error;
      return data;
    },
  });
}

export function useForumThread(threadId?: string) {
  return useQuery({
    queryKey: ["forum-thread", threadId],
    queryFn: async () => {
      if (!threadId) return null;
      
      const { data, error } = await supabase
        .from("forum_threads")
        .select(`
          *,
          category:category_id (id, name, slug, icon)
        `)
        .eq("id", threadId)
        .single();

      if (error) throw error;

      // Increment view count
      await supabase
        .from("forum_threads")
        .update({ view_count: (data.view_count || 0) + 1 })
        .eq("id", threadId);

      return data;
    },
    enabled: !!threadId,
  });
}

export function useThreadReplies(threadId?: string) {
  return useQuery({
    queryKey: ["thread-replies", threadId],
    queryFn: async () => {
      if (!threadId) return [];
      
      const { data, error } = await supabase
        .from("forum_replies")
        .select("*")
        .eq("thread_id", threadId)
        .order("created_at");

      if (error) throw error;
      return data;
    },
    enabled: !!threadId,
  });
}

export function useCreateThread() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ categoryId, title, content }: { categoryId: string; title: string; content: string }) => {
      if (!user?.id) throw new Error("Must be logged in");

      const { data, error } = await supabase
        .from("forum_threads")
        .insert({
          category_id: categoryId,
          user_id: user.id,
          title,
          content,
        })
        .select("id")
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forum-threads"] });
      queryClient.invalidateQueries({ queryKey: ["forum-categories"] });
      toast.success("Thread created!");
    },
    onError: (error) => {
      console.error("Create thread error:", error);
      toast.error("Failed to create thread");
    },
  });
}

export function useCreateReply() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ threadId, content, parentReplyId }: { threadId: string; content: string; parentReplyId?: string }) => {
      if (!user?.id) throw new Error("Must be logged in");

      const { error } = await supabase
        .from("forum_replies")
        .insert({
          thread_id: threadId,
          user_id: user.id,
          content,
          parent_reply_id: parentReplyId,
        });

      if (error) throw error;
    },
    onSuccess: (_, { threadId }) => {
      queryClient.invalidateQueries({ queryKey: ["thread-replies", threadId] });
      queryClient.invalidateQueries({ queryKey: ["forum-thread", threadId] });
      toast.success("Reply posted!");
    },
    onError: (error) => {
      console.error("Create reply error:", error);
      toast.error("Failed to post reply");
    },
  });
}

export function useVote() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ threadId, replyId, voteType }: { threadId?: string; replyId?: string; voteType: "up" | "down" }) => {
      if (!user?.id) throw new Error("Must be logged in");

      // Check if vote exists
      let query = supabase.from("forum_votes").select("id, vote_type");
      if (threadId) query = query.eq("thread_id", threadId);
      if (replyId) query = query.eq("reply_id", replyId);
      query = query.eq("user_id", user.id);

      const { data: existing } = await query.maybeSingle();

      if (existing) {
        if (existing.vote_type === voteType) {
          // Remove vote
          await supabase.from("forum_votes").delete().eq("id", existing.id);
        } else {
          // Update vote
          await supabase.from("forum_votes").update({ vote_type: voteType }).eq("id", existing.id);
        }
      } else {
        // Create vote
        await supabase.from("forum_votes").insert({
          user_id: user.id,
          thread_id: threadId,
          reply_id: replyId,
          vote_type: voteType,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forum-threads"] });
      queryClient.invalidateQueries({ queryKey: ["thread-replies"] });
    },
  });
}
