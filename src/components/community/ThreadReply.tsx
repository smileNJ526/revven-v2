import { useState } from "react";
import { useVote } from "@/hooks/useForums";
import { UserProfileCard } from "@/components/community/UserProfileCard";
import { ReplyForm } from "@/components/community/ReplyForm";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowUp, ArrowDown, MessageSquare, CheckCircle, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ThreadReplyProps {
  reply: {
    id: string;
    content: string;
    user_id: string;
    created_at: string;
    upvote_count: number;
    downvote_count: number;
    is_accepted_answer: boolean;
    parent_reply_id: string | null;
  };
  threadId: string;
  isThreadOwner: boolean;
  onReply?: () => void;
  depth?: number;
}

export function ThreadReply({ reply, threadId, isThreadOwner, onReply, depth = 0 }: ThreadReplyProps) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const voteMutation = useVote();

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
  const canDelete = reply.user_id === user?.id || isAdmin;

  const deleteReply = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("forum_replies").delete().eq("id", reply.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Reply deleted");
      queryClient.invalidateQueries({ queryKey: ["thread-replies", threadId] });
    },
    onError: () => {
      toast.error("Failed to delete reply");
    },
  });

  const handleVote = (voteType: "up" | "down") => {
    voteMutation.mutate({ replyId: reply.id, voteType });
  };

  return (
    <Card className={`${reply.is_accepted_answer ? "border-green-500/30 bg-green-500/5" : ""} ${depth > 0 ? "ml-8" : ""}`}>
      <CardContent className="py-4">
        <div className="flex gap-4">
          {/* Vote Buttons */}
          <div className="flex flex-col items-center gap-1">
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7"
              onClick={() => handleVote("up")}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">
              {reply.upvote_count - reply.downvote_count}
            </span>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7"
              onClick={() => handleVote("down")}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <UserProfileCard userId={reply.user_id} compact inline />
              <span className="text-sm text-muted-foreground">
                {formatDistanceToNow(new Date(reply.created_at), { addSuffix: true })}
              </span>
              {reply.is_accepted_answer && (
                <Badge className="bg-green-500/20 text-green-500 border-green-500/30">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Accepted Answer
                </Badge>
              )}
            </div>

            <p className="text-sm whitespace-pre-wrap mb-3">{reply.content}</p>

            <div className="flex items-center gap-2">
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-xs"
                onClick={() => setShowReplyForm(!showReplyForm)}
              >
                <MessageSquare className="h-3 w-3 mr-1" />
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
                  <Trash2 className="h-3 w-3 mr-1" />
                  Delete
                </Button>
              )}
            </div>

            {showReplyForm && (
              <div className="mt-4">
                <ReplyForm 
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
  );
}
