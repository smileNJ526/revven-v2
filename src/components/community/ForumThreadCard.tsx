import { Link } from "react-router";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UserProfileCard } from "@/components/community/UserProfileCard";
import { MessageSquare, Eye, ArrowUp, Pin, Lock, CheckCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

interface ForumThreadCardProps {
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

export function ForumThreadCard({ thread }: ForumThreadCardProps) {
  return (
    <Link to={`/forums/thread/${thread.id}`}>
      <Card className={cn(
        "hover:bg-muted/50 transition-colors cursor-pointer",
        thread.is_pinned && "border-amber-500/50 bg-amber-500/5"
      )}>
        <CardContent className="py-4">
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                {thread.is_pinned && <Pin className="h-4 w-4 text-amber-500" />}
                {thread.is_locked && <Lock className="h-4 w-4 text-muted-foreground" />}
                {thread.is_solved && <CheckCircle className="h-4 w-4 text-emerald-500" />}
                <h3 className="font-semibold truncate">{thread.title}</h3>
              </div>
              <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{thread.content}</p>
              <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                {thread.category && (
                  <Badge variant="outline" className="text-xs">
                    {thread.category.icon} {thread.category.name}
                  </Badge>
                )}
                <span className="flex items-center gap-1">
                  by <UserProfileCard userId={thread.user_id} inline />
                </span>
                <span>{formatDistanceToNow(new Date(thread.created_at), { addSuffix: true })}</span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 text-sm text-muted-foreground shrink-0">
              <div className="flex items-center gap-1">
                <ArrowUp className="h-4 w-4" />
                <span>{thread.upvote_count}</span>
              </div>
              <div className="flex items-center gap-1">
                <MessageSquare className="h-4 w-4" />
                <span>{thread.reply_count}</span>
              </div>
              <div className="flex items-center gap-1">
                <Eye className="h-4 w-4" />
                <span>{thread.view_count}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
