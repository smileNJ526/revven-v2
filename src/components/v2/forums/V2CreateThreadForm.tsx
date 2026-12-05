import { useState } from "react";
import { Loader2 } from "lucide-react";

import { useCreateThread } from "@/hooks/useForums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/community/CreateThreadForm.tsx.
 *
 * Strict parity: same useCreateThread() mutation (forum_threads insert with
 * category_id/user_id/title/content, ["forum-threads"] + ["forum-categories"]
 * invalidation), same title/content-trim validation, same reset + onSuccess
 * close on success, same maxLength(200)/rows(8).
 *
 * Toast parity: the shared useCreateThread hook fires sonner toasts internally,
 * which never render in the /v2 shell, so per-call onSuccess/onError callbacks
 * fire v2Toast at this v2 callsite (established V2CreatePostForm pattern).
 * Restyled with shadcn primitives + v2 tokens only.
 */

interface V2CreateThreadFormProps {
  categoryId: string;
  onSuccess?: () => void;
}

export function V2CreateThreadForm({
  categoryId,
  onSuccess,
}: V2CreateThreadFormProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const createThread = useCreateThread();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !content.trim()) {
      v2Toast.error({ title: "Please fill in all fields" });
      return;
    }

    createThread.mutate(
      {
        categoryId,
        title: title.trim(),
        content: content.trim(),
      },
      {
        onSuccess: () => {
          setTitle("");
          setContent("");
          v2Toast.success({ title: "Thread created successfully!" });
          onSuccess?.();
        },
        onError: () => {
          v2Toast.error({ title: "Failed to create thread" });
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="v2-thread-title">Title</Label>
        <Input
          id="v2-thread-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter a descriptive title..."
          maxLength={200}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="v2-thread-content">Content</Label>
        <Textarea
          id="v2-thread-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share your thoughts, questions, or insights..."
          rows={8}
        />
      </div>

      <div className="flex justify-end gap-3">
        <Button type="submit" disabled={createThread.isPending}>
          {createThread.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          )}
          Create Thread
        </Button>
      </div>
    </form>
  );
}
