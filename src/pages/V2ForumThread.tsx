import { Fragment, useState } from "react";
import { useParams, Link, useNavigate } from "react-router";
import { Helmet } from "react-helmet-async";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowUp,
  ArrowDown,
  MessageSquare,
  Eye,
  CheckCircle,
  Pin,
  Trash2,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { useForumThread, useThreadReplies, useVote } from "@/hooks/useForums";
import { useForumRepliesRealtime } from "@/hooks/useForumRealtime";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import V2Layout from "@/components/v2/V2Layout";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2ForumUserProfile } from "@/components/v2/forums/V2ForumUserProfile";
import {
  V2ThreadReply,
  type V2ForumReplyNode,
} from "@/components/v2/forums/V2ThreadReply";
import { V2ReplyForm } from "@/components/v2/forums/V2ReplyForm";

/**
 * v2 port of src/pages/ForumThread.tsx (v1 route "/forums/thread/:threadId").
 *
 * Strict data + UX parity with v1:
 *  - Thread via useForumThread(threadId) (queryKey ["forum-thread", threadId];
 *    forum_threads select * + joined category; .single; then increments
 *    view_count by 1 as a side-effect of the query fn — preserved verbatim by
 *    reusing the shared hook).
 *  - Replies via useThreadReplies(threadId) (queryKey ["thread-replies",
 *    threadId]; forum_replies select *, eq thread_id, ordered created_at asc).
 *  - Realtime via useForumRepliesRealtime(threadId) (channel
 *    `thread-replies-${threadId}`, INSERT on forum_replies filtered by
 *    thread_id -> invalidate ["thread-replies", threadId] +
 *    ["forum-thread", threadId]; cleaned up inside the hook).
 *  - Vote via useVote() ({ threadId, voteType }).
 *  - Admin check via profiles_with_roles (queryKey ["user-profile", user.id]).
 *  - Delete thread via forum_threads delete + ["forum-threads"] invalidation,
 *    then navigate to forums; canDeleteThread = own thread OR admin.
 *  - Locked thread hides the reply form (guard preserved).
 *  - Loading = threadLoading || repliesLoading (single spinner) ->
 *    V2LoadingState. Not-found state preserved.
 *  - Helmet SEO block preserved (canonical/og point at v2 forum thread URL).
 *
 * Restyle only: v1's raw solved-badge colors (bg-green-500/10 text-green-500
 * border-green-500/20) are mapped to v2 primary tokens; locked uses the
 * destructive badge variant. Delete toasts routed through v2Toast (v1 sonner
 * never renders in /v2). Internal forum navigation stays under /v2/forums.
 */

export default function V2ForumThread() {
  return (
    <V2Layout>
      <V2ForumThreadContent />
    </V2Layout>
  );
}

