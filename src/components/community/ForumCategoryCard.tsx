import { Link } from "react-router";
import { Card, CardContent } from "@/components/ui/card";
import { MessageSquare, ChevronRight } from "lucide-react";

interface ForumCategoryCardProps {
  category: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    icon: string;
    thread_count: number;
  };
}

export function ForumCategoryCard({ category }: ForumCategoryCardProps) {
  return (
    <Link to={`/forums/${category.slug}`}>
      <Card className="hover:bg-muted/50 transition-colors cursor-pointer h-24">
        <CardContent className="flex items-center gap-4 py-4 h-full">
          <div className="text-3xl w-10 flex-shrink-0 text-center">{category.icon}</div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold">{category.name}</h3>
            {category.description && (
              <p className="text-sm text-muted-foreground line-clamp-2">{category.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground flex-shrink-0">
            <MessageSquare className="h-4 w-4" />
            <span>{category.thread_count}</span>
          </div>
          <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0" />
        </CardContent>
      </Card>
    </Link>
  );
}
