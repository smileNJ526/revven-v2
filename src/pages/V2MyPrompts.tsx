import { useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Copy,
  Edit2,
  FileText,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState, V2LoadingState } from "@/components/v2/states/V2States";
import {
  complexityClasses,
  V2PromptCard,
  type V2Prompt,
} from "@/components/v2/myprompts/V2PromptCard";
import { V2LibraryTabs } from "@/components/v2/library/V2LibraryTabs";

/**
 * v2 port of My Prompts (saved prompts).
 *
 * v1 source: src/pages/MyPrompts.tsx (v1 route "/my-prompts"). v2 route:
 * "/v2/my-prompts".
 *
 * Data parity - same tables, queryKeys, mutations, invalidations:
 *  - prompts list: table "prompts", queryKey ["my-prompts", user.id, category],
 *    filtered by user_id and (when not "all") category, ordered created_at desc.
 *  - custom categories: table "custom_categories", queryKey
 *    ["custom-categories", user.id].
 *  - deletePrompt, updatePrompt, generateShareLink, saveToCommunity,
 *    removeFromCommunity, createCategory, updateCategory, deleteCategory,
 *    createManualPrompt mutations are replicated verbatim (same inserts /
 *    updates / storage buckets / invalidations / toast copy).
 *  - client-side search filters original_prompt + enhanced_prompt.
 *
 * Delete behavior (matched EXACTLY to v1):
 *  - Prompt delete (card + view dialog) and community remove: NO confirm() in
 *    v1, so NO AlertDialog is added - immediate action.
 *  - Category delete (default + custom) in the Manage Categories dialog: v1
 *    uses window.confirm(). AlertDialog only replaces confirm(), so both are
 *    ported to a shared V2 AlertDialog with identical prompt copy.
 *
 * Cross-links:
 *  - Share link: v1 copied `${origin}/share/<slug>`. Retargeted to the working
 *    v2 share route `${origin}/v2/share/<slug>` (verified in App.tsx).
 *  - Empty-state "Generate Your First Prompt": v1 -> /dashboard (Prompter).
 *    Retargeted to the v2 Prompter route "/v2/prompter" (verified in App.tsx).
 *
 * Restyle only: Navigation shell -> V2Layout; glass-card / raw palette
 * utilities -> shadcn Card + v2 semantic tokens; sonner toast -> v2Toast; raw
 * native <select> in edit dialog -> shadcn Select; window.location.href ->
 * react-router navigate. All portaled Radix content re-themed via useV2Shell
 * (portalClass + zoom).
 */

export default function V2MyPrompts() {
  return (
    <V2Layout>
      <V2MyPromptsContent />
    </V2Layout>
  );
}

interface CustomCategory {
  id: string;
  name: string;
}

