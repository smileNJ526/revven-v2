import { useState, useEffect } from "react";
import {
  Loader2,
  Calendar,
  Clock,
  Pencil,
  Save,
  X,
  AlertTriangle,
  RefreshCw,
  CalendarClock,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  getScheduledPosts,
  cancelScheduledPost,
  editScheduledPost,
  type ConnectedAccount,
} from "@/lib/late-api";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2SchedulingModal } from "./V2SchedulingModal";

interface V2ScheduledPostsViewProps {
  weekStart: Date;
  connectedAccounts?: ConnectedAccount[];
  profileId?: string;
  fallbackPosts?: any[];
  portalClass?: string;
  scale?: number;
}

/**
 * v2 port of src/components/content-calendar/ScheduledPostsView.tsx.
 * Same Late API calls (fetch/cancel/edit) + reschedule via V2SchedulingModal.
 * sonner -> v2Toast; raw yellow(draft)/green(scheduled) tokenized to
 * secondary/primary treatments preserving distinction.
 */
export const V2ScheduledPostsView = ({
  weekStart,
  connectedAccounts = [],
  profileId = "",
  fallbackPosts = [],
  portalClass,
  scale = 1,
}: V2ScheduledPostsViewProps) => {
  const [posts, setPosts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [reschedulePost, setReschedulePost] = useState<any | null>(null);

  const fetchPosts = async (isMounted = true) => {
    try {
      if (!profileId) {
        setPosts([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);

      const startDate = weekStart.toISOString().split("T")[0];
      const endDate = weekEnd.toISOString().split("T")[0];

      const scheduledPosts = await getScheduledPosts(
        startDate,
        endDate,
        profileId,
      );
      if (isMounted) {
        const mergedPosts = [...scheduledPosts, ...fallbackPosts].filter(
          (post, index, allPosts) =>
            post?._id &&
            allPosts.findIndex((candidate) => candidate?._id === post._id) ===
              index,
        );
        setPosts(mergedPosts);
      }
    } catch (error: any) {
      if (isMounted) {
        v2Toast.error({
          title: "Error",
          description: error.message || "Failed to load scheduled posts",
        });
      }
    } finally {
      if (isMounted) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    let isMounted = true;
    fetchPosts(isMounted);
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart, refreshKey, profileId, fallbackPosts]);

  const handleCancelPost = async (postId: string, day: string) => {
    const previousPosts = posts;

    try {
      setPosts((prevPosts) => prevPosts.filter((p) => p._id !== postId));

      await cancelScheduledPost(postId);

      v2Toast.success({
        title: "Post Cancelled",
        description: `${day}'s post has been cancelled`,
      });
    } catch (error: any) {
      setPosts(previousPosts);
      v2Toast.error({
        title: "Error",
        description: error.message || "Failed to cancel post",
      });
    }
  };

  const handleStartEdit = (post: any) => {
    setEditingPostId(post._id);
    setEditContent(post.content || "");
  };

  const handleCancelEdit = () => {
    setEditingPostId(null);
    setEditContent("");
  };

  const handleReschedule = (post: any) => {
    setReschedulePost(post);
  };

  const handleRescheduled = () => {
    setPosts((prevPosts) =>
      prevPosts.filter((p) => p._id !== reschedulePost?._id),
    );
    setReschedulePost(null);
    setRefreshKey((prev) => prev + 1);
    v2Toast.success({
      title: "✓ Post Rescheduled",
      description: "Your post has been rescheduled successfully.",
    });
  };

  const handleSaveEdit = async (postId: string) => {
    try {
      setIsSaving(true);
      const savedContent = editContent;

      const result = await editScheduledPost(postId, savedContent);
      console.log("Edit result:", result);

      setPosts((prevPosts) =>
        prevPosts.map((p) =>
          p._id === postId
            ? { ...p, content: savedContent, status: "draft" }
            : p,
        ),
      );

      setEditingPostId(null);
      setEditContent("");

      v2Toast({
        title: "⚠️ Post Moved to Draft",
        description:
          "Editing a post changes its status to Draft. Please reschedule it from the Generated Calendar tab.",
        duration: 8000,
      });
    } catch (error: any) {
      console.error("Edit post error:", error);
      v2Toast.error({
        title: "Error",
        description: error.message || "Failed to update post",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            📅 Scheduled Posts for This Calendar
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Draft posts warning banner */}
          {posts.some((p) => p.status === "draft") && (
            <div className="mb-4 p-3 rounded-lg border border-secondary/40 bg-secondary/10 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-secondary-foreground mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-sm">
                  Some posts need to be rescheduled
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Edited posts are moved to Draft status. Go to the "Generated
                  Calendar" tab to reschedule them.
                </p>
              </div>
            </div>
          )}

          {posts.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">
                No posts scheduled for this week yet.
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Go to the "Generated Calendar" tab to schedule posts
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => {
                const isDraft = post.status === "draft";
                return (
                  <Card
                    key={post._id}
                    className={`border-2 ${isDraft ? "border-secondary/50" : ""}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-3 flex-1">
                          <div className="flex items-center gap-3">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span className="font-semibold">
                              {formatDate(post.scheduledFor)}
                            </span>
                            <Clock className="h-4 w-4 text-muted-foreground ml-2" />
                            <span className="text-muted-foreground">
                              {formatTime(post.scheduledFor)}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {post.platforms?.map((platform: any) => (
                              <Badge
                                key={platform.accountId}
                                variant="secondary"
                              >
                                {platform.platform}
                              </Badge>
                            ))}
                          </div>

                          {/* Draft reschedule notice */}
                          {isDraft && editingPostId !== post._id && (
                            <div className="p-2 rounded-md bg-secondary/10 border border-secondary/20 flex items-center gap-2">
                              <RefreshCw className="h-4 w-4 text-secondary-foreground shrink-0" />
                              <span className="text-xs text-muted-foreground">
                                This post was edited and needs to be rescheduled
                                from the Generated Calendar tab.
                              </span>
                            </div>
                          )}

                          {/* Editable content area */}
                          {editingPostId === post._id ? (
                            <div className="space-y-2">
                              <Textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="min-h-[100px]"
                                aria-label="Edit post content"
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => handleSaveEdit(post._id)}
                                  disabled={isSaving}
                                >
                                  {isSaving ? (
                                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                  ) : (
                                    <Save className="h-3 w-3 mr-1" />
                                  )}
                                  Save
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={handleCancelEdit}
                                  disabled={isSaving}
                                >
                                  <X className="h-3 w-3 mr-1" />
                                  Discard
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground line-clamp-3">
                              {post.content}
                            </p>
                          )}

                          {/* Media preview */}
                          {post.mediaItems && post.mediaItems.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {post.mediaItems.map((media: any, idx: number) => (
                                <img
                                  key={idx}
                                  src={media.url}
                                  alt={`Attached media ${idx + 1}`}
                                  className="h-20 w-20 object-cover rounded-md border border-border"
                                />
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 ml-4">
                          {isDraft ? (
                            <Badge className="bg-secondary/20 text-secondary-foreground border border-secondary/30 hover:bg-secondary/30">
                              ⚠ Draft
                            </Badge>
                          ) : (
                            <Badge className="bg-primary/20 text-primary border border-primary/30 hover:bg-primary/30">
                              ✓ Scheduled
                            </Badge>
                          )}
                          {isDraft && editingPostId !== post._id && (
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => handleReschedule(post)}
                            >
                              <CalendarClock className="h-3 w-3 mr-1" />
                              Reschedule
                            </Button>
                          )}
                          {editingPostId !== post._id && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStartEdit(post)}
                            >
                              <Pencil className="h-3 w-3 mr-1" />
                              Edit
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleCancelPost(
                                post._id,
                                formatDate(post.scheduledFor),
                              )
                            }
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reschedule Modal */}
      {reschedulePost && connectedAccounts.length > 0 && (
        <V2SchedulingModal
          isOpen={!!reschedulePost}
          onClose={() => setReschedulePost(null)}
          onScheduled={handleRescheduled}
          dayData={{
            day: new Date(reschedulePost.scheduledFor).toLocaleDateString(
              "en-US",
              { weekday: "long" },
            ),
            caption: reschedulePost.content || "",
            bestPostTime: new Date(
              reschedulePost.scheduledFor,
            ).toLocaleTimeString("en-US", {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            }),
          }}
          connectedAccounts={connectedAccounts}
          profileId={profileId}
          useQueue={false}
          imageUrl={reschedulePost.mediaItems?.[0]?.url}
          portalClass={portalClass}
          scale={scale}
        />
      )}
    </div>
  );
};
