import { useForumCategories } from "@/hooks/useForums";
import { ForumCategoryCard } from "@/components/community/ForumCategoryCard";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, MessageSquare, ArrowLeft } from "lucide-react";
import { Link } from "react-router";

export default function Forums() {
  const { data: categories, isLoading } = useForumCategories();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link to="/community-hub">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">Community Forums</h1>
          </div>
          <p className="text-muted-foreground">
            Discuss, share knowledge, and help fellow creators
          </p>
        </div>
      </div>

      {/* Categories Grid */}
      <div className="grid md:grid-cols-2 gap-4">
        {categories?.map((category) => (
          <ForumCategoryCard key={category.id} category={category} />
        ))}
      </div>

      {!categories?.length && (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No forum categories yet</h3>
            <p className="text-muted-foreground">
              Check back soon for community discussions
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}