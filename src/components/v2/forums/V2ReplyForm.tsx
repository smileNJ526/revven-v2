import { useState } from "react";
import { Loader2 } from "lucide-react";

import { useCreateReply } from "@/hooks/useForums";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/community/ReplyForm.tsx.
 *
 * Strict parity: same useCreateReply() mutation (forum_replies insert with
 * thread_id/user_id/content/parent_reply_id, ["thread-replies", threadId] +
 * ["forum-thread", threadId] invalidation), same content-trim validation,
 * same reset + onSuccess on success, same disabled state, same rows(4).
 *
 * Toast parity: the shared useCreateReply hook fires sonner toasts internally,
 * which never render in the /v2 shell, so per-call onSuccess/onError callbacks
 * fire v2Toast at this v2 callsite (established V2CreatePostForm pattern).
 * Restyled with shadcn primitives + v2 tokens only.
 */

interface V2ReplyFormProps {
  threadId: string;
  parentReplyId?: string;
  onSuccess?: () => void;
  placeholder?: string;
  ariaLabel?: string;
}

export function V2ReplyForm({
  threadId,
  parentReplyId,
  onSuccess,
  placeholder,
  ariaLabel,
}: V2ReplyFormProps) {
  const [content, setContent] = useState("");
  const createReply = useCreateReply();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!content.trim()) {
      v2Toast.error({ title: "Please enter a reply" });
      return;
    }

    createReply.mutate(
      {
        threadId,
        content: content.trim(),
        parentReplyId,
      },
      {
        onSuccess: () => {
          setContent("");
          v2Toast.success({ title: "Reply posted!" });
          onSuccess?.();
        },
        onError: () => {
          v2Toast.error({ title: "Failed to post reply" });
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={placeholder || "Write your reply..."}
        aria-label={ariaLabel || placeholder || "Write your reply"}
        rows={4}
      />
      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={createReply.isPending || !content.trim()}
        >
          {createReply.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          )}
          Post Reply
        </Button>
      </div>
    </form>
  );
}
