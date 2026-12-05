import { useState } from "react";
import { useCreateThread } from "@/hooks/useForums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface CreateThreadFormProps {
  categoryId: string;
  onSuccess?: () => void;
}

export function CreateThreadForm({ categoryId, onSuccess }: CreateThreadFormProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const createThread = useCreateThread();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim() || !content.trim()) {
      toast.error("Please fill in all fields");
      return;
    }

    try {
      await createThread.mutateAsync({
        categoryId,
        title: title.trim(),
        content: content.trim(),
      });
      
      setTitle("");
      setContent("");
      toast.success("Thread created successfully!");
      onSuccess?.();
    } catch (error) {
      toast.error("Failed to create thread");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter a descriptive title..."
          maxLength={200}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="content">Content</Label>
        <Textarea
          id="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share your thoughts, questions, or insights..."
          rows={8}
        />
      </div>

      <div className="flex justify-end gap-3">
        <Button type="submit" disabled={createThread.isPending}>
          {createThread.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Create Thread
        </Button>
      </div>
    </form>
  );
}
