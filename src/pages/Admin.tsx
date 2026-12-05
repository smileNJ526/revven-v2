import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { toast } from "sonner";
import { Navigate } from "react-router";
import { Download, Copy, Plus, Check, Gift, Trash2, Search, MessageSquare, ChevronDown, KeyRound } from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { SuggestionComments } from "@/components/SuggestionComments";
import { ChallengesManager } from "@/components/admin/ChallengesManager";

export default function Admin() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const [originalPrompt, setOriginalPrompt] = useState("");
  const [enhancedPrompt, setEnhancedPrompt] = useState("");
  const [category, setCategory] = useState("analytical");
  const [useCase, setUseCase] = useState("");
  const [complexity, setComplexity] = useState("medium");
  const [isFeatured, setIsFeatured] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [grantUserId, setGrantUserId] = useState("");
  const [grantAmount, setGrantAmount] = useState("5");
  const [grantAllAmount, setGrantAllAmount] = useState("5");
  const [selectedTier, setSelectedTier] = useState<"elite" | "basic">("basic");
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [deleteUserEmail, setDeleteUserEmail] = useState<string>("");
  const [resetPasswordEmail, setResetPasswordEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [confirmTemporaryPassword, setConfirmTemporaryPassword] = useState("");
  const [emailSearch, setEmailSearch] = useState("");
  const [videoCreditEmail, setVideoCreditEmail] = useState("");
  const [videoCreditAdjustment, setVideoCreditAdjustment] = useState("-1");

  // Tools management states
  const [toolTitle, setToolTitle] = useState("");
  const [toolImage, setToolImage] = useState("");
  const [toolDescription, setToolDescription] = useState("");
  const [toolPrompt, setToolPrompt] = useState("");
  const [editingTool, setEditingTool] = useState<any>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Morph styles management states
  const [morphStyleName, setMorphStyleName] = useState("");
  const [morphStyleThumbnail, setMorphStyleThumbnail] = useState("");
  const [morphStylePrompt, setMorphStylePrompt] = useState("");
  const [morphStyleOrder, setMorphStyleOrder] = useState("0");
  const [editingStyle, setEditingStyle] = useState<any>(null);
  const [uploadingStyleImage, setUploadingStyleImage] = useState(false);

  // Suggestions management states
  const [completingSuggestion, setCompletingSuggestion] = useState<any>(null);
  const [completionNotes, setCompletionNotes] = useState("");

  const { data: profile, isLoading } = useUserProfile();

  const { data: allUsers, isLoading: usersLoading } = useQuery({
    queryKey: ["all-users"],
    queryFn: async () => {
      // Fetch ALL profiles by paginating in batches to avoid row limits
      let allProfiles: any[] = [];
      let start = 0;
      const batchSize = 1000;
      let hasMore = true;
      
      while (hasMore) {
        const { data, error } = await supabase
          .from("profiles_with_roles")
          .select("id, email, display_name, created_at, total_prompts_transformed, available_invites, is_elite, is_beast, is_admin")
          .order("created_at", { ascending: false })
          .range(start, start + batchSize - 1);
        
        if (error) throw error;
        
        if (data && data.length > 0) {
          allProfiles = [...allProfiles, ...data];
          start += batchSize;
          hasMore = data.length === batchSize; // If we got less than batch size, we're done
        } else {
          hasMore = false;
        }
      }
      
      // Add tier field for easier filtering
      return allProfiles.map(user => ({
        ...user,
        tier: user.is_beast ? 'beast' : (user.is_elite ? 'elite' : 'basic')
      }));
    },
    enabled: !!profile?.is_admin,
  });

  const { data: inviteCodes, isLoading: codesLoading } = useQuery({
    queryKey: ["invite-codes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invite_codes")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.is_admin,
  });

  const { data: inviteRequests } = useQuery({
    queryKey: ["invite-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invite_requests")
        .select("*, profiles(email, display_name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.is_admin,
  });

  const { data: tools } = useQuery({
    queryKey: ["admin-tools"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tools")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.is_admin,
  });

  const { data: morphStyles } = useQuery({
    queryKey: ["admin-morph-styles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("morph_styles")
        .select("*")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.is_admin,
  });

  const { data: suggestions } = useQuery({
    queryKey: ["admin-suggestions"],
    queryFn: async () => {
      // Fetch suggestions
      const { data: suggestionsData, error: suggestionsError } = await supabase
        .from("suggestions")
        .select("*")
        .order("created_at", { ascending: false });
      
      if (suggestionsError) throw suggestionsError;
      
      // Fetch profiles for the users who submitted suggestions
      const userIds = [...new Set(suggestionsData?.map(s => s.user_id) || [])];
      
      if (userIds.length === 0) return [];
      
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, email, display_name")
        .in("id", userIds);
      
      if (profilesError) throw profilesError;
      
      // Combine the data
      const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || []);
      
      return suggestionsData?.map(suggestion => ({
        ...suggestion,
        profiles: profilesMap.get(suggestion.user_id)
      })) || [];
    },
    enabled: !!profile?.is_admin,
  });

  const generateInviteCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const createInviteCodeMutation = useMutation({
    mutationFn: async (tier: "elite" | "basic") => {
      const code = generateInviteCode();
      const { error } = await supabase.from("invite_codes").insert({
        code,
        created_by: user!.id,
        membership_tier: tier,
      });
      if (error) throw error;
      return { code, tier };
    },
    onSuccess: ({ code, tier }) => {
      queryClient.invalidateQueries({ queryKey: ["invite-codes"] });
      toast.success(`${tier === 'elite' ? 'Pro' : 'Basic'} invite code created: ${code}`);
    },
    onError: () => {
      toast.error("Failed to create invite code");
    },
  });

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    toast.success("Code copied to clipboard!");
  };

  const grantInvitesMutation = useMutation({
    mutationFn: async ({ userId, amount }: { userId: string; amount: number }) => {
      const { error } = await supabase.rpc("grant_invites_to_user", {
        target_user_id: userId,
        invite_count: amount,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-users"] });
      toast.success("Invites granted successfully!");
      setGrantUserId("");
      setGrantAmount("5");
    },
    onError: () => {
      toast.error("Failed to grant invites");
    },
  });

  const grantAllInvitesMutation = useMutation({
    mutationFn: async (amount: number) => {
      const { error } = await supabase.rpc("grant_invites_to_all_users", {
        invite_count: amount,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-users"] });
      toast.success("Invites granted to all users!");
      setGrantAllAmount("5");
    },
    onError: () => {
      toast.error("Failed to grant invites");
    },
  });

  const resolveRequestMutation = useMutation({
    mutationFn: async ({ requestId, status, userId, amount }: { 
      requestId: string; 
      status: string;
      userId?: string;
      amount?: number;
    }) => {
      const { error: updateError } = await supabase
        .from("invite_requests")
        .update({ 
          status, 
          resolved_at: new Date().toISOString(),
          resolved_by: user!.id 
        })
        .eq("id", requestId);
      
      if (updateError) throw updateError;

      if (status === "approved" && userId && amount) {
        const { error: grantError } = await supabase.rpc("grant_invites_to_user", {
          target_user_id: userId,
          invite_count: amount,
        });
        if (grantError) throw grantError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invite-requests"] });
      queryClient.invalidateQueries({ queryKey: ["all-users"] });
      toast.success("Request resolved!");
    },
    onError: () => {
      toast.error("Failed to resolve request");
    },
  });

  const changeTierMutation = useMutation({
    mutationFn: async ({ userId, tier }: { userId: string; tier: string }) => {
      console.log("Attempting tier change:", { userId, tier });
      const { data, error } = await supabase.rpc("change_user_tier", {
        target_user_id: userId,
        new_tier: tier,
      });
      if (error) {
        console.error("Tier change RPC error:", error);
        throw error;
      }
      console.log("Tier change result:", data);
      return data as { success: boolean; user_id: string; new_tier: string; new_role: string; deleted_count: number };
    },
    onSuccess: async (data) => {
      console.log("Tier change success, refetching data...");
      
      // Force a complete cache invalidation and refetch
      await queryClient.invalidateQueries({ queryKey: ["all-users"] });
      await queryClient.refetchQueries({ 
        queryKey: ["all-users"],
        exact: true
      });
      
      // Also clear any related caches
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      
      toast.success(`User upgraded to ${data.new_tier} tier (${data.new_role}) - Page will refresh to show updated data`);
      
      // Force a hard refresh after a short delay to ensure UI updates
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    },
    onError: async (error: any) => {
      console.error("Tier change mutation error:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error.message, "Tier update"));
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("admin_delete_user", {
        target_user_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-users"] });
      toast.success("User deleted successfully");
      setDeleteUserId(null);
      setDeleteUserEmail("");
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error.message, "User deletion"));
      setDeleteUserId(null);
      setDeleteUserEmail("");
    },
  });

  const resetUserPasswordMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      if (password.length < 8) {
        throw new Error("Temporary password must be at least 8 characters");
      }

      if (password !== confirmTemporaryPassword) {
        throw new Error("Temporary passwords do not match");
      }

      const { data, error } = await supabase.functions.invoke("admin-set-password", {
        body: { email, password },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success(`Temporary password set for ${resetPasswordEmail}`);
      setResetPasswordEmail("");
      setTemporaryPassword("");
      setConfirmTemporaryPassword("");
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error.message, "Password reset"));
    },
  });

  const adjustVideoCredits = useMutation({
    mutationFn: async ({ email, adjustment }: { email: string; adjustment: number }) => {
      // Look up user by email first
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", email.toLowerCase())
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw new Error(`User not found with email: ${email}`);

      const { data, error } = await supabase.rpc("admin_adjust_video_credits", {
        target_user_id: profile.id,
        credit_adjustment: adjustment,
      });
      if (error) throw error;
      return { email, adjustment };
    },
    onSuccess: (data: any) => {
      toast.success(`Video credits adjusted for ${data.email} by ${data.adjustment > 0 ? '+' : ''}${data.adjustment}`);
      setVideoCreditEmail("");
      setVideoCreditAdjustment("-1");
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error.message, "Video credits adjustment"));
    },
  });

  const createToolMutation = useMutation({
    mutationFn: async () => {
      if (!toolTitle.trim() || !toolPrompt.trim()) {
        throw new Error("Title and prompt are required");
      }

      const toolData: any = {
        title: toolTitle,
        system_prompt: toolPrompt,
        created_by: user!.id,
      };

      if (toolImage.trim()) {
        toolData.image_url = toolImage;
      }

      if (toolDescription.trim()) {
        toolData.description = toolDescription;
      }

      if (editingTool) {
        const { error } = await supabase
          .from("tools")
          .update(toolData)
          .eq("id", editingTool.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("tools").insert(toolData);
        if (error) throw error;
      }
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["admin-tools"] });
      toast.success(editingTool ? "Tool updated!" : "Tool created!");
      setToolTitle("");
      setToolImage("");
      setToolDescription("");
      setToolPrompt("");
      setEditingTool(null);
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to save tool");
    },
  });

  const deleteToolMutation = useMutation({
    mutationFn: async (toolId: string) => {
      const { error } = await supabase.from("tools").delete().eq("id", toolId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["admin-tools"] });
      toast.success("Tool deleted");
    },
    onError: () => {
      toast.error("Failed to delete tool");
    },
  });

  const toggleToolActiveMutation = useMutation({
    mutationFn: async ({ toolId, isActive }: { toolId: string; isActive: boolean }) => {
      const { error } = await supabase
        .from("tools")
        .update({ is_active: !isActive })
        .eq("id", toolId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["admin-tools"] });
      toast.success("Tool status updated");
    },
    onError: () => {
      toast.error("Failed to update tool");
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingImage(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `tool-images/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('prompt-images')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('prompt-images')
        .getPublicUrl(filePath);

      setToolImage(publicUrl);
      toast.success("Image uploaded successfully");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleMorphStyleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingStyleImage(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `morph-style-images/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('prompt-images')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('prompt-images')
        .getPublicUrl(filePath);

      setMorphStyleThumbnail(publicUrl);
      toast.success("Image uploaded successfully");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setUploadingStyleImage(false);
    }
  };

  const createMorphStyleMutation = useMutation({
    mutationFn: async () => {
      if (!morphStyleName.trim() || !morphStylePrompt.trim() || !morphStyleThumbnail.trim()) {
        throw new Error("Name, thumbnail, and prompt are required");
      }

      const styleData: any = {
        name: morphStyleName,
        thumbnail_url: morphStyleThumbnail,
        prompt: morphStylePrompt,
        display_order: parseInt(morphStyleOrder),
        created_by: user!.id,
      };

      if (editingStyle) {
        const { error } = await supabase
          .from("morph_styles")
          .update(styleData)
          .eq("id", editingStyle.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("morph_styles").insert(styleData);
        if (error) throw error;
      }
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["admin-morph-styles"] });
      await queryClient.refetchQueries({ queryKey: ["morph-styles"] });
      toast.success(editingStyle ? "Style updated!" : "Style created!");
      setMorphStyleName("");
      setMorphStyleThumbnail("");
      setMorphStylePrompt("");
      setMorphStyleOrder("0");
      setEditingStyle(null);
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to save style");
    },
  });

  const deleteMorphStyleMutation = useMutation({
    mutationFn: async (styleId: string) => {
      const { error } = await supabase.from("morph_styles").delete().eq("id", styleId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["admin-morph-styles"] });
      await queryClient.refetchQueries({ queryKey: ["morph-styles"] });
      toast.success("Style deleted");
    },
    onError: () => {
      toast.error("Failed to delete style");
    },
  });

  const toggleMorphStyleActiveMutation = useMutation({
    mutationFn: async ({ styleId, isActive }: { styleId: string; isActive: boolean }) => {
      const { error } = await supabase
        .from("morph_styles")
        .update({ is_active: !isActive })
        .eq("id", styleId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["admin-morph-styles"] });
      await queryClient.refetchQueries({ queryKey: ["morph-styles"] });
      toast.success("Style status updated");
    },
    onError: () => {
      toast.error("Failed to update style");
    },
  });

  const updateSuggestionMutation = useMutation({
    mutationFn: async ({ 
      suggestionId, 
      status, 
      is_priority,
      admin_notes,
      completed_at
    }: { 
      suggestionId: string; 
      status?: string;
      is_priority?: boolean;
      admin_notes?: string | null;
      completed_at?: string;
    }) => {
      const updateData: any = {};
      
      if (status !== undefined) {
        updateData.status = status;
        if (status !== 'completed') {
          updateData.reviewed_at = new Date().toISOString();
          updateData.reviewed_by = user!.id;
        }
      }
      if (is_priority !== undefined) updateData.is_priority = is_priority;
      if (admin_notes !== undefined) updateData.admin_notes = admin_notes;
      if (completed_at !== undefined) updateData.completed_at = completed_at;

      const { error } = await supabase
        .from("suggestions")
        .update(updateData)
        .eq("id", suggestionId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-suggestions"] });
      toast.success("Suggestion updated");
    },
    onError: (error: any) => {
      console.error("Update suggestion error:", error);
      toast.error(error.message || "Failed to update suggestion");
    },
  });

  const deleteSuggestionMutation = useMutation({
    mutationFn: async (suggestionId: string) => {
      const { error } = await supabase
        .from("suggestions")
        .delete()
        .eq("id", suggestionId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-suggestions"] });
      toast.success("Suggestion deleted");
    },
    onError: () => {
      toast.error("Failed to delete suggestion");
    },
  });

  const exportUsers = () => {
    if (!allUsers) return;
    
    const csv = [
      ["Email", "Display Name", "Created At", "Prompts Transformed", "Available Invites"].join(","),
      ...allUsers.map((user: any) => [
        user.email,
        user.display_name || "",
        new Date(user.created_at).toLocaleDateString(),
        user.total_prompts_transformed || 0,
        user.available_invites || 0
      ].join(","))
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `revven-users-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("User list exported!");
  };


  const addPromptMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("top_prompts").insert({
        original_prompt: originalPrompt,
        enhanced_prompt: enhancedPrompt,
        category,
        use_case_description: useCase,
        complexity_level: complexity,
        is_featured: isFeatured,
        created_by_admin_id: user!.id,
      });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["top-prompts"] });
      toast.success("Prompt added to library!");
      
      // Reset form
      setOriginalPrompt("");
      setEnhancedPrompt("");
      setUseCase("");
      setIsFeatured(false);
    },
    onError: () => {
      toast.error("Failed to add prompt");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!originalPrompt || !enhancedPrompt || !useCase) {
      toast.error("Please fill in all required fields");
      return;
    }
    
    addPromptMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!profile?.is_admin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <h1 className="text-4xl font-bold mb-8 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Admin Panel</h1>

        {/* Usage Analytics Quick Access */}
        <Card className="glass-card border-white/20 mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-semibold mb-2">Usage Analytics Dashboard</h3>
                <p className="text-muted-foreground">Track AI usage, costs, and user activity across all features</p>
              </div>
              <Button 
                onClick={() => window.location.href = '/admin/usage-analytics'}
                className="btn-glow"
              >
                View Analytics
              </Button>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="library" className="w-full">
          <TabsList className="grid w-full grid-cols-8 bg-muted/30">
            <TabsTrigger value="library">Library</TabsTrigger>
            <TabsTrigger value="tools">AI Tools</TabsTrigger>
            <TabsTrigger value="morphstyles">Morph Styles</TabsTrigger>
            <TabsTrigger value="challenges">Challenges</TabsTrigger>
            <TabsTrigger value="suggestions">Suggestions</TabsTrigger>
            <TabsTrigger value="invites">Invite Codes</TabsTrigger>
            <TabsTrigger value="requests">Requests</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
          </TabsList>

          <TabsContent value="library">
            <Card className="glass-card border-white/20">
              <CardHeader>
                <CardTitle>Add Prompt to Library</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="original">Original Prompt</Label>
                    <Textarea
                      id="original"
                      value={originalPrompt}
                      onChange={(e) => setOriginalPrompt(e.target.value)}
                      placeholder="Enter the basic prompt..."
                      className="input-glow min-h-[100px]"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="enhanced">Enhanced Prompt</Label>
                    <Textarea
                      id="enhanced"
                      value={enhancedPrompt}
                      onChange={(e) => setEnhancedPrompt(e.target.value)}
                      placeholder="Enter the enhanced version..."
                      className="input-glow min-h-[200px]"
                      required
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="category">Category</Label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger className="input-glow">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="glass-card border-primary/30">
                          <SelectItem value="analytical">Analytical</SelectItem>
                          <SelectItem value="creative">Creative</SelectItem>
                          <SelectItem value="technical">Technical</SelectItem>
                          <SelectItem value="conversational">Conversational</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="complexity">Complexity</Label>
                      <Select value={complexity} onValueChange={setComplexity}>
                        <SelectTrigger className="input-glow">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="glass-card border-primary/30">
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="usecase">Use Case Description</Label>
                    <Input
                      id="usecase"
                      value={useCase}
                      onChange={(e) => setUseCase(e.target.value)}
                      placeholder="Brief description of when to use this prompt..."
                      className="input-glow"
                      required
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="featured"
                      checked={isFeatured}
                      onCheckedChange={(checked) => setIsFeatured(checked as boolean)}
                    />
                    <Label htmlFor="featured" className="cursor-pointer">
                      Mark as Featured
                    </Label>
                  </div>

                  <Button
                    type="submit"
                    disabled={addPromptMutation.isPending}
                    className="w-full btn-glow py-6 text-lg"
                  >
                    {addPromptMutation.isPending ? "Adding..." : "Add to Library"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tools">
            <div className="space-y-6">
              <Card className="glass-card border-white/20">
                <CardHeader>
                  <CardTitle>{editingTool ? "Edit Tool" : "Create New Tool"}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="tool-title">Tool Title</Label>
                    <Input
                      id="tool-title"
                      value={toolTitle}
                      onChange={(e) => setToolTitle(e.target.value)}
                      placeholder="Enter tool title..."
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tool-image">Tool Image (optional)</Label>
                    <input
                      id="tool-image"
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => document.getElementById('tool-image')?.click()}
                      disabled={uploadingImage}
                      className="w-full"
                    >
                      {uploadingImage ? "Uploading..." : toolImage ? "Change Image" : "Upload Image"}
                    </Button>
                    {toolImage && (
                      <div className="mt-2">
                        <img src={toolImage} alt="Tool preview" className="w-32 h-32 object-cover rounded border border-primary/20" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tool-description">Description</Label>
                    <Textarea
                      id="tool-description"
                      value={toolDescription}
                      onChange={(e) => setToolDescription(e.target.value)}
                      placeholder="Describe what this tool does..."
                      className="min-h-[100px]"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tool-prompt">System Prompt (GPT-5)</Label>
                    <Textarea
                      id="tool-prompt"
                      value={toolPrompt}
                      onChange={(e) => setToolPrompt(e.target.value)}
                      placeholder="Enter the system prompt that will guide the AI..."
                      className="min-h-[200px]"
                    />
                    <p className="text-sm text-muted-foreground">
                      This prompt will not be visible to users. If users ask about it, they'll get: "Revven's prompts are proprietary"
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => createToolMutation.mutate()}
                      disabled={createToolMutation.isPending}
                      className="flex-1"
                    >
                      {createToolMutation.isPending ? "Saving..." : editingTool ? "Update Tool" : "Create Tool"}
                    </Button>
                    {editingTool && (
                      <Button
                        onClick={() => {
                          setEditingTool(null);
                          setToolTitle("");
                          setToolImage("");
                          setToolDescription("");
                          setToolPrompt("");
                        }}
                        variant="outline"
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="glass-card border-white/20">
                <CardHeader>
                  <CardTitle>Existing Tools</CardTitle>
                </CardHeader>
                <CardContent>
                  {!tools || tools.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No tools created yet.</p>
                  ) : (
                    <div className="space-y-4">
                      {tools.map((tool: any) => (
                        <div
                          key={tool.id}
                          className="p-4 border border-primary/20 rounded-sm flex items-center gap-4"
                        >
                          {tool.image_url && (
                            <img
                              src={tool.image_url}
                              alt={tool.title}
                              className="w-16 h-16 object-cover rounded"
                            />
                          )}
                          <div className="flex-1">
                            <h4 className="font-semibold">{tool.title}</h4>
                            {tool.description && (
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {tool.description}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">
                              Status: {tool.is_active ? "Active" : "Inactive"}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingTool(tool);
                                setToolTitle(tool.title);
                                setToolImage(tool.image_url || "");
                                setToolDescription(tool.description || "");
                                setToolPrompt(tool.system_prompt);
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => toggleToolActiveMutation.mutate({
                                toolId: tool.id,
                                isActive: tool.is_active
                              })}
                            >
                              {tool.is_active ? "Deactivate" : "Activate"}
                            </Button>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => {
                                    if (confirm(`Delete "${tool.title}"?`)) {
                                      deleteToolMutation.mutate(tool.id);
                                    }
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Delete tool</TooltipContent>
                            </Tooltip>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="morphstyles">
            <div className="space-y-6">
              <Card id="morph-style-form" className="glass-card border-white/20">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {editingStyle ? (
                      <>
                        <span className="text-primary">Edit Morph Style</span>
                        <span className="text-sm font-normal text-muted-foreground">({editingStyle.name})</span>
                      </>
                    ) : (
                      'Create New Morph Style'
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="style-name">Style Name</Label>
                    <Input
                      id="style-name"
                      value={morphStyleName}
                      onChange={(e) => setMorphStyleName(e.target.value)}
                      placeholder="e.g., Superhero, Anime Style..."
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="style-thumbnail">Thumbnail Image</Label>
                    <input
                      id="style-thumbnail"
                      type="file"
                      accept="image/*"
                      onChange={handleMorphStyleImageUpload}
                      disabled={uploadingStyleImage}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => document.getElementById('style-thumbnail')?.click()}
                      disabled={uploadingStyleImage}
                      className="w-full"
                    >
                      {uploadingStyleImage ? "Uploading..." : morphStyleThumbnail ? "Change Thumbnail" : "Upload Thumbnail"}
                    </Button>
                    {morphStyleThumbnail && (
                      <div className="mt-2">
                        <img src={morphStyleThumbnail} alt="Style preview" className="w-32 h-32 object-cover rounded border border-primary/20" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="style-prompt">Transformation Prompt (Hidden from Users)</Label>
                    <Textarea
                      id="style-prompt"
                      value={morphStylePrompt}
                      onChange={(e) => setMorphStylePrompt(e.target.value)}
                      placeholder="Transform this person into..."
                      className="min-h-[150px]"
                    />
                    <p className="text-sm text-muted-foreground">
                      This prompt will be sent to the AI but never shown to users. Be specific about the transformation style.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="style-order">Display Order</Label>
                    <Input
                      id="style-order"
                      type="number"
                      value={morphStyleOrder}
                      onChange={(e) => setMorphStyleOrder(e.target.value)}
                      placeholder="0"
                      min="0"
                    />
                    <p className="text-sm text-muted-foreground">
                      Lower numbers appear first
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      onClick={() => createMorphStyleMutation.mutate()}
                      disabled={createMorphStyleMutation.isPending}
                      className="flex-1"
                    >
                      {createMorphStyleMutation.isPending ? "Saving..." : editingStyle ? "Update Style" : "Create Style"}
                    </Button>
                    {editingStyle && (
                      <Button
                        type="button"
                        onClick={() => {
                          setEditingStyle(null);
                          setMorphStyleName("");
                          setMorphStyleThumbnail("");
                          setMorphStylePrompt("");
                          setMorphStyleOrder("0");
                        }}
                        variant="outline"
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="glass-card border-white/20">
                <CardHeader>
                  <CardTitle>Existing Morph Styles</CardTitle>
                </CardHeader>
                <CardContent>
                  {!morphStyles || morphStyles.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No styles created yet.</p>
                  ) : (
                    <div className="space-y-4">
                      {morphStyles.map((style: any) => (
                        <div
                          key={style.id}
                          className="p-4 border border-primary/20 rounded-sm flex items-center gap-4"
                        >
                          <img
                            src={style.thumbnail_url}
                            alt={style.name}
                            className="w-16 h-16 object-cover rounded"
                          />
                          <div className="flex-1">
                            <h4 className="font-semibold">{style.name}</h4>
                            <p className="text-xs text-muted-foreground mt-1">
                              Order: {style.display_order} | Status: {style.is_active ? "Active" : "Inactive"}
                            </p>
                            <p className="text-xs text-muted-foreground line-clamp-1 mt-1">
                              {style.prompt}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingStyle(style);
                                setMorphStyleName(style.name);
                                setMorphStyleThumbnail(style.thumbnail_url);
                                setMorphStylePrompt(style.prompt);
                                setMorphStyleOrder(style.display_order.toString());
                                // Scroll to form
                                setTimeout(() => {
                                  document.getElementById('morph-style-form')?.scrollIntoView({ 
                                    behavior: 'smooth', 
                                    block: 'start' 
                                  });
                                }, 100);
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => toggleMorphStyleActiveMutation.mutate({
                                styleId: style.id,
                                isActive: style.is_active
                              })}
                            >
                              {style.is_active ? "Deactivate" : "Activate"}
                            </Button>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => {
                                    if (confirm(`Delete "${style.name}"?`)) {
                                      deleteMorphStyleMutation.mutate(style.id);
                                    }
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Delete style</TooltipContent>
                            </Tooltip>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="challenges">
            <ChallengesManager />
          </TabsContent>

          <TabsContent value="suggestions">
            <Card className="glass-card border-white/20">
              <CardHeader>
                <CardTitle>User Suggestions</CardTitle>
                <p className="text-sm text-muted-foreground mt-2">
                  Review and manage suggestions from users
                </p>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="active" className="mb-4">
                  <TabsList className="glass-card">
                    <TabsTrigger value="active">Active</TabsTrigger>
                    <TabsTrigger value="completed">Completed</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="active">
                    {!suggestions?.filter((s: any) => s.status !== 'completed').length ? (
                      <p className="text-center text-muted-foreground py-8">No active suggestions</p>
                    ) : (
                      <div className="space-y-4">
                        {suggestions
                          .filter((s: any) => s.status !== 'completed')
                          .map((suggestion: any) => (
                            <Card key={suggestion.id} className="border-white/10">
                              <Collapsible>
                                <div className="p-4">
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                                        <h3 className="font-semibold">{suggestion.title}</h3>
                                        {suggestion.is_priority && (
                                          <span className="text-xs px-2 py-1 rounded-full bg-orange-500/20 text-orange-500 flex items-center gap-1">
                                            ⭐ Priority
                                          </span>
                                        )}
                                        <span
                                          className={`text-xs px-2 py-1 rounded-full ${
                                            suggestion.status === "pending"
                                              ? "bg-yellow-500/20 text-yellow-500"
                                              : suggestion.status === "approved"
                                              ? "bg-green-500/20 text-green-500"
                                              : "bg-red-500/20 text-red-500"
                                          }`}
                                        >
                                          {suggestion.status}
                                        </span>
                                      </div>
                                      <p className="text-sm text-muted-foreground mb-2">
                                        {suggestion.description}
                                      </p>
                                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                        <span>
                                          From: {suggestion.profiles?.display_name || suggestion.profiles?.email}
                                        </span>
                                        <span>
                                          Submitted: {new Date(suggestion.created_at).toLocaleDateString()}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex gap-2 items-start shrink-0">
                                      <div className="flex flex-col gap-2">
                                        {suggestion.status === 'pending' && (
                                          <>
                                            <Button
                                              size="sm"
                                              onClick={() =>
                                                updateSuggestionMutation.mutate({
                                                  suggestionId: suggestion.id,
                                                  status: "approved",
                                                })
                                              }
                                              disabled={updateSuggestionMutation.isPending}
                                            >
                                              Approve
                                            </Button>
                                            <Button
                                              size="sm"
                                              variant="destructive"
                                              onClick={() =>
                                                updateSuggestionMutation.mutate({
                                                  suggestionId: suggestion.id,
                                                  status: "rejected",
                                                })
                                              }
                                              disabled={updateSuggestionMutation.isPending}
                                            >
                                              Reject
                                            </Button>
                                          </>
                                        )}
                                        {suggestion.status === 'approved' && (
                                          <>
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              onClick={() =>
                                                updateSuggestionMutation.mutate({
                                                  suggestionId: suggestion.id,
                                                  is_priority: !suggestion.is_priority,
                                                })
                                              }
                                              disabled={updateSuggestionMutation.isPending}
                                            >
                                              {suggestion.is_priority ? '⭐ Priority' : 'Set Priority'}
                                            </Button>
                                            <Button
                                              size="sm"
                                              onClick={() => {
                                                setCompletingSuggestion(suggestion);
                                                setCompletionNotes("");
                                              }}
                                            >
                                              Mark Completed
                                            </Button>
                                          </>
                                        )}
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => deleteSuggestionMutation.mutate(suggestion.id)}
                                          disabled={deleteSuggestionMutation.isPending}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                      <CollapsibleTrigger asChild>
                                        <Button variant="ghost" size="sm" className="gap-2">
                                          <MessageSquare className="h-4 w-4" />
                                          <ChevronDown className="h-4 w-4" />
                                        </Button>
                                      </CollapsibleTrigger>
                                    </div>
                                  </div>
                                  <CollapsibleContent className="mt-4 pt-4 border-t">
                                    <SuggestionComments suggestionId={suggestion.id} />
                                  </CollapsibleContent>
                                </div>
                              </Collapsible>
                            </Card>
                          ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="completed">
                    {!suggestions?.filter((s: any) => s.status === 'completed').length ? (
                      <p className="text-center text-muted-foreground py-8">No completed suggestions</p>
                    ) : (
                      <div className="space-y-4">
                        {suggestions
                          .filter((s: any) => s.status === 'completed')
                          .map((suggestion: any) => (
                            <Card
                              key={suggestion.id}
                              className="border-purple-500/20 bg-purple-500/5"
                            >
                              <Collapsible>
                                <div className="p-4">
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-1">
                                        <h3 className="font-semibold">{suggestion.title}</h3>
                                        <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-500">
                                          Completed
                                        </span>
                                      </div>
                                      <p className="text-sm text-muted-foreground mb-2">
                                        {suggestion.description}
                                      </p>
                                      {suggestion.admin_notes && (
                                        <div className="mt-2 p-2 bg-background/50 rounded-sm">
                                          <p className="text-xs font-medium text-muted-foreground mb-1">
                                            Implementation Notes:
                                          </p>
                                          <p className="text-sm">{suggestion.admin_notes}</p>
                                        </div>
                                      )}
                                      <div className="flex items-center gap-4 text-xs text-muted-foreground mt-2">
                                        <span>
                                          From: {suggestion.profiles?.display_name || suggestion.profiles?.email}
                                        </span>
                                        <span>
                                          Completed: {new Date(suggestion.completed_at).toLocaleDateString()}
                                        </span>
                                      </div>
                                    </div>
                                    <CollapsibleTrigger asChild>
                                      <Button variant="ghost" size="sm" className="gap-2 shrink-0">
                                        <MessageSquare className="h-4 w-4" />
                                        <ChevronDown className="h-4 w-4" />
                                      </Button>
                                    </CollapsibleTrigger>
                                  </div>
                                  <CollapsibleContent className="mt-4 pt-4 border-t">
                                    <SuggestionComments suggestionId={suggestion.id} />
                                  </CollapsibleContent>
                                </div>
                              </Collapsible>
                            </Card>
                          ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* Completion Dialog */}
            <Dialog open={!!completingSuggestion} onOpenChange={(open) => !open && setCompletingSuggestion(null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Mark Suggestion as Completed</DialogTitle>
                  <DialogDescription>
                    Add notes about what was implemented. The user will be notified automatically.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Suggestion Title</Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      {completingSuggestion?.title}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="completion-notes">Implementation Notes (optional)</Label>
                    <Textarea
                      id="completion-notes"
                      value={completionNotes}
                      onChange={(e) => setCompletionNotes(e.target.value)}
                      placeholder="Describe what was implemented..."
                      className="min-h-[100px]"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setCompletingSuggestion(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => {
                      updateSuggestionMutation.mutate({
                        suggestionId: completingSuggestion!.id,
                        status: 'completed',
                        admin_notes: completionNotes || null,
                        completed_at: new Date().toISOString(),
                      });
                      setCompletingSuggestion(null);
                    }}
                    disabled={updateSuggestionMutation.isPending}
                  >
                    Mark as Completed
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </TabsContent>

          <TabsContent value="requests">
            <Card className="glass-card border-white/20">
              <CardHeader>
                <CardTitle>Invite Requests</CardTitle>
                <p className="text-sm text-muted-foreground mt-2">
                  Review and approve user requests for more invites
                </p>
              </CardHeader>
              <CardContent>
                {!inviteRequests?.length ? (
                  <p className="text-center text-muted-foreground py-8">No pending requests</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>User</TableHead>
                          <TableHead>Message</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {inviteRequests.map((request: any) => (
                          <TableRow key={request.id}>
                            <TableCell>
                              <div>
                                <p className="font-medium">{request.profiles?.display_name}</p>
                                <p className="text-xs text-muted-foreground">{request.profiles?.email}</p>
                              </div>
                            </TableCell>
                            <TableCell className="max-w-xs truncate">
                              {request.message || "—"}
                            </TableCell>
                            <TableCell>
                              {new Date(request.created_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                request.status === 'approved' 
                                  ? 'bg-primary/20 text-primary'
                                  : request.status === 'rejected'
                                  ? 'bg-destructive/20 text-destructive'
                                  : 'bg-muted text-muted-foreground'
                              }`}>
                                {request.status}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              {request.status === 'pending' && (
                                <div className="flex gap-2 justify-end">
                                  <Button
                                    size="sm"
                                    onClick={() => resolveRequestMutation.mutate({
                                      requestId: request.id,
                                      status: 'approved',
                                      userId: request.user_id,
                                      amount: 5
                                    })}
                                    disabled={resolveRequestMutation.isPending}
                                  >
                                    Approve (5)
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => resolveRequestMutation.mutate({
                                      requestId: request.id,
                                      status: 'rejected'
                                    })}
                                    disabled={resolveRequestMutation.isPending}
                                  >
                                    Reject
                                  </Button>
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="invites">
            <Card className="glass-card border-white/20">
              <CardHeader>
                <div>
                  <CardTitle>Admin Invite Codes</CardTitle>
                  <p className="text-sm text-muted-foreground mt-2">
                    Generate exclusive access codes (admin-created codes don't consume user invites)
                  </p>
                </div>
                <div className="flex items-center gap-4 mt-4">
                  <div className="flex-1">
                    <Label>Membership Tier</Label>
                    <Select value={selectedTier} onValueChange={(value: "elite" | "basic") => setSelectedTier(value)}>
                      <SelectTrigger className="input-glow">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="glass-card border-primary/30">
                        <SelectItem value="elite">Elite - Unlimited Invites + Affiliate Links</SelectItem>
                        <SelectItem value="basic">Basic - 5 Invites Only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button 
                    onClick={() => createInviteCodeMutation.mutate(selectedTier)}
                    disabled={createInviteCodeMutation.isPending}
                    className="btn-glow gap-2 mt-6"
                  >
                    <Plus className="h-4 w-4" />
                    Generate Code
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {codesLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  </div>
                ) : !inviteCodes?.length ? (
                  <p className="text-center text-muted-foreground py-8">No invite codes yet</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Code</TableHead>
                          <TableHead>Tier</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Uses</TableHead>
                          <TableHead>Created</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {inviteCodes.map((invite: any) => (
                          <TableRow key={invite.id}>
                            <TableCell className="font-mono font-bold text-primary">
                              {invite.code}
                            </TableCell>
                            <TableCell>
                               <span className={`text-xs px-2 py-1 rounded-full ${
                                invite.membership_tier === 'elite' 
                                  ? 'bg-primary/20 text-primary font-semibold'
                                  : 'bg-muted text-muted-foreground'
                              }`}>
                                {invite.membership_tier === 'elite' ? 'Pro' : 'Basic'}
                              </span>
                            </TableCell>
                            <TableCell>
                              {invite.use_count >= invite.max_uses ? (
                                <span className="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground">
                                  Used
                                </span>
                              ) : invite.is_active ? (
                                <span className="text-xs px-2 py-1 rounded-full bg-primary/20 text-primary">
                                  Active
                                </span>
                              ) : (
                                <span className="text-xs px-2 py-1 rounded-full bg-destructive/20 text-destructive">
                                  Inactive
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              {invite.use_count} / {invite.max_uses}
                            </TableCell>
                            <TableCell>
                              {new Date(invite.created_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => copyToClipboard(invite.code)}
                                className="gap-2"
                              >
                                {copiedCode === invite.code ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Copy
                                  </>
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users">
            <div className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <Card className="glass-card border-primary/30">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Gift className="h-5 w-5 text-primary" />
                      Grant Invites to User
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="grantUserId">User ID</Label>
                        <Input
                          id="grantUserId"
                          value={grantUserId}
                          onChange={(e) => setGrantUserId(e.target.value)}
                          placeholder="Enter user ID"
                          className="input-glow"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="grantAmount">Number of Invites</Label>
                        <Input
                          id="grantAmount"
                          type="number"
                          value={grantAmount}
                          onChange={(e) => setGrantAmount(e.target.value)}
                          placeholder="5"
                          className="input-glow"
                        />
                      </div>
                      <Button
                        onClick={() => grantInvitesMutation.mutate({ 
                          userId: grantUserId, 
                          amount: parseInt(grantAmount) 
                        })}
                        disabled={grantInvitesMutation.isPending || !grantUserId}
                        className="btn-glow w-full"
                      >
                        Grant Invites
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-card border-primary/30">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Gift className="h-5 w-5 text-primary" />
                      Grant Invites to All Users
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="grantAllAmount">Number of Invites per User</Label>
                        <Input
                          id="grantAllAmount"
                          type="number"
                          value={grantAllAmount}
                          onChange={(e) => setGrantAllAmount(e.target.value)}
                          placeholder="5"
                          className="input-glow"
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        This will add invites to all non-admin users
                      </p>
                      <Button
                        onClick={() => grantAllInvitesMutation.mutate(parseInt(grantAllAmount))}
                        disabled={grantAllInvitesMutation.isPending}
                        className="btn-glow w-full"
                      >
                        Grant to All
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="glass-card border-primary/30 mb-6">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Gift className="h-5 w-5 text-primary" />
                    Adjust User Video Credits
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-2">
                    Credit users back for failed video generations. Use negative numbers to reduce usage (e.g., -1 refunds 1 credit)
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="videoCreditEmail">User Email</Label>
                      <Input
                        id="videoCreditEmail"
                        type="email"
                        value={videoCreditEmail}
                        onChange={(e) => setVideoCreditEmail(e.target.value)}
                        placeholder="user@example.com"
                        className="input-glow"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="videoCreditAdjustment">Credit Adjustment</Label>
                      <Input
                        id="videoCreditAdjustment"
                        type="number"
                        value={videoCreditAdjustment}
                        onChange={(e) => setVideoCreditAdjustment(e.target.value)}
                        placeholder="-1"
                        className="input-glow"
                      />
                      <p className="text-xs text-muted-foreground">
                        Use negative to refund (e.g., -1 gives back 1 credit), positive to charge
                      </p>
                    </div>
                    <Button
                      onClick={() => adjustVideoCredits.mutate({ 
                        email: videoCreditEmail, 
                        adjustment: parseInt(videoCreditAdjustment) 
                      })}
                      disabled={adjustVideoCredits.isPending || !videoCreditEmail}
                      className="btn-glow w-full"
                    >
                      {adjustVideoCredits.isPending ? "Adjusting..." : "Adjust Video Credits"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="glass-card border-white/20">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>User Database</CardTitle>
                    <Button onClick={exportUsers} className="btn-glow gap-2">
                      <Download className="h-4 w-4" />
                      Export CSV
                    </Button>
                  </div>
                  <div className="flex items-center gap-4 mt-4">
                    <div className="relative flex-1 max-w-md">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Search by email..."
                        value={emailSearch}
                        onChange={(e) => setEmailSearch(e.target.value)}
                        className="input-glow pl-10"
                      />
                    </div>
                    <p className="text-sm text-muted-foreground whitespace-nowrap">
                      Total users: {allUsers?.length || 0}
                    </p>
                  </div>
                </CardHeader>
              <CardContent>
                {usersLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                  </div>
                ) : !allUsers?.length ? (
                  <p className="text-center text-muted-foreground py-8">No users yet</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Email</TableHead>
                          <TableHead>Display Name</TableHead>
                          <TableHead>Tier</TableHead>
                          <TableHead>Joined</TableHead>
                          <TableHead>Prompts</TableHead>
                          <TableHead>Available Invites</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {allUsers
                          .filter((user: any) => 
                            user.email?.toLowerCase().includes(emailSearch.toLowerCase())
                          )
                          .map((user: any) => (
                          <TableRow key={user.id}>
                            <TableCell className="font-medium">{user.email}</TableCell>
                            <TableCell>{user.display_name || "—"}</TableCell>
                            <TableCell>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                user.is_beast
                                  ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold'
                                  : user.is_elite 
                                  ? 'bg-primary/20 text-primary font-semibold'
                                  : 'bg-muted text-muted-foreground'
                              }`}>
                                {user.is_beast ? 'Beast 🔥' : user.is_elite ? 'Elite' : 'Basic'}
                              </span>
                            </TableCell>
                            <TableCell>{new Date(user.created_at).toLocaleDateString()}</TableCell>
                            <TableCell>{user.total_prompts_transformed || 0}</TableCell>
                            <TableCell className="font-semibold text-primary">
                              {(user.is_elite || user.is_beast) ? 'Unlimited' : (user.available_invites || 0)}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex gap-2 justify-end">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => changeTierMutation.mutate({
                                    userId: user.id,
                                    tier: user.is_beast ? 'elite' : user.is_elite ? 'basic' : 'elite'
                                  })}
                                  disabled={changeTierMutation.isPending}
                                >
                                  {user.is_beast ? 'Downgrade to Elite' : user.is_elite ? 'Downgrade to Basic' : 'Upgrade to Elite'}
                                </Button>
                                {!user.is_beast && (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                                    onClick={() => changeTierMutation.mutate({
                                      userId: user.id,
                                      tier: 'beast'
                                    })}
                                    disabled={changeTierMutation.isPending}
                                  >
                                    Upgrade to Beast 🔥
                                  </Button>
                                )}
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setResetPasswordEmail(user.email);
                                        setTemporaryPassword("");
                                        setConfirmTemporaryPassword("");
                                      }}
                                      disabled={resetUserPasswordMutation.isPending}
                                    >
                                      <KeyRound className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Set temporary password</TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => {
                                        setDeleteUserId(user.id);
                                        setDeleteUserEmail(user.email);
                                      }}
                                      disabled={deleteUserMutation.isPending}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Delete user</TooltipContent>
                                </Tooltip>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!resetPasswordEmail} onOpenChange={(open) => {
        if (!open) {
          setResetPasswordEmail("");
          setTemporaryPassword("");
          setConfirmTemporaryPassword("");
        }
      }}>
        <DialogContent className="glass-card border-border/60 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set temporary password</DialogTitle>
            <DialogDescription>
              This updates the password for <strong>{resetPasswordEmail}</strong> without sending an email. Share it only through a secure private channel.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="temporary-password">Temporary password</Label>
              <Input
                id="temporary-password"
                type="password"
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                className="input-glow"
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-temporary-password">Confirm temporary password</Label>
              <Input
                id="confirm-temporary-password"
                type="password"
                value={confirmTemporaryPassword}
                onChange={(e) => setConfirmTemporaryPassword(e.target.value)}
                className="input-glow"
                autoComplete="new-password"
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Use at least 8 characters. Ask the user to change this after signing in.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setResetPasswordEmail("");
                setTemporaryPassword("");
                setConfirmTemporaryPassword("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => resetUserPasswordMutation.mutate({
                email: resetPasswordEmail,
                password: temporaryPassword,
              })}
              disabled={resetUserPasswordMutation.isPending || !temporaryPassword || !confirmTemporaryPassword}
              className="btn-glow"
            >
              {resetUserPasswordMutation.isPending ? "Saving..." : "Set Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteUserId} onOpenChange={(open) => { if (!open) setDeleteUserId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the user account for <strong>{deleteUserEmail}</strong> and all associated data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteUserId && deleteUserMutation.mutate(deleteUserId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete User
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
