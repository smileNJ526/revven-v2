import { useState } from "react";
import { Link, Navigate } from "react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Gift,
  KeyRound,
  MessageSquare,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { SuggestionComments } from "@/components/SuggestionComments";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
// A parallel agent is creating this file. If it doesn't exist yet during
// typecheck, ignore ONLY that missing-module error.
import { V2ChallengesManager } from "@/components/v2/admin/V2ChallengesManager";

/**
 * v2 port of the v1 admin panel (src/pages/Admin.tsx). Same Supabase queries,
 * mutations, and RPC calls; UI rebuilt with shadcn primitives + v2 tokens.
 */
export default function V2Admin() {
  return (
    <V2Layout>
      <V2AdminContent />
    </V2Layout>
  );
}

function V2AdminContent() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const portalStyle = { zoom: scale } as const;

  // Library form
  const [originalPrompt, setOriginalPrompt] = useState("");
  const [enhancedPrompt, setEnhancedPrompt] = useState("");
  const [category, setCategory] = useState("analytical");
  const [useCase, setUseCase] = useState("");
  const [complexity, setComplexity] = useState("medium");
  const [isFeatured, setIsFeatured] = useState(false);

  // Invite codes / users
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [grantUserId, setGrantUserId] = useState("");
  const [grantAmount, setGrantAmount] = useState("5");
  const [grantAllAmount, setGrantAllAmount] = useState("5");
  const [selectedTier, setSelectedTier] = useState<"elite" | "basic">("basic");
  const [pendingDelete, setPendingDelete] = useState<{
    kind: "tool" | "morphStyle" | "suggestion";
    id: string;
    label: string;
  } | null>(null);
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [deleteUserEmail, setDeleteUserEmail] = useState<string>("");
  const [resetPasswordEmail, setResetPasswordEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [confirmTemporaryPassword, setConfirmTemporaryPassword] = useState("");
  const [emailSearch, setEmailSearch] = useState("");
  const [videoCreditEmail, setVideoCreditEmail] = useState("");
  const [videoCreditAdjustment, setVideoCreditAdjustment] = useState("-1");

  // Tools management
  const [toolTitle, setToolTitle] = useState("");
  const [toolImage, setToolImage] = useState("");
  const [toolDescription, setToolDescription] = useState("");
  const [toolPrompt, setToolPrompt] = useState("");
  const [editingTool, setEditingTool] = useState<any>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Morph styles management
  const [morphStyleName, setMorphStyleName] = useState("");
  const [morphStyleThumbnail, setMorphStyleThumbnail] = useState("");
  const [morphStylePrompt, setMorphStylePrompt] = useState("");
  const [morphStyleOrder, setMorphStyleOrder] = useState("0");
  const [editingStyle, setEditingStyle] = useState<any>(null);
  const [uploadingStyleImage, setUploadingStyleImage] = useState(false);

  // Suggestions management
  const [completingSuggestion, setCompletingSuggestion] = useState<any>(null);
  const [completionNotes, setCompletionNotes] = useState("");

  const { data: profile, isLoading } = useUserProfile();

  const { data: allUsers, isLoading: usersLoading } = useQuery({
    queryKey: ["all-users"],
    queryFn: async () => {
      let allProfiles: any[] = [];
      let start = 0;
      const batchSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from("profiles_with_roles")
          .select(
            "id, email, display_name, created_at, total_prompts_transformed, available_invites, is_elite, is_beast, is_admin",
          )
          .order("created_at", { ascending: false })
          .range(start, start + batchSize - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allProfiles = [...allProfiles, ...data];
          start += batchSize;
          hasMore = data.length === batchSize;
        } else {
          hasMore = false;
        }
      }

      return allProfiles.map((u) => ({
        ...u,
        tier: u.is_beast ? "beast" : u.is_elite ? "elite" : "basic",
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
      const { data: suggestionsData, error: suggestionsError } = await supabase
        .from("suggestions")
        .select("*")
        .order("created_at", { ascending: false });

      if (suggestionsError) throw suggestionsError;

      const userIds = [...new Set(suggestionsData?.map((s) => s.user_id) || [])];

      if (userIds.length === 0) return [];

      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, email, display_name")
        .in("id", userIds);

      if (profilesError) throw profilesError;

      const profilesMap = new Map(profilesData?.map((p) => [p.id, p]) || []);

      return (
        suggestionsData?.map((suggestion) => ({
          ...suggestion,
          profiles: profilesMap.get(suggestion.user_id),
        })) || []
      );
    },
    enabled: !!profile?.is_admin,
  });

  const generateInviteCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "";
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
      v2Toast.success({
        title: `${tier === "elite" ? "Pro" : "Basic"} invite code created: ${code}`,
      });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to create invite code" });
    },
  });

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    v2Toast.success({ title: "Code copied to clipboard!" });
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
      v2Toast.success({ title: "Invites granted successfully!" });
      setGrantUserId("");
      setGrantAmount("5");
    },
    onError: () => {
      v2Toast.error({ title: "Failed to grant invites" });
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
      v2Toast.success({ title: "Invites granted to all users!" });
      setGrantAllAmount("5");
    },
    onError: () => {
      v2Toast.error({ title: "Failed to grant invites" });
    },
  });

  const resolveRequestMutation = useMutation({
    mutationFn: async ({
      requestId,
      status,
      userId,
      amount,
    }: {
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
          resolved_by: user!.id,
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
      v2Toast.success({ title: "Request resolved!" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to resolve request" });
    },
  });

  const changeTierMutation = useMutation({
    mutationFn: async ({ userId, tier }: { userId: string; tier: string }) => {
      const { data, error } = await supabase.rpc("change_user_tier", {
        target_user_id: userId,
        new_tier: tier,
      });
      if (error) throw error;
      return data as {
        success: boolean;
        user_id: string;
        new_tier: string;
        new_role: string;
        deleted_count: number;
      };
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["all-users"] });
      await queryClient.refetchQueries({ queryKey: ["all-users"], exact: true });
      await queryClient.invalidateQueries({ queryKey: ["profile"] });

      v2Toast.success({
        title: `User upgraded to ${data.new_tier} tier (${data.new_role}) - Page will refresh to show updated data`,
      });

      setTimeout(() => {
        window.location.reload();
      }, 1500);
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      v2Toast.error({ title: getFriendlyErrorMessage(error.message, "Tier update") });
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
      v2Toast.success({ title: "User deleted successfully" });
      setDeleteUserId(null);
      setDeleteUserEmail("");
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      v2Toast.error({ title: getFriendlyErrorMessage(error.message, "User deletion") });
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
      v2Toast.success({ title: `Temporary password set for ${resetPasswordEmail}` });
      setResetPasswordEmail("");
      setTemporaryPassword("");
      setConfirmTemporaryPassword("");
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      v2Toast.error({ title: getFriendlyErrorMessage(error.message, "Password reset") });
    },
  });

  const adjustVideoCredits = useMutation({
    mutationFn: async ({ email, adjustment }: { email: string; adjustment: number }) => {
      const { data: userProfile, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", email.toLowerCase())
        .maybeSingle();
      if (profileError) throw profileError;
      if (!userProfile) throw new Error(`User not found with email: ${email}`);

      const { error } = await supabase.rpc("admin_adjust_video_credits", {
        target_user_id: userProfile.id,
        credit_adjustment: adjustment,
      });
      if (error) throw error;
      return { email, adjustment };
    },
    onSuccess: (data: any) => {
      v2Toast.success({
        title: `Video credits adjusted for ${data.email} by ${
          data.adjustment > 0 ? "+" : ""
        }${data.adjustment}`,
      });
      setVideoCreditEmail("");
      setVideoCreditAdjustment("-1");
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      v2Toast.error({
        title: getFriendlyErrorMessage(error.message, "Video credits adjustment"),
      });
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
      v2Toast.success({ title: editingTool ? "Tool updated!" : "Tool created!" });
      setToolTitle("");
      setToolImage("");
      setToolDescription("");
      setToolPrompt("");
      setEditingTool(null);
    },
    onError: (error: any) => {
      v2Toast.error({ title: error.message || "Failed to save tool" });
    },
  });

  const deleteToolMutation = useMutation({
    mutationFn: async (toolId: string) => {
      const { error } = await supabase.from("tools").delete().eq("id", toolId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["admin-tools"] });
      v2Toast.success({ title: "Tool deleted" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete tool" });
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
      v2Toast.success({ title: "Tool status updated" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to update tool" });
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingImage(true);
      const fileExt = file.name.split(".").pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `tool-images/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("prompt-images")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("prompt-images").getPublicUrl(filePath);

      setToolImage(publicUrl);
      v2Toast.success({ title: "Image uploaded successfully" });
    } catch (error: any) {
      v2Toast.error({ title: error.message });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleMorphStyleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingStyleImage(true);
      const fileExt = file.name.split(".").pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `morph-style-images/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("prompt-images")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("prompt-images").getPublicUrl(filePath);

      setMorphStyleThumbnail(publicUrl);
      v2Toast.success({ title: "Image uploaded successfully" });
    } catch (error: any) {
      v2Toast.error({ title: error.message });
    } finally {
      setUploadingStyleImage(false);
    }
  };

  const createMorphStyleMutation = useMutation({
    mutationFn: async () => {
      if (
        !morphStyleName.trim() ||
        !morphStylePrompt.trim() ||
        !morphStyleThumbnail.trim()
      ) {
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
      v2Toast.success({ title: editingStyle ? "Style updated!" : "Style created!" });
      setMorphStyleName("");
      setMorphStyleThumbnail("");
      setMorphStylePrompt("");
      setMorphStyleOrder("0");
      setEditingStyle(null);
    },
    onError: (error: any) => {
      v2Toast.error({ title: error.message || "Failed to save style" });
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
      v2Toast.success({ title: "Style deleted" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete style" });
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
      v2Toast.success({ title: "Style status updated" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to update style" });
    },
  });

  const updateSuggestionMutation = useMutation({
    mutationFn: async ({
      suggestionId,
      status,
      is_priority,
      admin_notes,
      completed_at,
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
        if (status !== "completed") {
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
      v2Toast.success({ title: "Suggestion updated" });
    },
    onError: (error: any) => {
      v2Toast.error({ title: error.message || "Failed to update suggestion" });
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
      v2Toast.success({ title: "Suggestion deleted" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete suggestion" });
    },
  });

  const exportUsers = () => {
    if (!allUsers) return;

    const csv = [
      [
        "Email",
        "Display Name",
        "Created At",
        "Prompts Transformed",
        "Available Invites",
      ].join(","),
      ...allUsers.map((u: any) =>
        [
          u.email,
          u.display_name || "",
          new Date(u.created_at).toLocaleDateString(),
          u.total_prompts_transformed || 0,
          u.available_invites || 0,
        ].join(","),
      ),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `revven-users-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    v2Toast.success({ title: "User list exported!" });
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
      v2Toast.success({ title: "Prompt added to library!" });

      setOriginalPrompt("");
      setEnhancedPrompt("");
      setUseCase("");
      setIsFeatured(false);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to add prompt" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!originalPrompt || !enhancedPrompt || !useCase) {
      v2Toast.error({ title: "Please fill in all required fields" });
      return;
    }

    addPromptMutation.mutate();
  };

  if (isLoading) {
    return <V2LoadingState fullPage />;
  }

  if (!profile?.is_admin) {
    return <Navigate to="/v2/home" replace />;
  }

  return (
    <TooltipProvider>
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="mb-8">
          <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">Admin Panel</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage the library, tools, users, and more.
          </p>
        </div>

        {/* Usage Analytics Quick Access */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="mb-1 text-lg font-semibold">
                  Usage Analytics Dashboard
                </h3>
                <p className="text-sm text-muted-foreground">
                  Track AI usage, costs, and user activity across all features
                </p>
              </div>
              <Button asChild>
                <Link to="/v2/admin/usage-analytics">View Analytics</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="library" className="w-full">
          <TabsList className="grid w-full grid-cols-4 md:grid-cols-8">
            <TabsTrigger value="library">Library</TabsTrigger>
            <TabsTrigger value="tools">AI Tools</TabsTrigger>
            <TabsTrigger value="morphstyles">Morph Styles</TabsTrigger>
            <TabsTrigger value="challenges">Challenges</TabsTrigger>
            <TabsTrigger value="suggestions">Suggestions</TabsTrigger>
            <TabsTrigger value="invites">Invite Codes</TabsTrigger>
            <TabsTrigger value="requests">Requests</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
          </TabsList>

          {/* ------------------------------- Library ------------------------------ */}
          <TabsContent value="library" className="mt-6">
            <Card>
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
                      className="min-h-[100px]"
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
                      className="min-h-[200px]"
                      required
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="category">Category</Label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger id="category">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className={portalClass} style={portalStyle}>
                          <SelectItem value="analytical">Analytical</SelectItem>
                          <SelectItem value="creative">Creative</SelectItem>
                          <SelectItem value="technical">Technical</SelectItem>
                          <SelectItem value="conversational">
                            Conversational
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="complexity">Complexity</Label>
                      <Select value={complexity} onValueChange={setComplexity}>
                        <SelectTrigger id="complexity">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className={portalClass} style={portalStyle}>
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
                    className="w-full"
                  >
                    {addPromptMutation.isPending ? "Adding..." : "Add to Library"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ------------------------------- AI Tools ----------------------------- */}
          <TabsContent value="tools" className="mt-6">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>
                    {editingTool ? "Edit Tool" : "Create New Tool"}
                  </CardTitle>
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
                      onClick={() => document.getElementById("tool-image")?.click()}
                      disabled={uploadingImage}
                      className="w-full"
                    >
                      {uploadingImage
                        ? "Uploading..."
                        : toolImage
                          ? "Change Image"
                          : "Upload Image"}
                    </Button>
                    {toolImage && (
                      <div className="mt-2">
                        <img
                          src={toolImage}
                          alt="Tool preview"
                          className="h-32 w-32 rounded border border-border object-cover"
                        />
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
                      This prompt will not be visible to users. If users ask about
                      it, they'll get: "Revven's prompts are proprietary"
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => createToolMutation.mutate()}
                      disabled={createToolMutation.isPending}
                      className="flex-1"
                    >
                      {createToolMutation.isPending
                        ? "Saving..."
                        : editingTool
                          ? "Update Tool"
                          : "Create Tool"}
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

              <Card>
                <CardHeader>
                  <CardTitle>Existing Tools</CardTitle>
                </CardHeader>
                <CardContent>
                  {!tools || tools.length === 0 ? (
                    <p className="py-8 text-center text-muted-foreground">
                      No tools created yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {tools.map((tool: any) => (
                        <div
                          key={tool.id}
                          className="flex items-center gap-4 rounded-lg border border-border p-4"
                        >
                          {tool.image_url && (
                            <img
                              src={tool.image_url}
                              alt={tool.title}
                              className="h-16 w-16 rounded object-cover"
                            />
                          )}
                          <div className="flex-1">
                            <h4 className="font-semibold">{tool.title}</h4>
                            {tool.description && (
                              <p className="line-clamp-2 text-sm text-muted-foreground">
                                {tool.description}
                              </p>
                            )}
                            <p className="mt-1 text-xs text-muted-foreground">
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
                              onClick={() =>
                                toggleToolActiveMutation.mutate({
                                  toolId: tool.id,
                                  isActive: tool.is_active,
                                })
                              }
                            >
                              {tool.is_active ? "Deactivate" : "Activate"}
                            </Button>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: "tool",
                                      id: tool.id,
                                      label: tool.title,
                                    })
                                  }
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent
                                className={portalClass}
                                style={portalStyle}
                              >
                                Delete tool
                              </TooltipContent>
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

          {/* ----------------------------- Morph Styles --------------------------- */}
          <TabsContent value="morphstyles" className="mt-6">
            <div className="space-y-6">
              <Card id="v2-morph-style-form">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    {editingStyle ? (
                      <>
                        <span className="text-primary">Edit Morph Style</span>
                        <span className="text-sm font-normal text-muted-foreground">
                          ({editingStyle.name})
                        </span>
                      </>
                    ) : (
                      "Create New Morph Style"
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
                      onClick={() =>
                        document.getElementById("style-thumbnail")?.click()
                      }
                      disabled={uploadingStyleImage}
                      className="w-full"
                    >
                      {uploadingStyleImage
                        ? "Uploading..."
                        : morphStyleThumbnail
                          ? "Change Thumbnail"
                          : "Upload Thumbnail"}
                    </Button>
                    {morphStyleThumbnail && (
                      <div className="mt-2">
                        <img
                          src={morphStyleThumbnail}
                          alt="Style preview"
                          className="h-32 w-32 rounded border border-border object-cover"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="style-prompt">
                      Transformation Prompt (Hidden from Users)
                    </Label>
                    <Textarea
                      id="style-prompt"
                      value={morphStylePrompt}
                      onChange={(e) => setMorphStylePrompt(e.target.value)}
                      placeholder="Transform this person into..."
                      className="min-h-[150px]"
                    />
                    <p className="text-sm text-muted-foreground">
                      This prompt will be sent to the AI but never shown to users.
                      Be specific about the transformation style.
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
                      {createMorphStyleMutation.isPending
                        ? "Saving..."
                        : editingStyle
                          ? "Update Style"
                          : "Create Style"}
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

              <Card>
                <CardHeader>
                  <CardTitle>Existing Morph Styles</CardTitle>
                </CardHeader>
                <CardContent>
                  {!morphStyles || morphStyles.length === 0 ? (
                    <p className="py-8 text-center text-muted-foreground">
                      No styles created yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {morphStyles.map((style: any) => (
                        <div
                          key={style.id}
                          className="flex items-center gap-4 rounded-lg border border-border p-4"
                        >
                          <img
                            src={style.thumbnail_url}
                            alt={style.name}
                            className="h-16 w-16 rounded object-cover"
                          />
                          <div className="flex-1">
                            <h4 className="font-semibold">{style.name}</h4>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Order: {style.display_order} | Status:{" "}
                              {style.is_active ? "Active" : "Inactive"}
                            </p>
                            <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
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
                                setTimeout(() => {
                                  document
                                    .getElementById("v2-morph-style-form")
                                    ?.scrollIntoView({
                                      behavior: "smooth",
                                      block: "start",
                                    });
                                }, 100);
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                toggleMorphStyleActiveMutation.mutate({
                                  styleId: style.id,
                                  isActive: style.is_active,
                                })
                              }
                            >
                              {style.is_active ? "Deactivate" : "Activate"}
                            </Button>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: "morphStyle",
                                      id: style.id,
                                      label: style.name,
                                    })
                                  }
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent
                                className={portalClass}
                                style={portalStyle}
                              >
                                Delete style
                              </TooltipContent>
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

          {/* ------------------------------ Challenges ---------------------------- */}
          <TabsContent value="challenges" className="mt-6">
            <V2ChallengesManager />
          </TabsContent>

          {/* ----------------------------- Suggestions ---------------------------- */}
          <TabsContent value="suggestions" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>User Suggestions</CardTitle>
                <p className="mt-2 text-sm text-muted-foreground">
                  Review and manage suggestions from users
                </p>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="active" className="mb-4">
                  <TabsList>
                    <TabsTrigger value="active">Active</TabsTrigger>
                    <TabsTrigger value="completed">Completed</TabsTrigger>
                  </TabsList>

                  <TabsContent value="active" className="mt-4">
                    {!suggestions?.filter((s: any) => s.status !== "completed")
                      .length ? (
                      <p className="py-8 text-center text-muted-foreground">
                        No active suggestions
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {suggestions
                          .filter((s: any) => s.status !== "completed")
                          .map((suggestion: any) => (
                            <Card key={suggestion.id}>
                              <Collapsible>
                                <div className="p-4">
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                      <div className="mb-1 flex flex-wrap items-center gap-2">
                                        <h3 className="font-semibold">
                                          {suggestion.title}
                                        </h3>
                                        {suggestion.is_priority && (
                                          <Badge variant="secondary">
                                            ⭐ Priority
                                          </Badge>
                                        )}
                                        <Badge
                                          variant={
                                            suggestion.status === "rejected"
                                              ? "destructive"
                                              : suggestion.status === "approved"
                                                ? "default"
                                                : "outline"
                                          }
                                        >
                                          {suggestion.status}
                                        </Badge>
                                      </div>
                                      <p className="mb-2 text-sm text-muted-foreground">
                                        {suggestion.description}
                                      </p>
                                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                        <span>
                                          From:{" "}
                                          {suggestion.profiles?.display_name ||
                                            suggestion.profiles?.email}
                                        </span>
                                        <span>
                                          Submitted:{" "}
                                          {new Date(
                                            suggestion.created_at,
                                          ).toLocaleDateString()}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex shrink-0 items-start gap-2">
                                      <div className="flex flex-col gap-2">
                                        {suggestion.status === "pending" && (
                                          <>
                                            <Button
                                              size="sm"
                                              onClick={() =>
                                                updateSuggestionMutation.mutate({
                                                  suggestionId: suggestion.id,
                                                  status: "approved",
                                                })
                                              }
                                              disabled={
                                                updateSuggestionMutation.isPending
                                              }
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
                                              disabled={
                                                updateSuggestionMutation.isPending
                                              }
                                            >
                                              Reject
                                            </Button>
                                          </>
                                        )}
                                        {suggestion.status === "approved" && (
                                          <>
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              onClick={() =>
                                                updateSuggestionMutation.mutate({
                                                  suggestionId: suggestion.id,
                                                  is_priority:
                                                    !suggestion.is_priority,
                                                })
                                              }
                                              disabled={
                                                updateSuggestionMutation.isPending
                                              }
                                            >
                                              {suggestion.is_priority
                                                ? "⭐ Priority"
                                                : "Set Priority"}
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
                                          onClick={() =>
                                            setPendingDelete({
                                              kind: "suggestion",
                                              id: suggestion.id,
                                              label: suggestion.title,
                                            })
                                          }
                                          disabled={
                                            deleteSuggestionMutation.isPending
                                          }
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                      <CollapsibleTrigger asChild>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="gap-2"
                                        >
                                          <MessageSquare className="h-4 w-4" />
                                          <ChevronDown className="h-4 w-4" />
                                        </Button>
                                      </CollapsibleTrigger>
                                    </div>
                                  </div>
                                  <CollapsibleContent className="mt-4 border-t border-border pt-4">
                                    <SuggestionComments
                                      suggestionId={suggestion.id}
                                    />
                                  </CollapsibleContent>
                                </div>
                              </Collapsible>
                            </Card>
                          ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="completed" className="mt-4">
                    {!suggestions?.filter((s: any) => s.status === "completed")
                      .length ? (
                      <p className="py-8 text-center text-muted-foreground">
                        No completed suggestions
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {suggestions
                          .filter((s: any) => s.status === "completed")
                          .map((suggestion: any) => (
                            <Card key={suggestion.id} className="bg-muted/30">
                              <Collapsible>
                                <div className="p-4">
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                      <div className="mb-1 flex items-center gap-2">
                                        <h3 className="font-semibold">
                                          {suggestion.title}
                                        </h3>
                                        <Badge variant="secondary">Completed</Badge>
                                      </div>
                                      <p className="mb-2 text-sm text-muted-foreground">
                                        {suggestion.description}
                                      </p>
                                      {suggestion.admin_notes && (
                                        <div className="mt-2 rounded-md bg-background/50 p-2">
                                          <p className="mb-1 text-xs font-medium text-muted-foreground">
                                            Implementation Notes:
                                          </p>
                                          <p className="text-sm">
                                            {suggestion.admin_notes}
                                          </p>
                                        </div>
                                      )}
                                      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
                                        <span>
                                          From:{" "}
                                          {suggestion.profiles?.display_name ||
                                            suggestion.profiles?.email}
                                        </span>
                                        <span>
                                          Completed:{" "}
                                          {new Date(
                                            suggestion.completed_at,
                                          ).toLocaleDateString()}
                                        </span>
                                      </div>
                                    </div>
                                    <CollapsibleTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="shrink-0 gap-2"
                                      >
                                        <MessageSquare className="h-4 w-4" />
                                        <ChevronDown className="h-4 w-4" />
                                      </Button>
                                    </CollapsibleTrigger>
                                  </div>
                                  <CollapsibleContent className="mt-4 border-t border-border pt-4">
                                    <SuggestionComments
                                      suggestionId={suggestion.id}
                                    />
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
            <Dialog
              open={!!completingSuggestion}
              onOpenChange={(open) => !open && setCompletingSuggestion(null)}
            >
              <DialogContent className={portalClass} style={portalStyle}>
                <DialogHeader>
                  <DialogTitle>Mark Suggestion as Completed</DialogTitle>
                  <DialogDescription>
                    Add notes about what was implemented. The user will be notified
                    automatically.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Suggestion Title</Label>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {completingSuggestion?.title}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="completion-notes">
                      Implementation Notes (optional)
                    </Label>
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
                        status: "completed",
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

          {/* ------------------------------- Requests ----------------------------- */}
          <TabsContent value="requests" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Invite Requests</CardTitle>
                <p className="mt-2 text-sm text-muted-foreground">
                  Review and approve user requests for more invites
                </p>
              </CardHeader>
              <CardContent>
                {!inviteRequests?.length ? (
                  <p className="py-8 text-center text-muted-foreground">
                    No pending requests
                  </p>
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
                                <p className="font-medium">
                                  {request.profiles?.display_name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {request.profiles?.email}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="max-w-xs truncate">
                              {request.message || "—"}
                            </TableCell>
                            <TableCell>
                              {new Date(request.created_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  request.status === "approved"
                                    ? "default"
                                    : request.status === "rejected"
                                      ? "destructive"
                                      : "outline"
                                }
                              >
                                {request.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              {request.status === "pending" && (
                                <div className="flex justify-end gap-2">
                                  <Button
                                    size="sm"
                                    onClick={() =>
                                      resolveRequestMutation.mutate({
                                        requestId: request.id,
                                        status: "approved",
                                        userId: request.user_id,
                                        amount: 5,
                                      })
                                    }
                                    disabled={resolveRequestMutation.isPending}
                                  >
                                    Approve (5)
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      resolveRequestMutation.mutate({
                                        requestId: request.id,
                                        status: "rejected",
                                      })
                                    }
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

          {/* ----------------------------- Invite Codes --------------------------- */}
          <TabsContent value="invites" className="mt-6">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Admin Invite Codes</CardTitle>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Generate exclusive access codes (admin-created codes don't
                    consume user invites)
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap items-end gap-4">
                  <div className="flex-1 space-y-2">
                    <Label>Membership Tier</Label>
                    <Select
                      value={selectedTier}
                      onValueChange={(value: "elite" | "basic") =>
                        setSelectedTier(value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className={portalClass} style={portalStyle}>
                        <SelectItem value="elite">
                          Elite - Unlimited Invites + Affiliate Links
                        </SelectItem>
                        <SelectItem value="basic">
                          Basic - 5 Invites Only
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={() => createInviteCodeMutation.mutate(selectedTier)}
                    disabled={createInviteCodeMutation.isPending}
                    className="gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    Generate Code
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {codesLoading ? (
                  <V2LoadingState />
                ) : !inviteCodes?.length ? (
                  <p className="py-8 text-center text-muted-foreground">
                    No invite codes yet
                  </p>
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
                              <Badge
                                variant={
                                  invite.membership_tier === "elite"
                                    ? "default"
                                    : "outline"
                                }
                              >
                                {invite.membership_tier === "elite"
                                  ? "Pro"
                                  : "Basic"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {invite.use_count >= invite.max_uses ? (
                                <Badge variant="outline">Used</Badge>
                              ) : invite.is_active ? (
                                <Badge variant="default">Active</Badge>
                              ) : (
                                <Badge variant="destructive">Inactive</Badge>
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

          {/* -------------------------------- Users ------------------------------- */}
          <TabsContent value="users" className="mt-6">
            <div className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <Card>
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
                        />
                      </div>
                      <Button
                        onClick={() =>
                          grantInvitesMutation.mutate({
                            userId: grantUserId,
                            amount: parseInt(grantAmount),
                          })
                        }
                        disabled={grantInvitesMutation.isPending || !grantUserId}
                        className="w-full"
                      >
                        Grant Invites
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Gift className="h-5 w-5 text-primary" />
                      Grant Invites to All Users
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="grantAllAmount">
                          Number of Invites per User
                        </Label>
                        <Input
                          id="grantAllAmount"
                          type="number"
                          value={grantAllAmount}
                          onChange={(e) => setGrantAllAmount(e.target.value)}
                          placeholder="5"
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        This will add invites to all non-admin users
                      </p>
                      <Button
                        onClick={() =>
                          grantAllInvitesMutation.mutate(parseInt(grantAllAmount))
                        }
                        disabled={grantAllInvitesMutation.isPending}
                        className="w-full"
                      >
                        Grant to All
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Gift className="h-5 w-5 text-primary" />
                    Adjust User Video Credits
                  </CardTitle>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Credit users back for failed video generations. Use negative
                    numbers to reduce usage (e.g., -1 refunds 1 credit)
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
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="videoCreditAdjustment">
                        Credit Adjustment
                      </Label>
                      <Input
                        id="videoCreditAdjustment"
                        type="number"
                        value={videoCreditAdjustment}
                        onChange={(e) => setVideoCreditAdjustment(e.target.value)}
                        placeholder="-1"
                      />
                      <p className="text-xs text-muted-foreground">
                        Use negative to refund (e.g., -1 gives back 1 credit),
                        positive to charge
                      </p>
                    </div>
                    <Button
                      onClick={() =>
                        adjustVideoCredits.mutate({
                          email: videoCreditEmail,
                          adjustment: parseInt(videoCreditAdjustment),
                        })
                      }
                      disabled={adjustVideoCredits.isPending || !videoCreditEmail}
                      className="w-full"
                    >
                      {adjustVideoCredits.isPending
                        ? "Adjusting..."
                        : "Adjust Video Credits"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <CardTitle>User Database</CardTitle>
                    <Button onClick={exportUsers} className="gap-2">
                      <Download className="h-4 w-4" />
                      Export CSV
                    </Button>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <div className="relative max-w-md flex-1">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Search by email..."
                        value={emailSearch}
                        onChange={(e) => setEmailSearch(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <p className="whitespace-nowrap text-sm text-muted-foreground">
                      Total users: {allUsers?.length || 0}
                    </p>
                  </div>
                </CardHeader>
                <CardContent>
                  {usersLoading ? (
                    <V2LoadingState />
                  ) : !allUsers?.length ? (
                    <p className="py-8 text-center text-muted-foreground">
                      No users yet
                    </p>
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
                            .filter((u: any) =>
                              u.email
                                ?.toLowerCase()
                                .includes(emailSearch.toLowerCase()),
                            )
                            .map((u: any) => (
                              <TableRow key={u.id}>
                                <TableCell className="font-medium">
                                  {u.email}
                                </TableCell>
                                <TableCell>{u.display_name || "—"}</TableCell>
                                <TableCell>
                                  <Badge
                                    variant={
                                      u.is_beast
                                        ? "default"
                                        : u.is_elite
                                          ? "secondary"
                                          : "outline"
                                    }
                                  >
                                    {u.is_beast
                                      ? "Beast 🔥"
                                      : u.is_elite
                                        ? "Elite"
                                        : "Basic"}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  {new Date(u.created_at).toLocaleDateString()}
                                </TableCell>
                                <TableCell>
                                  {u.total_prompts_transformed || 0}
                                </TableCell>
                                <TableCell className="font-semibold text-primary">
                                  {u.is_elite || u.is_beast
                                    ? "Unlimited"
                                    : u.available_invites || 0}
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="flex justify-end gap-2">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        changeTierMutation.mutate({
                                          userId: u.id,
                                          tier: u.is_beast
                                            ? "elite"
                                            : u.is_elite
                                              ? "basic"
                                              : "elite",
                                        })
                                      }
                                      disabled={changeTierMutation.isPending}
                                    >
                                      {u.is_beast
                                        ? "Downgrade to Elite"
                                        : u.is_elite
                                          ? "Downgrade to Basic"
                                          : "Upgrade to Elite"}
                                    </Button>
                                    {!u.is_beast && (
                                      <Button
                                        size="sm"
                                        onClick={() =>
                                          changeTierMutation.mutate({
                                            userId: u.id,
                                            tier: "beast",
                                          })
                                        }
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
                                            setResetPasswordEmail(u.email);
                                            setTemporaryPassword("");
                                            setConfirmTemporaryPassword("");
                                          }}
                                          disabled={
                                            resetUserPasswordMutation.isPending
                                          }
                                        >
                                          <KeyRound className="h-4 w-4" />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent
                                        className={portalClass}
                                        style={portalStyle}
                                      >
                                        Set temporary password
                                      </TooltipContent>
                                    </Tooltip>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button
                                          size="sm"
                                          variant="destructive"
                                          onClick={() => {
                                            setDeleteUserId(u.id);
                                            setDeleteUserEmail(u.email);
                                          }}
                                          disabled={deleteUserMutation.isPending}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent
                                        className={portalClass}
                                        style={portalStyle}
                                      >
                                        Delete user
                                      </TooltipContent>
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
      </main>

      {/* Reset password dialog */}
      <Dialog
        open={!!resetPasswordEmail}
        onOpenChange={(open) => {
          if (!open) {
            setResetPasswordEmail("");
            setTemporaryPassword("");
            setConfirmTemporaryPassword("");
          }
        }}
      >
        <DialogContent
          className={cn(portalClass, "sm:max-w-md")}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>Set temporary password</DialogTitle>
            <DialogDescription>
              This updates the password for <strong>{resetPasswordEmail}</strong>{" "}
              without sending an email. Share it only through a secure private
              channel.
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
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-temporary-password">
                Confirm temporary password
              </Label>
              <Input
                id="confirm-temporary-password"
                type="password"
                value={confirmTemporaryPassword}
                onChange={(e) => setConfirmTemporaryPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Use at least 8 characters. Ask the user to change this after signing
              in.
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
              onClick={() =>
                resetUserPasswordMutation.mutate({
                  email: resetPasswordEmail,
                  password: temporaryPassword,
                })
              }
              disabled={
                resetUserPasswordMutation.isPending ||
                !temporaryPassword ||
                !confirmTemporaryPassword
              }
            >
              {resetUserPasswordMutation.isPending ? "Saving..." : "Set Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete tool / morph style confirmation */}
      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent className={portalClass} style={portalStyle}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete "{pendingDelete?.label}"?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this{" "}
              {pendingDelete?.kind === "tool"
                ? "tool"
                : pendingDelete?.kind === "morphStyle"
                  ? "morph style"
                  : "suggestion"}
              . This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!pendingDelete) return;
                if (pendingDelete.kind === "tool") {
                  deleteToolMutation.mutate(pendingDelete.id);
                } else if (pendingDelete.kind === "morphStyle") {
                  deleteMorphStyleMutation.mutate(pendingDelete.id);
                } else {
                  deleteSuggestionMutation.mutate(pendingDelete.id);
                }
                setPendingDelete(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete user confirmation */}
      <AlertDialog
        open={!!deleteUserId}
        onOpenChange={(open) => {
          if (!open) setDeleteUserId(null);
        }}
      >
        <AlertDialogContent className={portalClass} style={portalStyle}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the user account for{" "}
              <strong>{deleteUserEmail}</strong> and all associated data. This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteUserId && deleteUserMutation.mutate(deleteUserId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}
