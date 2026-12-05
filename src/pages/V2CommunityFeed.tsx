import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Newspaper } from "lucide-react";

import { useCommunityPosts, type PostType } from "@/hooks/useCommunityPosts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import V2Layout from "@/components/v2/V2Layout";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { V2CreatePostForm } from "@/components/v2/feed/V2CreatePostForm";
import { V2CommunityPostCard } from "@/components/v2/feed/V2CommunityPostCard";
import { V2CommunityTabs } from "@/components/v2/community/V2CommunityTabs";

/**
 * v2 port of src/pages/CommunityFeed.tsx (Sidebar > Community > "Feed";
 * v1 route "/feed" -> CommunityFeed).
 *
 * Strict data + UX parity with v1:
 *  - Posts via useCommunityPosts(filter === "all" ? undefined : filter)
 *    (queryKey ["community-posts", postType, limit(=50)]; community_posts
 *    select *, ordered is_pinned desc then created_at desc, limit 50, optional
 *    .eq post_type). Same hook, same params — including the built-in realtime
 *    subscription (channel "community-posts-updates", INSERT on community_posts
 *    -> invalidate ["community-posts"]) which is cleaned up on unmount inside
 *    the hook. No duplicate subscription is added here.
 *  - Same filter tabs (All / Tips / Wins / Questions / Resources) driving the
 *    same PostType | "all" state, same default "all".
 *  - Create post form (community_posts insert) + post cards (reactions,
 *    comments, admin/own delete) ported 1:1 to v2 components.
 *  - Loading = query isLoading (single spinner in v1) -> V2LoadingState.
 *  - Empty state preserved (Newspaper icon + copy).
 *
 * The "back" link targets /community-hub in v1; it points to the v2 community
 * hub (/v2/community-hub) to stay within the v2 shell.
 * Restyled with shadcn primitives + v2 semantic tokens only; v1 files untouched.
 */

export default function V2CommunityFeed() {
  return (
    <V2Layout>
      <V2CommunityFeedContent />
    </V2Layout>
  );
}

function V2CommunityFeedContent() {
  const [filter, setFilter] = useState<PostType | "all">("all");
  const { data: posts, isLoading } = useCommunityPosts(
    filter === "all" ? undefined : filter,
  );

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <V2CommunityTabs />
      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild aria-label="Go back">
          <Link to="/v2/community-hub">
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
        </Button>
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Newspaper className="h-6 w-6 text-primary" aria-hidden />
            <h1 className="text-3xl font-semibold tracking-tight">
              Community Feed
            </h1>
          </div>
          <p className="text-muted-foreground">
            Tips, wins, questions, and updates from the community
          </p>
        </div>
      </div>

      {/* Create Post */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Share Something</CardTitle>
        </CardHeader>
        <CardContent>
          <V2CreatePostForm />
        </CardContent>
      </Card>

      {/* Filter Tabs */}
      <Tabs
        value={filter}
        onValueChange={(v) => setFilter(v as typeof filter)}
        className="mb-6"
      >
        <TabsList className="flex h-auto w-full flex-wrap gap-1 p-1">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="tip">💡 Tips</TabsTrigger>
          <TabsTrigger value="win">🎉 Wins</TabsTrigger>
          <TabsTrigger value="question">❓ Questions</TabsTrigger>
          <TabsTrigger value="resource">📚 Resources</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Posts Feed */}
      {isLoading ? (
        <V2LoadingState message="Loading feed…" />
      ) : (
        <ul className="space-y-4" aria-label="Community posts">
          {posts?.map((post) => (
            <li key={post.id}>
              <V2CommunityPostCard post={post} />
            </li>
          ))}
          {!posts?.length && (
            <li>
              <Card>
                <CardContent className="py-12 text-center">
                  <Newspaper
                    className="mx-auto mb-4 h-12 w-12 text-muted-foreground"
                    aria-hidden
                  />
                  <h3 className="mb-2 text-lg font-medium">No posts yet</h3>
                  <p className="text-muted-foreground">
                    Be the first to share something with the community!
                  </p>
                </CardContent>
              </Card>
            </li>
          )}
        </ul>
      )}
    </main>
  );
}
