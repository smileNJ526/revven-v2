import { useState } from "react";
import { useCreatePost, PostType } from "@/hooks/useCommunityPosts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Loader2, Send, Lightbulb, Trophy, HelpCircle, Link, MessageSquare } from "lucide-react";

const POST_TYPES: { value: PostType; label: string; icon: React.ElementType }[] = [
  { value: "tip", label: "Tip", icon: Lightbulb },
  { value: "win", label: "Win", icon: Trophy },
  { value: "question", label: "Question", icon: HelpCircle },
  { value: "resource", label: "Resource", icon: Link },
  { value: "general", label: "General", icon: MessageSquare },
];

export function CreatePostForm() {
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
        },
      }
    );
  };

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="space-y-4">
          <Textarea
            placeholder="Share something with the community..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="min-h-[100px] resize-none"
          />
          
          <div className="flex items-center justify-between gap-4">
            <ToggleGroup type="single" value={postType} onValueChange={(v) => v && setPostType(v as PostType)}>
              {POST_TYPES.map((type) => (
                <ToggleGroupItem key={type.value} value={type.value} size="sm" className="text-xs gap-1">
                  <type.icon className="h-3 w-3" />
                  {type.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            <Button onClick={handleSubmit} disabled={!content.trim() || createPost.isPending}>
              {createPost.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Post
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