function V2MyPromptsContent() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const portalStyle = { zoom: scale };

  const PROMPTS_PAGE_SIZE = 50;
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPrompt, setSelectedPrompt] = useState<V2Prompt | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [promptsLimit, setPromptsLimit] = useState(PROMPTS_PAGE_SIZE);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [promptToShare, setPromptToShare] = useState<V2Prompt | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDialogOpen, setNewCategoryDialogOpen] = useState(false);
  const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CustomCategory | null>(
    null,
  );
  const [createPromptOpen, setCreatePromptOpen] = useState(false);
  const [manualPromptType, setManualPromptType] = useState<
    "text" | "image" | "video"
  >("text");
  const [manualPromptTitle, setManualPromptTitle] = useState("");
  const [manualPromptContent, setManualPromptContent] = useState("");
  const [manualPromptCategory, setManualPromptCategory] = useState("general");
  const [manualPromptComplexity, setManualPromptComplexity] =
    useState("medium");
  const [manualPromptImage, setManualPromptImage] = useState<File | null>(null);
  const [manualPromptImagePreview, setManualPromptImagePreview] = useState<
    string | null
  >(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<V2Prompt | null>(null);
  const [editedTitle, setEditedTitle] = useState("");
  const [editedEnhancedPrompt, setEditedEnhancedPrompt] = useState("");
  const [editedCategory, setEditedCategory] = useState("general");

  // Category delete confirmation (replaces v1 window.confirm calls).
  const [categoryToDelete, setCategoryToDelete] = useState<{
    id?: string;
    name: string;
    isCustom: boolean;
  } | null>(null);

  const { data: prompts, isLoading } = useQuery({
    queryKey: ["my-prompts", user?.id, selectedCategory, promptsLimit],
    queryFn: async () => {
      let query = supabase
        .from("prompts")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(promptsLimit);

      if (selectedCategory !== "all") {
        query = query.eq("category", selectedCategory);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as V2Prompt[];
    },
    enabled: !!user,
  });

  const hasMorePrompts = (prompts?.length ?? 0) === promptsLimit;

  const { data: customCategories } = useQuery({
    queryKey: ["custom-categories", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("custom_categories")
        .select("*")
        .eq("user_id", user!.id)
        .order("name");
      if (error) throw error;
      return data as CustomCategory[];
    },
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("prompts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      v2Toast.success({ title: "Prompt deleted" });
      setSelectedPrompt(null);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete prompt" });
    },
  });

  const updatePromptMutation = useMutation({
    mutationFn: async ({
      id,
      title,
      enhanced_prompt,
      category,
    }: {
      id: string;
      title: string;
      enhanced_prompt: string;
      category: string;
    }) => {
      const { error } = await supabase
        .from("prompts")
        .update({ title, enhanced_prompt, category })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      v2Toast.success({ title: "Prompt updated!" });
      setEditDialogOpen(false);
      setEditingPrompt(null);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to update prompt" });
    },
  });

  const generateShareLinkMutation = useMutation({
    mutationFn: async (id: string) => {
      const prompt = prompts?.find((p) => p.id === id);
      const shareSlug =
        prompt?.share_slug ||
        `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      if (!prompt?.share_slug) {
        const { error } = await supabase
          .from("prompts")
          .update({ share_slug: shareSlug })
          .eq("id", id);
        if (error) throw error;
      }

      return shareSlug;
    },
    onSuccess: (shareSlug) => {
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      handleCopyShareLink(shareSlug);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to generate share link" });
    },
  });

  const saveToCommunityMutation = useMutation({
    mutationFn: async ({ id, category }: { id: string; category: string }) => {
      const { error } = await supabase
        .from("prompts")
        .update({ is_public: true, category })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      v2Toast.success({ title: "\u2713 Saved to Community" });
      setCategoryDialogOpen(false);
      setPromptToShare(null);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to save to community" });
    },
  });

  const removeFromCommunityMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("prompts")
        .update({ is_public: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      v2Toast.success({ title: "Removed from Community" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to remove from community" });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase
        .from("custom_categories")
        .insert({ user_id: user!.id, name });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["custom-categories"] });
      v2Toast.success({ title: "Category created" });
      setNewCategoryName("");
      setNewCategoryDialogOpen(false);
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error ? error.message : String(error ?? "");
      if (message.includes("duplicate")) {
        v2Toast.error({ title: "Category already exists" });
      } else {
        v2Toast.error({ title: "Failed to create category" });
      }
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await supabase
        .from("custom_categories")
        .update({ name })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["custom-categories"] });
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      v2Toast.success({ title: "Category updated" });
      setEditingCategory(null);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to update category" });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async ({
      id,
      name,
      isCustom,
    }: {
      id?: string;
      name: string;
      isCustom: boolean;
    }) => {
      // First, update all prompts with this category to "general"
      const { error: updateError } = await supabase
        .from("prompts")
        .update({ category: "general" })
        .eq("user_id", user!.id)
        .eq("category", name);

      if (updateError) throw updateError;

      // If it's a custom category, delete it from the database
      if (isCustom && id) {
        const { error: deleteError } = await supabase
          .from("custom_categories")
          .delete()
          .eq("id", id);

        if (deleteError) throw deleteError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["custom-categories"] });
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      v2Toast.success({
        title: "Category deleted and prompts moved to 'general'",
      });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete category" });
    },
  });

  const createManualPromptMutation = useMutation({
    mutationFn: async () => {
      let imageUrl: string | null = null;

      if (manualPromptImage) {
        const fileExt = manualPromptImage.name.split(".").pop();
        const fileName = `${user!.id}/${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("prompt-images")
          .upload(fileName, manualPromptImage);

        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage.from("prompt-images").getPublicUrl(fileName);

        imageUrl = publicUrl;
      }

      const { error } = await supabase.from("prompts").insert({
        user_id: user!.id,
        title: manualPromptTitle,
        original_prompt: manualPromptContent,
        enhanced_prompt: manualPromptContent,
        category: manualPromptCategory,
        complexity_level: manualPromptComplexity,
        image_url: imageUrl,
        techniques_used: [],
        usage_notes: `Manual ${manualPromptType} prompt`,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      v2Toast.success({ title: "Prompt created successfully!" });
      setCreatePromptOpen(false);
      setManualPromptTitle("");
      setManualPromptContent("");
      setManualPromptCategory("general");
      setManualPromptComplexity("medium");
      setManualPromptImage(null);
      setManualPromptImagePreview(null);
      setManualPromptType("text");
    },
    onError: () => {
      v2Toast.error({ title: "Failed to create prompt" });
    },
  });

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setManualPromptImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setManualPromptImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCommunityClick = (prompt: V2Prompt) => {
    if (prompt.is_public) {
      // Already in community, so remove
      removeFromCommunityMutation.mutate(prompt.id);
    } else {
      // Need to select category first
      setPromptToShare(prompt);
      setCategoryDialogOpen(true);
    }
  };

  const handleCategorySelect = (category: string) => {
    if (promptToShare) {
      saveToCommunityMutation.mutate({ id: promptToShare.id, category });
    }
  };

  const filteredPrompts = prompts?.filter(
    (prompt) =>
      prompt.original_prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      prompt.enhanced_prompt.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    v2Toast.success({ title: "Copied to clipboard!" });
  };

  const handleCopyShareLink = async (shareSlug: string) => {
    const shareUrl = `${window.location.origin}/v2/share/${shareSlug}`;
    await navigator.clipboard.writeText(shareUrl);
    v2Toast.success({ title: "Share link copied!" });
  };

  const defaultCategories = [
    "all",
    "general",
    "creative",
    "image",
    "video",
    "coding",
    "analytical",
    "conversational",
    "App Design",
  ];
  const allCategories = [
    ...defaultCategories,
    ...(customCategories?.map((c) => c.name) || []),
  ];

  return (
    <main className="container mx-auto max-w-6xl px-4 py-8">
      <V2LibraryTabs />
      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-3xl font-semibold tracking-tight">My Prompts</h1>
          <Button onClick={() => setCreatePromptOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" aria-hidden />
            Create Prompt
          </Button>
        </div>
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Label htmlFor="v2mp-search" className="sr-only">
            Search your prompts
          </Label>
          <Input
            id="v2mp-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your prompts..."
            className="pl-10"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div className="mb-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Filter by Category
          </h2>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNewCategoryDialogOpen(true)}
              className="gap-2"
            >
              <Plus className="h-4 w-4" aria-hidden />
              New Category
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setManageCategoriesOpen(true)}
              className="gap-2"
            >
              <Edit2 className="h-4 w-4" aria-hidden />
              Manage
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {allCategories.map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? "default" : "outline"}
              onClick={() => {
                setSelectedCategory(category);
                setPromptsLimit(PROMPTS_PAGE_SIZE);
              }}
            >
              {category.charAt(0).toUpperCase() + category.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <V2LoadingState message="Loading your prompts..." />
      ) : !filteredPrompts?.length ? (
        <V2EmptyState
          icon={FileText}
          title="No saved prompts yet"
          action={
            <Button onClick={() => navigate("/v2/prompter")}>
              Generate Your First Prompt
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredPrompts.map((prompt) => (
            <V2PromptCard
              key={prompt.id}
              prompt={prompt}
              onView={setSelectedPrompt}
              onCopy={handleCopy}
              onShare={(id) => generateShareLinkMutation.mutate(id)}
              onCommunityToggle={handleCommunityClick}
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          ))}
        </div>
      )}

      {!isLoading && hasMorePrompts && (
        <div className="mt-8 flex justify-center">
          <Button
            variant="outline"
            onClick={() => setPromptsLimit((prev) => prev + PROMPTS_PAGE_SIZE)}
          >
            Load more
          </Button>
        </div>
      )}

      {/* View Modal */}
      <Dialog
        open={!!selectedPrompt}
        onOpenChange={() => setSelectedPrompt(null)}
      >
        <DialogContent
          className={cn(
            "max-h-[80vh] max-w-4xl overflow-y-auto",
            portalClass,
          )}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>
              {selectedPrompt?.title || "Prompt Details"}
            </DialogTitle>
          </DialogHeader>

          {selectedPrompt && (
            <div className="space-y-6">
              {selectedPrompt.image_url && (
                <div>
                  <h3 className="mb-2 font-semibold">Source Image</h3>
                  <img
                    src={selectedPrompt.image_url}
                    alt="Prompt source"
                    className="max-h-96 w-full rounded-sm border border-border bg-muted/40 object-contain p-2"
                  />
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center gap-2">
                  {selectedPrompt.category && (
                    <Badge variant="outline" className="border-primary/50">
                      {selectedPrompt.category}
                    </Badge>
                  )}
                  {selectedPrompt.complexity_level && (
                    <Badge
                      className={
                        complexityClasses[selectedPrompt.complexity_level] ??
                        complexityClasses.medium
                      }
                    >
                      {selectedPrompt.complexity_level.toUpperCase()}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 font-semibold">Original Prompt</h3>
                  <div className="rounded-md border border-border bg-muted/40 p-4">
                    <p className="whitespace-pre-wrap text-sm">
                      {selectedPrompt.original_prompt}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 font-semibold">Enhanced Prompt</h3>
                  <div className="rounded-md border border-border bg-muted/40 p-4">
                    <pre className="whitespace-pre-wrap font-mono text-sm">
                      {selectedPrompt.enhanced_prompt}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h3 className="mb-2 font-semibold">Techniques Used</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedPrompt.techniques_used?.map((tech) => (
                      <Badge
                        key={tech}
                        variant="outline"
                        className="border-primary/50"
                      >
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </div>

                {selectedPrompt.usage_notes && (
                  <div>
                    <h3 className="mb-2 font-semibold">Usage Notes</h3>
                    <p className="text-sm text-muted-foreground">
                      {selectedPrompt.usage_notes}
                    </p>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    onClick={() => handleCopy(selectedPrompt.enhanced_prompt)}
                    className="gap-2"
                  >
                    <Copy className="h-4 w-4" aria-hidden />
                    Copy Enhanced Prompt
                  </Button>
                  <Button
                    onClick={() => {
                      setEditingPrompt(selectedPrompt);
                      setEditedTitle(selectedPrompt.title || "");
                      setEditedEnhancedPrompt(selectedPrompt.enhanced_prompt);
                      setEditedCategory(selectedPrompt.category || "general");
                      setEditDialogOpen(true);
                    }}
                    variant="outline"
                    className="gap-2"
                  >
                    <Edit2 className="h-4 w-4" aria-hidden />
                    Edit
                  </Button>
                  <Button
                    onClick={() => deleteMutation.mutate(selectedPrompt.id)}
                    variant="outline"
                    className="gap-2 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Category Selection Dialog */}
      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent
          className={cn("max-w-md", portalClass)}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>Select Community Category</DialogTitle>
            <DialogDescription>
              Choose which community page your prompt will be shared to
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-3">
            <Button
              onClick={() => handleCategorySelect("Content")}
              variant="outline"
              className="flex h-20 w-full flex-col items-center justify-center gap-2 hover:border-primary"
              disabled={saveToCommunityMutation.isPending}
            >
              <FileText className="h-6 w-6" aria-hidden />
              <div>
                <div className="font-semibold">Content</div>
                <div className="text-xs text-muted-foreground">
                  Text, articles, and written content
                </div>
              </div>
            </Button>
            <Button
              onClick={() => handleCategorySelect("Image")}
              variant="outline"
              className="flex h-20 w-full flex-col items-center justify-center gap-2 hover:border-primary"
              disabled={saveToCommunityMutation.isPending}
            >
              <ImageIcon className="h-6 w-6" aria-hidden />
              <div>
                <div className="font-semibold">Image</div>
                <div className="text-xs text-muted-foreground">
                  Image generation and visual content
                </div>
              </div>
            </Button>
            <Button
              onClick={() => handleCategorySelect("Video")}
              variant="outline"
              className="flex h-20 w-full flex-col items-center justify-center gap-2 hover:border-primary"
              disabled={saveToCommunityMutation.isPending}
            >
              <Video className="h-6 w-6" aria-hidden />
              <div>
                <div className="font-semibold">Video</div>
                <div className="text-xs text-muted-foreground">
                  Video generation and motion content
                </div>
              </div>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create New Category Dialog */}
      <Dialog
        open={newCategoryDialogOpen}
        onOpenChange={setNewCategoryDialogOpen}
      >
        <DialogContent
          className={cn("max-w-md", portalClass)}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>Create Custom Category</DialogTitle>
            <DialogDescription>
              Add a new category to organize your prompts
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-4">
            <Label htmlFor="v2mp-new-category" className="sr-only">
              Category name
            </Label>
            <Input
              id="v2mp-new-category"
              placeholder="Category name (e.g., Marketing, Personal, Work)"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newCategoryName.trim()) {
                  createCategoryMutation.mutate(newCategoryName.trim());
                }
              }}
            />
            <div className="flex gap-2">
              <Button
                onClick={() =>
                  createCategoryMutation.mutate(newCategoryName.trim())
                }
                disabled={
                  !newCategoryName.trim() || createCategoryMutation.isPending
                }
                className="flex-1"
              >
                Create Category
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setNewCategoryDialogOpen(false);
                  setNewCategoryName("");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manage Categories Dialog */}
      <Dialog open={manageCategoriesOpen} onOpenChange={setManageCategoriesOpen}>
        <DialogContent
          className={cn("max-w-md", portalClass)}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>Manage Categories</DialogTitle>
            <DialogDescription>
              Edit custom categories or remove any category from your prompts
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 max-h-96 space-y-2 overflow-y-auto">
            {/* Default Categories Section */}
            <div className="mb-4">
              <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                Default Categories
              </h3>
              {defaultCategories
                .filter((c) => c !== "all")
                .map((category) => (
                  <div
                    key={category}
                    className="mb-2 flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 p-3"
                  >
                    <span className="flex-1 font-medium">
                      {category.charAt(0).toUpperCase() + category.slice(1)}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setCategoryToDelete({ name: category, isCustom: false })
                      }
                      className="text-destructive hover:text-destructive"
                      disabled={category === "general"}
                      title={
                        category === "general"
                          ? "Cannot delete the general category"
                          : "Remove category from your prompts"
                      }
                      aria-label={`Remove ${category} category`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                ))}
            </div>

            {/* Custom Categories Section */}
            <div>
              <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                Your Custom Categories
              </h3>
              {!customCategories || customCategories.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No custom categories yet. Create one to organize your prompts!
                </p>
              ) : (
                customCategories.map((category) => (
                  <div
                    key={category.id}
                    className="mb-2 flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 p-3"
                  >
                    {editingCategory?.id === category.id ? (
                      <>
                        <Label htmlFor="v2mp-edit-cat" className="sr-only">
                          Category name
                        </Label>
                        <Input
                          id="v2mp-edit-cat"
                          value={editingCategory.name}
                          onChange={(e) =>
                            setEditingCategory({
                              ...editingCategory,
                              name: e.target.value,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              updateCategoryMutation.mutate({
                                id: category.id,
                                name: editingCategory.name,
                              });
                            }
                            if (e.key === "Escape") {
                              setEditingCategory(null);
                            }
                          }}
                          className="flex-1"
                          autoFocus
                        />
                        <Button
                          size="sm"
                          onClick={() =>
                            updateCategoryMutation.mutate({
                              id: category.id,
                              name: editingCategory.name,
                            })
                          }
                          disabled={!editingCategory.name.trim()}
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingCategory(null)}
                          aria-label="Cancel editing category"
                        >
                          <X className="h-4 w-4" aria-hidden />
                        </Button>
                      </>
                    ) : (
                      <>
                        <span className="flex-1 font-medium">
                          {category.name}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingCategory(category)}
                          aria-label={`Edit ${category.name} category`}
                        >
                          <Edit2 className="h-4 w-4" aria-hidden />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setCategoryToDelete({
                              id: category.id,
                              name: category.name,
                              isCustom: true,
                            })
                          }
                          className="text-destructive hover:text-destructive"
                          aria-label={`Delete ${category.name} category`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </Button>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Category delete confirmation (replaces v1 confirm()) */}
      <AlertDialog
        open={!!categoryToDelete}
        onOpenChange={(open) => {
          if (!open) setCategoryToDelete(null);
        }}
      >
        <AlertDialogContent className={portalClass} style={portalStyle}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {categoryToDelete?.isCustom
                ? `Delete category "${categoryToDelete?.name}"?`
                : `Remove "${categoryToDelete?.name}" category?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              All prompts in this category will be moved to "general".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (categoryToDelete) {
                  deleteCategoryMutation.mutate(categoryToDelete);
                }
                setCategoryToDelete(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {categoryToDelete?.isCustom ? "Delete" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create Manual Prompt Dialog */}
      <Dialog open={createPromptOpen} onOpenChange={setCreatePromptOpen}>
        <DialogContent
          className={cn(
            "max-h-[90vh] max-w-2xl overflow-y-auto",
            portalClass,
          )}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>Create New Prompt</DialogTitle>
            <DialogDescription>
              Add your own prompts that weren't created through Revven
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-6">
            <div className="space-y-2">
              <Label>Prompt Type</Label>
              <RadioGroup
                value={manualPromptType}
                onValueChange={(value) =>
                  setManualPromptType(value as "text" | "image" | "video")
                }
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="text" id="v2mp-type-text" />
                  <Label
                    htmlFor="v2mp-type-text"
                    className="flex cursor-pointer items-center gap-2"
                  >
                    <FileText className="h-4 w-4" aria-hidden />
                    Text Prompt
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="image" id="v2mp-type-image" />
                  <Label
                    htmlFor="v2mp-type-image"
                    className="flex cursor-pointer items-center gap-2"
                  >
                    <ImageIcon className="h-4 w-4" aria-hidden />
                    Image Prompt
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="video" id="v2mp-type-video" />
                  <Label
                    htmlFor="v2mp-type-video"
                    className="flex cursor-pointer items-center gap-2"
                  >
                    <Video className="h-4 w-4" aria-hidden />
                    Video Prompt
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="v2mp-title">Title</Label>
              <Input
                id="v2mp-title"
                value={manualPromptTitle}
                onChange={(e) => setManualPromptTitle(e.target.value)}
                placeholder="Enter prompt title"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="v2mp-content">Prompt Content</Label>
              <Textarea
                id="v2mp-content"
                value={manualPromptContent}
                onChange={(e) => setManualPromptContent(e.target.value)}
                placeholder="Enter your prompt here..."
                rows={6}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="v2mp-category">Category</Label>
              <Select
                value={manualPromptCategory}
                onValueChange={setManualPromptCategory}
              >
                <SelectTrigger id="v2mp-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={portalClass} style={portalStyle}>
                  {allCategories
                    .filter((c) => c !== "all")
                    .map((category) => (
                      <SelectItem key={category} value={category}>
                        {category.charAt(0).toUpperCase() + category.slice(1)}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="v2mp-complexity">Complexity Level</Label>
              <Select
                value={manualPromptComplexity}
                onValueChange={setManualPromptComplexity}
              >
                <SelectTrigger id="v2mp-complexity">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={portalClass} style={portalStyle}>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(manualPromptType === "image" ||
              manualPromptType === "video") && (
              <div className="space-y-2">
                <Label htmlFor="v2mp-image">Upload Image (Optional)</Label>
                <Input
                  id="v2mp-image"
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="cursor-pointer"
                />
                {manualPromptImagePreview && (
                  <div className="mt-2">
                    <img
                      src={manualPromptImagePreview}
                      alt="Preview"
                      className="max-h-48 rounded-sm border border-border bg-muted/40 p-2"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <Button
                onClick={() => createManualPromptMutation.mutate()}
                disabled={
                  !manualPromptTitle ||
                  !manualPromptContent ||
                  createManualPromptMutation.isPending
                }
                className="flex-1"
              >
                {createManualPromptMutation.isPending
                  ? "Creating..."
                  : "Create Prompt"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setCreatePromptOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Prompt Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent
          className={cn(
            "max-h-[80vh] max-w-4xl overflow-y-auto",
            portalClass,
          )}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>Edit Prompt</DialogTitle>
            <DialogDescription>
              Make changes to your saved prompt
            </DialogDescription>
          </DialogHeader>
          {editingPrompt && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="v2mp-edit-title">Title</Label>
                <Input
                  id="v2mp-edit-title"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="v2mp-edit-category">Category</Label>
                <Select
                  value={editedCategory}
                  onValueChange={setEditedCategory}
                >
                  <SelectTrigger id="v2mp-edit-category" className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={portalStyle}>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="creative">Creative</SelectItem>
                    <SelectItem value="image">Image</SelectItem>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="coding">Coding</SelectItem>
                    <SelectItem value="analytical">Analytical</SelectItem>
                    <SelectItem value="conversational">
                      Conversational
                    </SelectItem>
                    <SelectItem value="App Design">App Design</SelectItem>
                    {customCategories?.map((cat) => (
                      <SelectItem key={cat.id} value={cat.name}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="v2mp-edit-enhanced">Enhanced Prompt</Label>
                <Textarea
                  id="v2mp-edit-enhanced"
                  value={editedEnhancedPrompt}
                  onChange={(e) => setEditedEnhancedPrompt(e.target.value)}
                  className="mt-1 min-h-[300px] font-mono"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    updatePromptMutation.mutate({
                      id: editingPrompt.id,
                      title: editedTitle,
                      enhanced_prompt: editedEnhancedPrompt,
                      category: editedCategory,
                    });
                  }}
                  className="flex-1"
                  disabled={updatePromptMutation.isPending}
                >
                  {updatePromptMutation.isPending
                    ? "Saving..."
                    : "Save Changes"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditDialogOpen(false);
                    setEditingPrompt(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
