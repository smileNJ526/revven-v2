import { Link } from "react-router";
import { MessageSquare, Eye, ArrowUp, Pin, Lock, CheckCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { V2ForumUserProfile } from "@/components/v2/forums/V2ForumUserProfile";

/**
 * v2 port of src/components/community/ForumThreadCard.tsx.
 *
 * Strict parity: same fields, same pinned/locked/solved icon flags, same
 * category badge + author inline profile + relative timestamp, same upvote /
 * reply / view counters. Navigation stays within the v2 shell —
 * /v2/forums/thread/:id (v1 uses /forums/thread/:id).
 *
 * Restyle only: v1's raw pinned accent (border-amber-500/50 bg-amber-500/5,
 * text-amber-500, text-emerald-500) is mapped to v2 tokens — pinned rows use a
 * primary-tinted border/background, and the pinned/solved icons use primary.
 */

interface V2ForumThreadCardProps {
  thread: {
    id: string;
    title: string;
    content: string;
    user_id: string;
    is_pinned: boolean;
    is_locked: boolean;
    is_solved: boolean;
    view_count: number;
    reply_count: number;
    upvote_count: number;
    created_at: string;
    last_reply_at: string | null;
    category: { id: string; name: string; slug: string; icon: string } | null;
  };
}

export function V2ForumThreadCard({ thread }: V2ForumThreadCardProps) {
  return (
    <Link
      to={`/v2/forums/thread/${thread.id}`}
      className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Card
        className={cn(
          "cursor-pointer transition-colors hover:bg-muted/50",
          thread.is_pinned && "border-primary/40 bg-primary/5",
        )}
      >
        <CardContent className="py-4">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                {thread.is_pinned && (
                  <Pin className="h-4 w-4 text-primary" aria-label="Pinned" />
                )}
                {thread.is_locked && (
                  <Lock
                    className="h-4 w-4 text-muted-foreground"
                    aria-label="Locked"
                  />
                )}
                {thread.is_solved && (
                  <CheckCircle
                    className="h-4 w-4 text-primary"
                    aria-label="Solved"
                  />
                )}
                <h3 className="truncate font-semibold">{thread.title}</h3>
              </div>
              <p className="mb-2 line-clamp-2 text-sm text-muted-foreground">
                {thread.content}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                {thread.category && (
                  <Badge variant="outline" className="text-xs">
                    <span aria-hidden>{thread.category.icon}</span>{" "}
                    {thread.category.name}
                  </Badge>
                )}
                <span className="flex items-center gap-1">
                  by <V2ForumUserProfile userId={thread.user_id} inline />
                </span>
                <span>
                  {formatDistanceToNow(new Date(thread.created_at), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <ArrowUp className="h-4 w-4" aria-hidden />
                <span>{thread.upvote_count}</span>
                <span className="sr-only">upvotes</span>
              </div>
              <div className="flex items-center gap-1">
                <MessageSquare className="h-4 w-4" aria-hidden />
                <span>{thread.reply_count}</span>
                <span className="sr-only">replies</span>
              </div>
              <div className="flex items-center gap-1">
                <Eye className="h-4 w-4" aria-hidden />
                <span>{thread.view_count}</span>
                <span className="sr-only">views</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
