import { useState } from "react";
import { useCommunityPosts, PostType } from "@/hooks/useCommunityPosts";
import { CreatePostForm } from "@/components/community/CreatePostForm";
import { CommunityPostCard } from "@/components/community/CommunityPostCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, ArrowLeft, Newspaper } from "lucide-react";
import { Link } from "react-router";

export default function CommunityFeed() {
  const [filter, setFilter] = useState<PostType | "all">("all");
  const { data: posts, isLoading } = useCommunityPosts(filter === "all" ? undefined : filter);

  return (
    <div className="container mx-auto py-8 px-4 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link to="/community-hub">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Newspaper className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">Community Feed</h1>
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
          <CreatePostForm />
        </CardContent>
      </Card>

      {/* Filter Tabs */}
      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)} className="mb-6">
        <TabsList className="w-full flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="tip">💡 Tips</TabsTrigger>
          <TabsTrigger value="win">🎉 Wins</TabsTrigger>
          <TabsTrigger value="question">❓ Questions</TabsTrigger>
          <TabsTrigger value="resource">📚 Resources</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Posts Feed */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-4">
          {posts?.map((post) => (
            <CommunityPostCard key={post.id} post={post} />
          ))}
          {!posts?.length && (
            <Card>
              <CardContent className="py-12 text-center">
                <Newspaper className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No posts yet</h3>
                <p className="text-muted-foreground">
                  Be the first to share something with the community!
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
