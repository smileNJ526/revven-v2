import { useState } from "react";
import {
  Loader2,
  Send,
  Lightbulb,
  Trophy,
  HelpCircle,
  Link as LinkIcon,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";

import { useCreatePost, type PostType } from "@/hooks/useCommunityPosts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/community/CreatePostForm.tsx.
 * Strict parity: same useCreatePost() mutation (community_posts insert),
 * same post-type options, same content-trim validation, same reset on success.
 * The success/error sonner toasts are fired inside the shared useCreatePost
 * hook and are intentionally left as-is (data-layer parity, not modifying v1).
 * Restyled with shadcn primitives + v2 tokens.
 */

const POST_TYPES: { value: PostType; label: string; icon: LucideIcon }[] = [
  { value: "tip", label: "Tip", icon: Lightbulb },
  { value: "win", label: "Win", icon: Trophy },
  { value: "question", label: "Question", icon: HelpCircle },
  { value: "resource", label: "Resource", icon: LinkIcon },
  { value: "general", label: "General", icon: MessageSquare },
];

export function V2CreatePostForm() {
  const [content, setContent] = useState("");
  const [postType, setPostType] = useState<PostType>("general");
  const createPost = useCreatePost();

  const handleSubmit = () => {
    if (!content.trim()) return;

    createPost.mutate(
      { content: content.trim(), postType },
      {
        onSuccess: () => {
          setContent("");
          setPostType("general");
          v2Toast.success({ title: "Post created!" });
        },
        onError: (error) => {
          v2Toast.error({
            title: "Failed to create post",
            description: error instanceof Error ? error.message : undefined,
          });
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      <Textarea
        placeholder="Share something with the community..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="min-h-[100px] resize-none"
        aria-label="Post content"
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <ToggleGroup
          type="single"
          value={postType}
          onValueChange={(v) => v && setPostType(v as PostType)}
        >
          {POST_TYPES.map((type) => (
            <ToggleGroupItem
              key={type.value}
              value={type.value}
              size="sm"
              className="gap-1 text-xs"
            >
              <type.icon className="h-3 w-3" aria-hidden />
              {type.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <Button
          onClick={handleSubmit}
          disabled={!content.trim() || createPost.isPending}
        >
          {createPost.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <>
              <Send className="mr-2 h-4 w-4" aria-hidden />
              Post
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
