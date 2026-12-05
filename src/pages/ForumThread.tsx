import { useState } from "react";
import { useParams, Link, useNavigate } from "react-router";
import { Helmet } from "react-helmet-async";
import { useForumThread, useThreadReplies, useVote } from "@/hooks/useForums";
import { useForumRepliesRealtime } from "@/hooks/useForumRealtime";
import { ThreadReply } from "@/components/community/ThreadReply";
import { ReplyForm } from "@/components/community/ReplyForm";
import { UserProfileCard } from "@/components/community/UserProfileCard";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Loader2, ArrowLeft, ArrowUp, ArrowDown, MessageSquare, Eye, CheckCircle, Pin, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export default function ForumThread() {
  const { threadId } = useParams<{ threadId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  
  const { data: thread, isLoading: threadLoading } = useForumThread(threadId);
  const { data: replies, isLoading: repliesLoading } = useThreadReplies(threadId);
  const voteMutation = useVote();
  
  // Enable real-time updates for replies
  useForumRepliesRealtime(threadId);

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
  const canDeleteThread = thread?.user_id === user?.id || isAdmin;

  const deleteThread = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("forum_threads").delete().eq("id", threadId!);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Thread deleted");
      queryClient.invalidateQueries({ queryKey: ["forum-threads"] });
      navigate("/forums");
    },
    onError: () => {
      toast.error("Failed to delete thread");
    },
  });

  if (threadLoading || repliesLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!thread) {
    return (
      <div className="container mx-auto py-8 px-4 text-center">
        <h1 className="text-2xl font-bold mb-4">Thread not found</h1>
        <Link to="/forums">
          <Button>Back to Forums</Button>
        </Link>
      </div>
    );
  }

  const handleVote = (voteType: "up" | "down") => {
    voteMutation.mutate({ threadId: thread.id, voteType });
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <Helmet>
        <title>{`${thread.title} — Revven Forums`}</title>
        <meta name="description" content={(thread.content || thread.title).slice(0, 155)} />
        <link rel="canonical" href={`https://revven.com/forums/thread/${thread.id}`} />
        <meta property="og:title" content={`${thread.title} — Revven Forums`} />
        <meta property="og:description" content={(thread.content || thread.title).slice(0, 155)} />
        <meta property="og:url" content={`https://revven.com/forums/thread/${thread.id}`} />
        <meta property="og:type" content="article" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "DiscussionForumPosting",
          headline: thread.title,
          articleBody: thread.content,
          datePublished: thread.created_at,
          interactionStatistic: [
            { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: thread.upvote_count || 0 },
            { "@type": "InteractionCounter", interactionType: "https://schema.org/ViewAction", userInteractionCount: thread.view_count || 0 },
          ],
        })}</script>
      </Helmet>
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link to={`/forums/${(thread as any).category?.slug || thread.category_id}`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <Link to="/forums" className="text-muted-foreground hover:text-foreground">
          Forums
        </Link>
      </div>

      {/* Thread Content */}
      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-start gap-4">
            {/* Vote Buttons */}
            <div className="flex flex-col items-center gap-1">
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8"
                onClick={() => handleVote("up")}
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium">{thread.upvote_count}</span>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8"
                onClick={() => handleVote("down")}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            </div>

            {/* Title and Meta */}
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {thread.is_pinned && (
                  <Badge variant="secondary">
                    <Pin className="h-3 w-3 mr-1" />
                    Pinned
                  </Badge>
                )}
                {thread.is_solved && (
                  <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Solved
                  </Badge>
                )}
                {thread.is_locked && (
                  <Badge variant="destructive">Locked</Badge>
                )}
              </div>
              <h1 className="text-2xl font-bold mb-3">{thread.title}</h1>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Eye className="h-4 w-4" />
                  {thread.view_count} views
                </span>
                <span className="flex items-center gap-1">
                  <MessageSquare className="h-4 w-4" />
                  {thread.reply_count} replies
                </span>
                <span>
                  Posted {formatDistanceToNow(new Date(thread.created_at), { addSuffix: true })}
                </span>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="w-16 shrink-0">
              <UserProfileCard userId={thread.user_id} compact />
            </div>
            <div className="flex-1 prose prose-sm dark:prose-invert max-w-none">
              <p className="whitespace-pre-wrap">{thread.content}</p>
            </div>
          </div>
          {canDeleteThread && (
            <div className="mt-4 pt-4 border-t flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => deleteThread.mutate()}
                disabled={deleteThread.isPending}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Thread
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reply Form */}
      {!thread.is_locked && (
        <Card className="mb-8">
          <CardHeader>
            <h3 className="font-medium">Post a Reply</h3>
          </CardHeader>
          <CardContent>
            <ReplyForm threadId={thread.id} />
          </CardContent>
        </Card>
      )}

      {/* Replies */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium">
          {replies?.length || 0} {replies?.length === 1 ? "Reply" : "Replies"}
        </h3>
        
        {replies?.map((reply) => (
          <ThreadReply 
            key={reply.id} 
            reply={reply}
            threadId={thread.id}
            isThreadOwner={thread.user_id === user?.id}
            onReply={() => setReplyingTo(reply.id)}
          />
        ))}

        {!replies?.length && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No replies yet. Be the first to respond!
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
