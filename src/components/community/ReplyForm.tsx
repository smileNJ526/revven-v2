import { useState } from "react";
import { useCreateReply } from "@/hooks/useForums";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ReplyFormProps {
  threadId: string;
  parentReplyId?: string;
  onSuccess?: () => void;
  placeholder?: string;
}

export function ReplyForm({ threadId, parentReplyId, onSuccess, placeholder }: ReplyFormProps) {
  const [content, setContent] = useState("");
  const createReply = useCreateReply();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!content.trim()) {
      toast.error("Please enter a reply");
      return;
    }

    try {
      await createReply.mutateAsync({
        threadId,
        content: content.trim(),
        parentReplyId,
      });
      
      setContent("");
      toast.success("Reply posted!");
      onSuccess?.();
    } catch (error) {
      toast.error("Failed to post reply");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={placeholder || "Write your reply..."}
        rows={4}
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={createReply.isPending || !content.trim()}>
          {createReply.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Post Reply
        </Button>
      </div>
    </form>
  );
}