function V2ForumThreadContent() {
  const { threadId } = useParams<{ threadId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [, setReplyingTo] = useState<string | null>(null);

  const { data: thread, isLoading: threadLoading } = useForumThread(threadId);
  const { data: replies, isLoading: repliesLoading } =
    useThreadReplies(threadId);
  const voteMutation = useVote();

  // Enable real-time updates for replies (channel cleaned up inside the hook).
  useForumRepliesRealtime(threadId);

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
  const canDeleteThread = thread?.user_id === user?.id || isAdmin;

  const deleteThread = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("forum_threads")
        .delete()
        .eq("id", threadId!);
      if (error) throw error;
    },
    onSuccess: () => {
      v2Toast.success({ title: "Thread deleted" });
      queryClient.invalidateQueries({ queryKey: ["forum-threads"] });
      navigate("/v2/forums");
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete thread" });
    },
  });

  if (threadLoading || repliesLoading) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <V2LoadingState message="Loading thread…" />
      </main>
    );
  }

  if (!thread) {
    return (
      <main className="mx-auto w-full px-4 py-8 text-center">
        <h1 className="mb-4 text-2xl font-bold">Thread not found</h1>
        <Button asChild>
          <Link to="/v2/forums">Back to Forums</Link>
        </Button>
      </main>
    );
  }

  const handleVote = (voteType: "up" | "down") => {
    voteMutation.mutate({ threadId: thread.id, voteType });
  };

  const category = (
    thread as { category?: { slug?: string; name?: string } }
  ).category;
  const categorySlug = category?.slug;
  const categoryName = category?.name;

  // Breadcrumb trail: Community > Forums > (category, only if slug known) >
  // thread title. The category level is omitted when the slug isn't available
  // in the thread data (can't build a valid /v2/forums/<slug> link).
  const breadcrumbs: { label: string; to?: string }[] = [
    { label: "Community", to: "/v2/community-hub" },
    { label: "Forums", to: "/v2/forums" },
    ...(categorySlug
      ? [
          {
            label: categoryName || "Category",
            to: `/v2/forums/${categorySlug}`,
          },
        ]
      : []),
    { label: thread.title },
  ];

  // Build the reply hierarchy from parent_reply_id, preserving v1's created_at
  // ascending ordering (from useThreadReplies) at every level. Every reply is
  // rendered exactly once: replies with no parent (or an orphaned parent not in
  // the result set) become top-level roots, and children nest under parents.
  const replyRoots: V2ForumReplyNode[] = (() => {
    const flat = (replies ?? []) as V2ForumReplyNode[];
    const nodes = new Map<string, V2ForumReplyNode>();
    flat.forEach((r) => nodes.set(r.id, { ...r, children: [] }));

    const roots: V2ForumReplyNode[] = [];
    flat.forEach((r) => {
      const node = nodes.get(r.id)!;
      const parent = r.parent_reply_id
        ? nodes.get(r.parent_reply_id)
        : undefined;
      if (parent) {
        parent.children!.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  })();

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <Helmet>
        <title>{`${thread.title} — Revven Forums`}</title>
        <meta
          name="description"
          content={(thread.content || thread.title).slice(0, 155)}
        />
        <link
          rel="canonical"
          href={`https://revven.com/v2/forums/thread/${thread.id}`}
        />
        <meta
          property="og:title"
          content={`${thread.title} — Revven Forums`}
        />
        <meta
          property="og:description"
          content={(thread.content || thread.title).slice(0, 155)}
        />
        <meta
          property="og:url"
          content={`https://revven.com/v2/forums/thread/${thread.id}`}
        />
        <meta property="og:type" content="article" />
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "DiscussionForumPosting",
            headline: thread.title,
            articleBody: thread.content,
            datePublished: thread.created_at,
            interactionStatistic: [
              {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/LikeAction",
                userInteractionCount: thread.upvote_count || 0,
              },
              {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/ViewAction",
                userInteractionCount: thread.view_count || 0,
              },
            ],
          })}
        </script>
      </Helmet>

      {/* Breadcrumb trail */}
      <Breadcrumb className="mb-6">
        <BreadcrumbList>
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <Fragment key={index}>
                <BreadcrumbItem>
                  {crumb.to ? (
                    <BreadcrumbLink asChild>
                      <Link to={crumb.to}>{crumb.label}</Link>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="max-w-[16rem] truncate">
                      {crumb.label}
                    </BreadcrumbPage>
                  )}
                </BreadcrumbItem>
                {!isLast && <BreadcrumbSeparator />}
              </Fragment>
            );
          })}
        </BreadcrumbList>
      </Breadcrumb>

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
                aria-label="Upvote thread"
              >
                <ArrowUp className="h-4 w-4" aria-hidden />
              </Button>
              <span className="text-sm font-medium">{thread.upvote_count}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleVote("down")}
                aria-label="Downvote thread"
              >
                <ArrowDown className="h-4 w-4" aria-hidden />
              </Button>
            </div>

            {/* Title and Meta */}
            <div className="flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {thread.is_pinned && (
                  <Badge variant="secondary">
                    <Pin className="mr-1 h-3 w-3" aria-hidden />
                    Pinned
                  </Badge>
                )}
                {thread.is_solved && (
                  <Badge className="border-primary/20 bg-primary/10 text-primary">
                    <CheckCircle className="mr-1 h-3 w-3" aria-hidden />
                    Solved
                  </Badge>
                )}
                {thread.is_locked && (
                  <Badge variant="destructive">Locked</Badge>
                )}
              </div>
              <h1 className="mb-3 text-2xl font-bold">{thread.title}</h1>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Eye className="h-4 w-4" aria-hidden />
                  {thread.view_count} views
                </span>
                <span className="flex items-center gap-1">
                  <MessageSquare className="h-4 w-4" aria-hidden />
                  {thread.reply_count} replies
                </span>
                <span>
                  Posted{" "}
                  {formatDistanceToNow(new Date(thread.created_at), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="w-16 shrink-0">
              <V2ForumUserProfile userId={thread.user_id} compact />
            </div>
            <div className="prose prose-sm max-w-none flex-1 dark:prose-invert">
              <p className="whitespace-pre-wrap">{thread.content}</p>
            </div>
          </div>
          {canDeleteThread && (
            <div className="mt-4 flex justify-end border-t pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => deleteThread.mutate()}
                disabled={deleteThread.isPending}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                Delete Thread
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reply Form (hidden when thread is locked) */}
      {!thread.is_locked && (
        <Card className="mb-8">
          <CardHeader>
            <h3 className="font-medium">Post a Reply</h3>
          </CardHeader>
          <CardContent>
            <V2ReplyForm threadId={thread.id} ariaLabel="Post a reply" />
          </CardContent>
        </Card>
      )}

      {/* Replies */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium">
          {replies?.length || 0} {replies?.length === 1 ? "Reply" : "Replies"}
        </h3>

        {replyRoots.map((reply) => (
          <V2ThreadReply
            key={reply.id}
            reply={reply}
            threadId={thread.id}
            isThreadOwner={thread.user_id === user?.id}
            onReply={() => setReplyingTo(reply.id)}
          />
        ))}

        {!replies?.length && (
          <V2EmptyState
            icon={MessageSquare}
            title="No replies yet"
            description="Be the first to respond!"
          />
        )}
      </div>
    </main>
  );
}
