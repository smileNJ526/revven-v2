import { useState, useRef, useEffect } from "react";
import {
  User,
  Lock,
  Upload,
  Edit,
  X,
  Sparkles,
  Heart,
  Zap,
  Loader2,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import V2Layout from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/pages/Profile.tsx (Profile / Settings).
 * Strict behavior parity with v1:
 *  - Display name update → `profiles.display_name` update, ["profile"] invalidation.
 *  - Avatar upload → `avatars` storage bucket, same `${user.id}/${Date.now()}.${ext}`
 *    path, same old-avatar removal, 2MB + image/* validation, `profiles.avatar_url` update.
 *  - Email change → `update-user-email` edge function with identical error parsing.
 *  - Password change → `supabase.auth.updateUser({ password })`, min 6 chars, match check.
 *  - Stats → `profiles.total_prompts_transformed` + `prompts` count query.
 * Same validation messages/limits, same invalidations. Restyled with shadcn
 * primitives + v2 semantic tokens only. v1 file left untouched.
 */

export default function V2Profile() {
  return (
    <V2Layout>
      <V2ProfileContent />
    </V2Layout>
  );
}

function V2ProfileContent() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: profile } = useUserProfile();

  useEffect(() => {
    if (profile) setDisplayName(profile.display_name || "");
  }, [profile]);

  const { data: promptsCount } = useQuery({
    queryKey: ["prompts-count", user?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from("prompts")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user!.id);
      return count || 0;
    },
    enabled: !!user,
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (newDisplayName: string) => {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: newDisplayName })
        .eq("id", user!.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      v2Toast.success({ title: "Profile updated!" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to update profile" });
    },
  });

  const updateEmailMutation = useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await supabase.functions.invoke(
        "update-user-email",
        {
          body: { email },
        },
      );
      if (error) {
        // Parse the actual error message from the response body
        let errorMsg = "Failed to update email. Please try again.";
        try {
          if (typeof error.context?.body === "string") {
            const parsed = JSON.parse(error.context.body);
            if (parsed?.error) errorMsg = parsed.error;
          } else if (error.context?.json) {
            const json = await error.context.json();
            if (json?.error) errorMsg = json.error;
          }
        } catch {
          // fallback
        }
        throw new Error(errorMsg);
      }
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      v2Toast.success({ title: "Email updated successfully!" });
      setIsEditingEmail(false);
      setNewEmail("");
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (error: any) => {
      v2Toast.error({
        title: error?.message || "Failed to update email. Please try again.",
      });
    },
  });

  const handleUpdateProfile = () => {
    if (!displayName.trim()) {
      v2Toast.error({ title: "Display name cannot be empty" });
      return;
    }
    updateProfileMutation.mutate(displayName);
  };

  const handleUpdateEmail = () => {
    if (!newEmail.trim()) {
      v2Toast.error({ title: "Email cannot be empty" });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      v2Toast.error({ title: "Please enter a valid email address" });
      return;
    }
    updateEmailMutation.mutate(newEmail);
  };

  const handleCancelEmailEdit = () => {
    setIsEditingEmail(false);
    setNewEmail("");
  };

  const handleChangePassword = async () => {
    if (!newPassword.trim()) {
      v2Toast.error({ title: "New password cannot be empty" });
      return;
    }
    if (newPassword.length < 6) {
      v2Toast.error({ title: "Password must be at least 6 characters" });
      return;
    }
    if (newPassword !== confirmPassword) {
      v2Toast.error({ title: "Passwords do not match" });
      return;
    }

    setIsChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      v2Toast.success({ title: "Password updated successfully!" });
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      v2Toast.error({ title: error.message || "Failed to update password" });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleAvatarUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      v2Toast.error({ title: "Please upload an image file" });
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      v2Toast.error({ title: "Image must be less than 2MB" });
      return;
    }

    setIsUploadingAvatar(true);

    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${user!.id}/${Date.now()}.${fileExt}`;

      // Delete old avatar if exists
      if (profile?.avatar_url) {
        const oldPath = profile.avatar_url.split("/").slice(-2).join("/");
        await supabase.storage.from("avatars").remove([oldPath]);
      }

      // Upload new avatar
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Get public URL
      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(fileName);

      // Update profile with new avatar URL
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user!.id);

      if (updateError) throw updateError;

      queryClient.invalidateQueries({ queryKey: ["profile"] });
      v2Toast.success({ title: "Profile picture updated!" });
    } catch (error: any) {
      console.error("Error uploading avatar:", error);
      v2Toast.error({
        title: error.message || "Failed to upload profile picture",
      });
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const initial =
    profile?.display_name?.[0]?.toUpperCase() ||
    user?.email?.[0]?.toUpperCase() ||
    "U";

  const tierLabel = profile?.is_beast
    ? "Beast"
    : profile?.is_elite
      ? "Elite"
      : "Basic";

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your account information and settings
        </p>
      </div>

      {/* Account Information */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" aria-hidden />
            Account Information
          </CardTitle>
          <CardDescription>
            Update your display name, profile picture, and email address
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar className="h-20 w-20 border-2 border-primary/40">
                {profile?.avatar_url && (
                  <AvatarImage src={profile.avatar_url} alt="Profile" />
                )}
                <AvatarFallback className="bg-primary/15 text-2xl font-bold text-primary">
                  {initial}
                </AvatarFallback>
              </Avatar>
              <Button
                size="icon"
                variant="secondary"
                className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingAvatar}
                aria-label="Upload profile picture"
              >
                {isUploadingAvatar ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Upload className="h-4 w-4" aria-hidden />
                )}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
                aria-label="Profile picture file"
              />
            </div>
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2">
                <Badge variant="secondary" className="gap-1 text-[10px]">
                  <Zap className="h-3 w-3" aria-hidden /> {tierLabel}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">Member since</p>
              <p className="font-semibold">
                {profile?.created_at &&
                  new Date(profile.created_at).toLocaleDateString()}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Click the upload icon to change picture
              </p>
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label htmlFor="display-name">Display Name</Label>
            <Input
              id="display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="email-display">Email</Label>
              {!isEditingEmail && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsEditingEmail(true);
                    setNewEmail(user?.email || "");
                  }}
                  className="h-8 gap-2"
                >
                  <Edit className="h-4 w-4" aria-hidden />
                  Change Email
                </Button>
              )}
            </div>
            {isEditingEmail ? (
              <div className="space-y-2">
                <Input
                  id="email-new"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Enter new email"
                  aria-label="New email address"
                />
                <div className="flex gap-2">
                  <Button
                    onClick={handleUpdateEmail}
                    disabled={updateEmailMutation.isPending}
                    className="flex-1"
                    size="sm"
                  >
                    {updateEmailMutation.isPending ? "Saving..." : "Save Email"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCancelEmailEdit}
                    disabled={updateEmailMutation.isPending}
                    aria-label="Cancel email edit"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Your email will be updated immediately.
                </p>
              </div>
            ) : (
              <Input
                id="email-display"
                value={user?.email || ""}
                disabled
                className="cursor-not-allowed opacity-60"
              />
            )}
          </div>

          <Button
            onClick={handleUpdateProfile}
            disabled={updateProfileMutation.isPending}
            className="w-full"
          >
            {updateProfileMutation.isPending
              ? "Updating..."
              : "Update Profile"}
          </Button>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" aria-hidden />
            Change Password
          </CardTitle>
          <CardDescription>
            Update the password used to sign in to your account
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-password">New Password</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm New Password</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
            />
          </div>
          <Button
            onClick={handleChangePassword}
            disabled={isChangingPassword || !newPassword || !confirmPassword}
            className="w-full"
          >
            {isChangingPassword ? "Updating..." : "Update Password"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Password must be at least 6 characters long.
          </p>
        </CardContent>
      </Card>

      {/* Your Stats */}
      <Card>
        <CardHeader>
          <CardTitle>Your Stats</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-border bg-muted/30 p-6 text-center">
              <Sparkles
                className="mx-auto mb-2 h-8 w-8 text-primary"
                aria-hidden
              />
              <p className="text-3xl font-bold">
                {profile?.total_prompts_transformed || 0}
              </p>
              <p className="text-sm text-muted-foreground">
                Prompts Transformed
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-6 text-center">
              <Heart
                className="mx-auto mb-2 h-8 w-8 text-accent-foreground"
                aria-hidden
              />
              <p className="text-3xl font-bold">{promptsCount}</p>
              <p className="text-sm text-muted-foreground">Saved Prompts</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
