import { useState } from "react";
import { useParams, Link } from "react-router";
import { useForumCategories, useForumThreads } from "@/hooks/useForums";
import { useForumThreadsRealtime } from "@/hooks/useForumRealtime";
import { ForumThreadCard } from "@/components/community/ForumThreadCard";
import { CreateThreadForm } from "@/components/community/CreateThreadForm";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Loader2, ArrowLeft, Plus, MessageSquare } from "lucide-react";

export default function ForumCategory() {
  const { categorySlug } = useParams<{ categorySlug: string }>();
  const [sortBy, setSortBy] = useState<"hot" | "new" | "top">("hot");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  
  const { data: categories } = useForumCategories();
  const category = categories?.find((c) => c.slug === categorySlug);
  
  const { data: threads, isLoading } = useForumThreads(category?.id, sortBy);
  
  // Enable real-time updates for threads
  useForumThreadsRealtime(category?.id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!category) {
    return (
      <div className="container mx-auto py-8 px-4 text-center">
        <h1 className="text-2xl font-bold mb-4">Category not found</h1>
        <Link to="/forums">
          <Button>Back to Forums</Button>
        </Link>
      </div>
    );
  }

  const pinnedThreads = threads?.filter((t) => t.is_pinned) || [];
  const regularThreads = threads?.filter((t) => !t.is_pinned) || [];

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link to="/forums">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">{category.icon}</span>
              <h1 className="text-2xl font-bold">{category.name}</h1>
            </div>
            {category.description && (
              <p className="text-muted-foreground">{category.description}</p>
            )}
          </div>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Thread
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Thread</DialogTitle>
            </DialogHeader>
            <CreateThreadForm 
              categoryId={category.id} 
              onSuccess={() => setIsCreateOpen(false)} 
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Sort Tabs */}
      <Tabs value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)} className="mb-6">
        <TabsList>
          <TabsTrigger value="hot">Hot</TabsTrigger>
          <TabsTrigger value="new">New</TabsTrigger>
          <TabsTrigger value="top">Top</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Pinned Threads */}
      {pinnedThreads.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-medium text-muted-foreground mb-3">Pinned</h3>
          <div className="space-y-3">
            {pinnedThreads.map((thread) => (
              <ForumThreadCard key={thread.id} thread={thread as any} />
            ))}
          </div>
        </div>
      )}

      {/* Regular Threads */}
      <div className="space-y-3">
        {regularThreads.map((thread) => (
          <ForumThreadCard key={thread.id} thread={thread as any} />
        ))}
      </div>

      {!threads?.length && (
        <Card>
          <CardContent className="py-12 text-center">
            <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No threads yet</h3>
            <p className="text-muted-foreground mb-4">
              Be the first to start a discussion!
            </p>
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Thread
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
