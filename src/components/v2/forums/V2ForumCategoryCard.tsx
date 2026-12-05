import { Link } from "react-router";
import { MessageSquare, ChevronRight } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

/**
 * v2 port of src/components/community/ForumCategoryCard.tsx.
 * Strict parity: same fields (icon, name, description, thread_count) and the
 * same thread-count display. Navigation stays within the v2 shell —
 * /v2/forums/:slug (v1 uses /forums/:slug). Restyled with shadcn primitives +
 * v2 tokens only; whole card is a keyboard-operable link with a focus ring.
 */

interface V2ForumCategoryCardProps {
  category: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    icon: string;
    thread_count: number;
  };
}

export function V2ForumCategoryCard({ category }: V2ForumCategoryCardProps) {
  return (
    <Link
      to={`/v2/forums/${category.slug}`}
      className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Card className="h-24 cursor-pointer transition-colors hover:bg-muted/50">
        <CardContent className="flex h-full items-center gap-4 py-4">
          <div className="w-10 flex-shrink-0 text-center text-3xl" aria-hidden>
            {category.icon}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold">{category.name}</h3>
            {category.description && (
              <p className="line-clamp-2 text-sm text-muted-foreground">
                {category.description}
              </p>
            )}
          </div>
          <div className="flex flex-shrink-0 items-center gap-2 text-sm text-muted-foreground">
            <MessageSquare className="h-4 w-4" aria-hidden />
            <span>{category.thread_count}</span>
          </div>
          <ChevronRight
            className="h-5 w-5 flex-shrink-0 text-muted-foreground"
            aria-hidden
          />
        </CardContent>
      </Card>
    </Link>
  );
}
