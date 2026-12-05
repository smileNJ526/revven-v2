import { useState } from "react";
import { useParams, Link } from "react-router";
import { Plus, MessageSquare } from "lucide-react";

import { useForumCategories, useForumThreads } from "@/hooks/useForums";
import { useForumThreadsRealtime } from "@/hooks/useForumRealtime";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";
import { V2ForumThreadCard } from "@/components/v2/forums/V2ForumThreadCard";
import { V2CreateThreadForm } from "@/components/v2/forums/V2CreateThreadForm";

/**
 * v2 port of src/pages/ForumCategory.tsx (v1 route "/forums/:categorySlug").
 *
 * Strict data + UX parity with v1:
 *  - Category resolved from useForumCategories() by slug (same as v1).
 *  - Threads via useForumThreads(category?.id, sortBy) (queryKey
 *    ["forum-threads", categoryId, sortBy]; forum_threads select * + joined
 *    category; is_pinned desc then sort: hot=last_reply_at desc nullsLast,
 *    new=created_at desc, top=upvote_count desc; limit 50). Same "hot"|"new"|
 *    "top" tabs, same default "hot".
 *  - Realtime via useForumThreadsRealtime(category?.id) (channel
 *    "forum-threads-realtime", "*" on forum_threads -> invalidate
 *    ["forum-threads"]; cleaned up inside the hook on unmount). No duplicate
 *    subscription added here.
 *  - New-thread dialog with V2CreateThreadForm (forum_threads insert).
 *  - Loading = query isLoading (single spinner) -> V2LoadingState.
 *  - Same pinned/regular split (is_pinned), same "Pinned" section, same empty
 *    state with inline create action.
 *
 * The route param stays `categorySlug` to match v1; internal forum navigation
 * stays under /v2/forums. The Dialog content is portaled to <body> and escapes
 * the `.v2-theme` scope, so it is re-themed via useV2Shell() (cn v2-theme/dark
 * + zoom). Restyled with shadcn primitives + v2 tokens only; v1 files untouched.
 */

export default function V2ForumCategory() {
  return (
    <V2Layout>
      <V2ForumCategoryContent />
    </V2Layout>
  );
}

function V2ForumCategoryContent() {
  const { categorySlug } = useParams<{ categorySlug: string }>();
  const { isDark, scale } = useV2Shell();
  const [sortBy, setSortBy] = useState<"hot" | "new" | "top">("hot");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const { data: categories } = useForumCategories();
  const category = categories?.find((c) => c.slug === categorySlug);

  const { data: threads, isLoading } = useForumThreads(category?.id, sortBy);

  // Enable real-time updates for threads (channel cleaned up inside the hook).
  useForumThreadsRealtime(category?.id);

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        <V2LoadingState message="Loading threads…" />
      </main>
    );
  }

  if (!category) {
    return (
      <main className="mx-auto w-full px-4 py-8 text-center">
        <h1 className="mb-4 text-2xl font-bold">Category not found</h1>
        <Button asChild>
          <Link to="/v2/forums">Back to Forums</Link>
        </Button>
      </main>
    );
  }

  const pinnedThreads = threads?.filter((t) => t.is_pinned) || [];
  const regularThreads = threads?.filter((t) => !t.is_pinned) || [];

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      {/* Header */}
      <V2PageHeader
        title={
          <span className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden>
              {category.icon}
            </span>
            {category.name}
          </span>
        }
        description={category.description || undefined}
        breadcrumbs={[
          { label: "Community", to: "/v2/community-hub" },
          { label: "Forums", to: "/v2/forums" },
          { label: category.name },
        ]}
        actions={
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" aria-hidden />
                New Thread
              </Button>
            </DialogTrigger>
            <DialogContent
              className={cn("v2-theme max-w-2xl", isDark && "dark")}
              style={{ zoom: scale }}
            >
              <DialogHeader>
                <DialogTitle>Create New Thread</DialogTitle>
              </DialogHeader>
              <V2CreateThreadForm
                categoryId={category.id}
                onSuccess={() => setIsCreateOpen(false)}
              />
            </DialogContent>
          </Dialog>
        }
      />

      {/* Sort Tabs */}
      <Tabs
        value={sortBy}
        onValueChange={(v) => setSortBy(v as typeof sortBy)}
        className="mb-6"
      >
        <TabsList>
          <TabsTrigger value="hot">Hot</TabsTrigger>
          <TabsTrigger value="new">New</TabsTrigger>
          <TabsTrigger value="top">Top</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Pinned Threads */}
      {pinnedThreads.length > 0 && (
        <section className="mb-6" aria-label="Pinned threads">
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">
            Pinned
          </h3>
          <ul className="space-y-3">
            {pinnedThreads.map((thread) => (
              <li key={thread.id}>
                <V2ForumThreadCard thread={thread as never} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Regular Threads */}
      <ul className="space-y-3" aria-label="Threads">
        {regularThreads.map((thread) => (
          <li key={thread.id}>
            <V2ForumThreadCard thread={thread as never} />
          </li>
        ))}
      </ul>

      {!threads?.length && (
        <V2EmptyState
          icon={MessageSquare}
          title="No threads yet"
          description="Be the first to start a discussion!"
          action={
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" aria-hidden />
              Create Thread
            </Button>
          }
        />
      )}
    </main>
  );
}
