import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type ToolConversation = {
  id: string;
  user_id: string;
  tool_id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type ToolMessage = {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

export function useToolConversations(toolId: string | undefined) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  // Fetch all conversations for this tool
  const { data: conversations = [], isLoading: conversationsLoading } = useQuery({
    queryKey: ["tool-conversations", toolId, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tool_conversations")
        .select("*")
        .eq("tool_id", toolId!)
        .eq("user_id", user!.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data as ToolConversation[];
    },
    enabled: !!toolId && !!user?.id,
  });

  // Fetch messages for the active conversation
  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ["tool-messages", activeConversationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tool_messages")
        .select("*")
        .eq("conversation_id", activeConversationId!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as ToolMessage[];
    },
    enabled: !!activeConversationId,
  });

  const createConversation = useCallback(async (): Promise<string | null> => {
    if (!toolId || !user?.id) return null;
    const { data, error } = await supabase
      .from("tool_conversations")
      .insert({ tool_id: toolId, user_id: user.id, title: "New Session" })
      .select("id")
      .single();
    if (error) {
      console.error("Failed to create conversation:", error);
      return null;
    }
    const id = data.id;
    setActiveConversationId(id);
    queryClient.invalidateQueries({ queryKey: ["tool-conversations", toolId, user.id] });
    return id;
  }, [toolId, user?.id, queryClient]);

  const saveMessage = useCallback(async (conversationId: string, role: "user" | "assistant", content: string) => {
    const { error } = await supabase
      .from("tool_messages")
      .insert({ conversation_id: conversationId, role, content });
    if (error) {
      console.error("Failed to save message:", error);
    }
    // Update the conversation's updated_at
    await supabase
      .from("tool_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId);
  }, []);

  const generateTitle = useCallback(async (conversationId: string, userMessage: string, assistantMessage: string) => {
    try {
      const { data } = await supabase.functions.invoke("chat-completion-title", {
        body: { userMessage, assistantMessage },
      });
      const title = data?.title || "New Session";
      await supabase
        .from("tool_conversations")
        .update({ title })
        .eq("id", conversationId);
      queryClient.invalidateQueries({ queryKey: ["tool-conversations", toolId, user?.id] });
    } catch (err) {
      console.error("Failed to generate title:", err);
    }
  }, [toolId, user?.id, queryClient]);

  const deleteConversation = useCallback(async (conversationId: string) => {
    await supabase.from("tool_messages").delete().eq("conversation_id", conversationId);
    await supabase.from("tool_conversations").delete().eq("id", conversationId);
    if (activeConversationId === conversationId) {
      setActiveConversationId(null);
    }
    queryClient.invalidateQueries({ queryKey: ["tool-conversations", toolId, user?.id] });
  }, [activeConversationId, toolId, user?.id, queryClient]);

  const selectConversation = useCallback((conversationId: string | null) => {
    setActiveConversationId(conversationId);
    if (conversationId) {
      queryClient.invalidateQueries({ queryKey: ["tool-messages", conversationId] });
    }
  }, [queryClient]);

  return {
    conversations,
    conversationsLoading,
    messages,
    messagesLoading,
    activeConversationId,
    createConversation,
    saveMessage,
    generateTitle,
    deleteConversation,
    selectConversation,
  };
}
