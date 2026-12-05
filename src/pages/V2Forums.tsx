import { MessageSquare } from "lucide-react";

import { useForumCategories } from "@/hooks/useForums";
import V2Layout from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";
import { V2ForumCategoryCard } from "@/components/v2/forums/V2ForumCategoryCard";
import { V2CommunityTabs } from "@/components/v2/community/V2CommunityTabs";

/**
 * v2 port of src/pages/Forums.tsx (Sidebar > Community > "Forums";
 * v1 route "/forums" -> Forums).
 *
 * Strict data + UX parity with v1:
 *  - Categories via useForumCategories() (queryKey ["forum-categories"];
 *    forum_categories select *, is_active=true, ordered display_order).
 *  - Loading = query isLoading (single spinner in v1) -> V2LoadingState.
 *  - Same categories grid + empty state (MessageSquare icon + copy).
 *
 * The v1 "back" link targets /community-hub; it points to the v2 community hub
 * (/v2/community-hub) to stay within the v2 shell (matches the
 * V2CommunityFeed convention). Internal forum navigation stays under /v2/forums.
 * Restyled with shadcn primitives + v2 semantic tokens only; v1 files untouched.
 */

export default function V2Forums() {
  return (
    <V2Layout>
      <V2ForumsContent />
    </V2Layout>
  );
}

function V2ForumsContent() {
  const { data: categories, isLoading } = useForumCategories();

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        <V2CommunityTabs />
        <V2LoadingState message="Loading forums…" />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <V2CommunityTabs />
      {/* Header */}
      <V2PageHeader
        title={
          <span className="flex items-center gap-2">
            <MessageSquare className="h-6 w-6 text-primary" aria-hidden />
            Community Forums
          </span>
        }
        description="Discuss, share knowledge, and help fellow creators"
        backTo="/v2/community-hub"
        backLabel="Back to Community Hub"
      />

      {/* Categories Grid */}
      <ul
        className="grid gap-4 md:grid-cols-2"
        aria-label="Forum categories"
      >
        {categories?.map((category) => (
          <li key={category.id}>
            <V2ForumCategoryCard category={category} />
          </li>
        ))}
      </ul>

      {!categories?.length && (
        <V2EmptyState
          icon={MessageSquare}
          title="No forum categories yet"
          description="Check back soon for community discussions"
        />
      )}
    </main>
  );
}
