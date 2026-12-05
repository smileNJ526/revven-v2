import { useState } from "react";
import { Navigation } from "@/components/Navigation";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Search, Eye, Copy, Trash2, Share2, Users, FileText, Image as ImageIcon, Video, Plus, Edit2, X } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export default function MyPrompts() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPrompt, setSelectedPrompt] = useState<any>(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [promptToShare, setPromptToShare] = useState<any>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDialogOpen, setNewCategoryDialogOpen] = useState(false);
  const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any>(null);
  const [createPromptOpen, setCreatePromptOpen] = useState(false);
  const [manualPromptType, setManualPromptType] = useState<"text" | "image" | "video">("text");
  const [manualPromptTitle, setManualPromptTitle] = useState("");
  const [manualPromptContent, setManualPromptContent] = useState("");
  const [manualPromptCategory, setManualPromptCategory] = useState("general");
  const [manualPromptComplexity, setManualPromptComplexity] = useState("medium");
  const [manualPromptImage, setManualPromptImage] = useState<File | null>(null);
  const [manualPromptImagePreview, setManualPromptImagePreview] = useState<string | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<any>(null);
  const [editedTitle, setEditedTitle] = useState("");
  const [editedEnhancedPrompt, setEditedEnhancedPrompt] = useState("");
  const [editedCategory, setEditedCategory] = useState("general");

  const { data: prompts, isLoading } = useQuery({
    queryKey: ["my-prompts", user?.id, selectedCategory],
    queryFn: async () => {
      let query = supabase
        .from("prompts")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      
      if (selectedCategory !== "all") {
        query = query.eq("category", selectedCategory);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: customCategories } = useQuery({
    queryKey: ["custom-categories", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("custom_categories")
        .select("*")
        .eq("user_id", user!.id)
        .order("name");
      if (error) throw error;
      return data;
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
      toast.success("Prompt deleted");
      setSelectedPrompt(null);
    },
    onError: () => {
      toast.error("Failed to delete prompt");
    },
  });

  const updatePromptMutation = useMutation({
    mutationFn: async ({ id, title, enhanced_prompt, category }: { id: string; title: string; enhanced_prompt: string; category: string }) => {
      const { error } = await supabase
        .from("prompts")
        .update({ 
          title, 
          enhanced_prompt, 
          category 
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      toast.success("Prompt updated!");
      setEditDialogOpen(false);
      setEditingPrompt(null);
    },
    onError: () => {
      toast.error("Failed to update prompt");
    },
  });

  const generateShareLinkMutation = useMutation({
    mutationFn: async (id: string) => {
      const prompt = prompts?.find(p => p.id === id);
      const shareSlug = prompt?.share_slug || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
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
      toast.error("Failed to generate share link");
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
      toast.success("✓ Saved to Community");
      setCategoryDialogOpen(false);
      setPromptToShare(null);
    },
    onError: () => {
      toast.error("Failed to save to community");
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
      toast.success("Removed from Community");
    },
    onError: () => {
      toast.error("Failed to remove from community");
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
      toast.success("Category created");
      setNewCategoryName("");
      setNewCategoryDialogOpen(false);
    },
    onError: (error: any) => {
      if (error.message?.includes("duplicate")) {
        toast.error("Category already exists");
      } else {
        toast.error("Failed to create category");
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
      toast.success("Category updated");
      setEditingCategory(null);
    },
    onError: () => {
      toast.error("Failed to update category");
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async ({ id, name, isCustom }: { id?: string; name: string; isCustom: boolean }) => {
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
      toast.success("Category deleted and prompts moved to 'general'");
    },
    onError: () => {
      toast.error("Failed to delete category");
    },
  });

  const createManualPromptMutation = useMutation({
    mutationFn: async () => {
      let imageUrl = null;
      
      if (manualPromptImage) {
        const fileExt = manualPromptImage.name.split('.').pop();
        const fileName = `${user!.id}/${Date.now()}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('prompt-images')
          .upload(fileName, manualPromptImage);
        
        if (uploadError) throw uploadError;
        
        const { data: { publicUrl } } = supabase.storage
          .from('prompt-images')
          .getPublicUrl(fileName);
        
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
        usage_notes: `Manual ${manualPromptType} prompt`
      });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      toast.success("Prompt created successfully!");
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
      toast.error("Failed to create prompt");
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

  const handleCommunityClick = (prompt: any) => {
    if ((prompt as any).is_public) {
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
      saveToCommunityMutation.mutate({ 
        id: promptToShare.id, 
        category: category
      });
    }
  };

  const filteredPrompts = prompts?.filter((prompt) =>
    prompt.original_prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
    prompt.enhanced_prompt.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
  };

  const handleCopyShareLink = async (shareSlug: string) => {
    const shareUrl = `${window.location.origin}/share/${shareSlug}`;
    await navigator.clipboard.writeText(shareUrl);
    toast.success("Share link copied!");
  };

  const complexityColors = {
    low: "bg-accent/20 text-accent border-accent/50",
    medium: "bg-yellow-500/20 text-yellow-500 border-yellow-500/50",
    high: "bg-destructive/20 text-destructive border-destructive/50",
  };

  const defaultCategories = ["all", "general", "creative", "image", "video", "coding", "analytical", "conversational", "App Design"];
  const allCategories = [
    ...defaultCategories,
    ...(customCategories?.map(c => c.name) || [])
  ];

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <Navigation />
      
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">My Library</h1>
            <Button onClick={() => setCreatePromptOpen(true)} className="btn-glow gap-2">
              <Plus className="h-4 w-4" />
              Create Prompt
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your prompts..."
              className="input-glow pl-10"
            />
          </div>
        </div>

        {/* Category Filter */}
        <div className="mb-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground">Filter by Category</h2>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setNewCategoryDialogOpen(true)}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                New Category
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setManageCategoriesOpen(true)}
                className="gap-2"
              >
                <Edit2 className="h-4 w-4" />
                Manage
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {allCategories.map((category) => (
              <Button
                key={category}
                variant={selectedCategory === category ? "default" : "outline"}
                onClick={() => setSelectedCategory(category)}
                className={selectedCategory === category ? "btn-glow" : ""}
              >
                {category.charAt(0).toUpperCase() + category.slice(1)}
              </Button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : !filteredPrompts?.length ? (
          <div className="glass-card p-12 text-center">
            <p className="text-muted-foreground mb-4">No saved prompts yet</p>
            <Button onClick={() => window.location.href = "/dashboard"} className="btn-glow">
              Generate Your First Prompt
            </Button>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredPrompts.map((prompt) => (
              <Card key={prompt.id} className="glass-card border-white/20 hover:border-primary/50 transition-all">
                <CardHeader>
                  {prompt.image_url && (
                    <div className="mb-2 rounded-sm overflow-hidden bg-muted/20 cursor-pointer" onClick={() => setSelectedPrompt(prompt)}>
                      <img 
                        src={prompt.image_url} 
                        alt="Prompt source" 
                        className="w-full h-auto object-cover rounded-sm hover:opacity-90 transition-opacity"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-base line-clamp-1 flex-1">
                        {prompt.title || "Untitled Prompt"}
                      </h3>
                      <Badge className={complexityColors[prompt.complexity_level as keyof typeof complexityColors]}>
                        {prompt.complexity_level?.toUpperCase()}
                      </Badge>
                    </div>
                    {prompt.category && (
                      <Badge variant="outline" className="border-primary/50">
                        {prompt.category}
                      </Badge>
                    )}
                    <p className="text-sm line-clamp-2 text-muted-foreground">
                      {prompt.original_prompt.slice(0, 100)}...
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {(prompt.techniques_used as string[])?.slice(0, 2).map((tech: string) => (
                      <Badge key={tech} variant="outline" className="text-xs border-primary/50">
                        {tech}
                      </Badge>
                    ))}
                    {(prompt.techniques_used as string[])?.length > 2 && (
                      <Badge variant="outline" className="text-xs border-primary/50">
                        +{(prompt.techniques_used as string[]).length - 2}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(prompt.created_at).toLocaleDateString()}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedPrompt(prompt)}
                      className="flex-1 gap-2"
                    >
                      <Eye className="h-4 w-4" />
                      View
                    </Button>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCopy(prompt.enhanced_prompt)}
                          className="gap-2"
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Copy prompt</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => generateShareLinkMutation.mutate(prompt.id)}
                          className="gap-2"
                        >
                          <Share2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Share with friends</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="sm"
                          variant={(prompt as any).is_public ? "default" : "outline"}
                          onClick={() => handleCommunityClick(prompt)}
                          className="gap-2"
                        >
                          <Users className="h-4 w-4" />
                          {(prompt as any).is_public && "✓"}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        {(prompt as any).is_public ? "Remove from Community" : "Save to Community"}
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => deleteMutation.mutate(prompt.id)}
                          className="gap-2 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Delete prompt</TooltipContent>
                    </Tooltip>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* View Modal */}
      <Dialog open={!!selectedPrompt} onOpenChange={() => setSelectedPrompt(null)}>
        <DialogContent className="glass-card max-w-4xl max-h-[80vh] overflow-y-auto border-primary/30">
          <DialogHeader>
            <DialogTitle className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">{selectedPrompt?.title || "Prompt Details"}</DialogTitle>
          </DialogHeader>
          
          {selectedPrompt && (
            <div className="space-y-6">
              {selectedPrompt.image_url && (
                <div>
                  <h3 className="font-semibold mb-2">Source Image</h3>
                  <img 
                    src={selectedPrompt.image_url} 
                    alt="Prompt source" 
                    className="w-full max-h-96 object-contain rounded-sm glass-card p-2"
                  />
                </div>
              )}
              
              <div>
                <div className="flex items-center gap-2 mb-2">
                  {selectedPrompt.category && (
                    <Badge variant="outline" className="border-primary/50">
                      {selectedPrompt.category}
                    </Badge>
                  )}
                  <Badge className={complexityColors[selectedPrompt.complexity_level as keyof typeof complexityColors]}>
                    {selectedPrompt.complexity_level?.toUpperCase()}
                  </Badge>
                </div>
              </div>
              
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="font-semibold mb-2">Original Prompt</h3>
                  <div className="glass-card p-4">
                    <p className="text-sm whitespace-pre-wrap">{selectedPrompt.original_prompt}</p>
                  </div>
                </div>
              
                <div>
                  <h3 className="font-semibold mb-2">Enhanced Prompt</h3>
                  <div className="glass-card p-4">
                    <pre className="text-sm whitespace-pre-wrap font-mono">
                      {selectedPrompt.enhanced_prompt}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold mb-2">Techniques Used</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedPrompt.techniques_used?.map((tech: string) => (
                      <Badge key={tech} variant="outline" className="border-primary/50">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </div>

                {selectedPrompt.usage_notes && (
                  <div>
                    <h3 className="font-semibold mb-2">Usage Notes</h3>
                    <p className="text-sm text-muted-foreground">{selectedPrompt.usage_notes}</p>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    onClick={() => handleCopy(selectedPrompt.enhanced_prompt)}
                    className="btn-glow gap-2"
                  >
                    <Copy className="h-4 w-4" />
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
                    <Edit2 className="h-4 w-4" />
                    Edit
                  </Button>
                  <Button
                    onClick={() => deleteMutation.mutate(selectedPrompt.id)}
                    variant="outline"
                    className="gap-2 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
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
        <DialogContent className="glass-card max-w-md border-primary/30">
          <DialogHeader>
            <DialogTitle className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Select Community Category</DialogTitle>
            <DialogDescription>
              Choose which community page your prompt will be shared to
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-4">
            <Button
              onClick={() => handleCategorySelect("Content")}
              variant="outline"
              className="w-full h-20 flex flex-col items-center justify-center gap-2 hover:border-primary"
              disabled={saveToCommunityMutation.isPending}
            >
              <FileText className="h-6 w-6" />
              <div>
                <div className="font-semibold">Content</div>
                <div className="text-xs text-muted-foreground">Text, articles, and written content</div>
              </div>
            </Button>
            <Button
              onClick={() => handleCategorySelect("Image")}
              variant="outline"
              className="w-full h-20 flex flex-col items-center justify-center gap-2 hover:border-primary"
              disabled={saveToCommunityMutation.isPending}
            >
              <ImageIcon className="h-6 w-6" />
              <div>
                <div className="font-semibold">Image</div>
                <div className="text-xs text-muted-foreground">Image generation and visual content</div>
              </div>
            </Button>
            <Button
              onClick={() => handleCategorySelect("Video")}
              variant="outline"
              className="w-full h-20 flex flex-col items-center justify-center gap-2 hover:border-primary"
              disabled={saveToCommunityMutation.isPending}
            >
              <Video className="h-6 w-6" />
              <div>
                <div className="font-semibold">Video</div>
                <div className="text-xs text-muted-foreground">Video generation and motion content</div>
              </div>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create New Category Dialog */}
      <Dialog open={newCategoryDialogOpen} onOpenChange={setNewCategoryDialogOpen}>
        <DialogContent className="glass-card max-w-md border-primary/30">
          <DialogHeader>
            <DialogTitle className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Create Custom Category</DialogTitle>
            <DialogDescription>
              Add a new category to organize your prompts
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <Input
              placeholder="Category name (e.g., Marketing, Personal, Work)"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newCategoryName.trim()) {
                  createCategoryMutation.mutate(newCategoryName.trim());
                }
              }}
              className="input-glow"
            />
            <div className="flex gap-2">
              <Button
                onClick={() => createCategoryMutation.mutate(newCategoryName.trim())}
                disabled={!newCategoryName.trim() || createCategoryMutation.isPending}
                className="btn-glow flex-1"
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
        <DialogContent className="glass-card max-w-md border-primary/30">
          <DialogHeader>
            <DialogTitle className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Manage Categories</DialogTitle>
            <DialogDescription>
              Edit custom categories or remove any category from your prompts
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 mt-4 max-h-96 overflow-y-auto">
            {/* Default Categories Section */}
            <div className="mb-4">
              <h3 className="text-sm font-semibold mb-2 text-muted-foreground">Default Categories</h3>
              {defaultCategories.filter(c => c !== "all").map((category) => (
                <div key={category} className="glass-card p-3 flex items-center justify-between gap-2 mb-2">
                  <span className="flex-1 font-medium">{category.charAt(0).toUpperCase() + category.slice(1)}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (confirm(`Remove "${category}" category? All prompts in this category will be moved to "general".`)) {
                        deleteCategoryMutation.mutate({ name: category, isCustom: false });
                      }
                    }}
                    className="text-destructive hover:text-destructive"
                    disabled={category === "general"}
                    title={category === "general" ? "Cannot delete the general category" : "Remove category from your prompts"}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Custom Categories Section */}
            <div>
              <h3 className="text-sm font-semibold mb-2 text-muted-foreground">Your Custom Categories</h3>
              {!customCategories || customCategories.length === 0 ? (
                <p className="text-center text-muted-foreground py-4 text-sm">
                  No custom categories yet. Create one to organize your prompts!
                </p>
              ) : (
                customCategories.map((category) => (
                  <div key={category.id} className="glass-card p-3 flex items-center justify-between gap-2 mb-2">
                    {editingCategory?.id === category.id ? (
                      <>
                        <Input
                          value={editingCategory.name}
                          onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              updateCategoryMutation.mutate({ id: category.id, name: editingCategory.name });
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
                          onClick={() => updateCategoryMutation.mutate({ id: category.id, name: editingCategory.name })}
                          disabled={!editingCategory.name.trim()}
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingCategory(null)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <span className="flex-1 font-medium">{category.name}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingCategory(category)}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (confirm(`Delete category "${category.name}"? All prompts in this category will be moved to "general".`)) {
                              deleteCategoryMutation.mutate({ id: category.id, name: category.name, isCustom: true });
                            }
                          }}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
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

      {/* Create Manual Prompt Dialog */}
      <Dialog open={createPromptOpen} onOpenChange={setCreatePromptOpen}>
        <DialogContent className="glass-card border-primary/30 max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Create New Prompt</DialogTitle>
            <DialogDescription>Add your own prompts that weren't created through Revven</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6 mt-4">
            <div className="space-y-2">
              <Label>Prompt Type</Label>
              <RadioGroup value={manualPromptType} onValueChange={(value: any) => setManualPromptType(value)}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="text" id="text" />
                  <Label htmlFor="text" className="flex items-center gap-2 cursor-pointer">
                    <FileText className="h-4 w-4" />
                    Text Prompt
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="image" id="image" />
                  <Label htmlFor="image" className="flex items-center gap-2 cursor-pointer">
                    <ImageIcon className="h-4 w-4" />
                    Image Prompt
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="video" id="video" />
                  <Label htmlFor="video" className="flex items-center gap-2 cursor-pointer">
                    <Video className="h-4 w-4" />
                    Video Prompt
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={manualPromptTitle}
                onChange={(e) => setManualPromptTitle(e.target.value)}
                placeholder="Enter prompt title"
                className="input-glow"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="content">Prompt Content</Label>
              <Textarea
                id="content"
                value={manualPromptContent}
                onChange={(e) => setManualPromptContent(e.target.value)}
                placeholder="Enter your prompt here..."
                rows={6}
                className="input-glow"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select value={manualPromptCategory} onValueChange={setManualPromptCategory}>
                <SelectTrigger id="category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allCategories.filter(c => c !== "all").map((category) => (
                    <SelectItem key={category} value={category}>
                      {category.charAt(0).toUpperCase() + category.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="complexity">Complexity Level</Label>
              <Select value={manualPromptComplexity} onValueChange={setManualPromptComplexity}>
                <SelectTrigger id="complexity">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(manualPromptType === "image" || manualPromptType === "video") && (
              <div className="space-y-2">
                <Label htmlFor="image">Upload Image (Optional)</Label>
                <Input
                  id="image"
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
                      className="max-h-48 rounded-sm glass-card p-2"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <Button 
                onClick={() => createManualPromptMutation.mutate()}
                disabled={!manualPromptTitle || !manualPromptContent || createManualPromptMutation.isPending}
                className="btn-glow flex-1"
              >
                {createManualPromptMutation.isPending ? "Creating..." : "Create Prompt"}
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
        <DialogContent className="glass-card max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Prompt</DialogTitle>
            <DialogDescription>
              Make changes to your saved prompt
            </DialogDescription>
          </DialogHeader>
          {editingPrompt && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="edit-category">Category</Label>
                <select
                  id="edit-category"
                  value={editedCategory}
                  onChange={(e) => setEditedCategory(e.target.value)}
                  className="flex h-9 w-full rounded-sm border border-input bg-background px-3 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 glass-card mt-1"
                >
                  <option value="general">General</option>
                  <option value="creative">Creative</option>
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                  <option value="coding">Coding</option>
                  <option value="analytical">Analytical</option>
                  <option value="conversational">Conversational</option>
                  <option value="App Design">App Design</option>
                  {customCategories?.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="edit-enhanced-prompt">Enhanced Prompt</Label>
                <Textarea
                  id="edit-enhanced-prompt"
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
                  className="flex-1 btn-glow"
                  disabled={updatePromptMutation.isPending}
                >
                  {updatePromptMutation.isPending ? "Saving..." : "Save Changes"}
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
    </div>
  );
}
