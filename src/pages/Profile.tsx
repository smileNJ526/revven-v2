import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { toast } from "sonner";
import { Sparkles, Heart, Edit, X, Upload, Lock } from "lucide-react";


export default function Profile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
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
      toast.success("Profile updated!");
    },
    onError: () => {
      toast.error("Failed to update profile");
    },
  });

  const updateEmailMutation = useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await supabase.functions.invoke("update-user-email", {
        body: { email },
      });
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
      toast.success("Email updated successfully!");
      setIsEditingEmail(false);
      setNewEmail("");
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (error: any) => {
      toast.error(error?.message || "Failed to update email. Please try again.");
    },
  });

  const handleUpdateProfile = () => {
    if (!displayName.trim()) {
      toast.error("Display name cannot be empty");
      return;
    }
    updateProfileMutation.mutate(displayName);
  };

  const handleUpdateEmail = () => {
    if (!newEmail.trim()) {
      toast.error("Email cannot be empty");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      toast.error("Please enter a valid email address");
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
      toast.error("New password cannot be empty");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setIsChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      toast.success("Password updated successfully!");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      toast.error(error.message || "Failed to update password");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file');
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be less than 2MB');
      return;
    }

    setIsUploadingAvatar(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user!.id}/${Date.now()}.${fileExt}`;

      // Delete old avatar if exists
      if (profile?.avatar_url) {
        const oldPath = profile.avatar_url.split('/').slice(-2).join('/');
        await supabase.storage.from('avatars').remove([oldPath]);
      }

      // Upload new avatar
      const { error: uploadError, data } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      // Update profile with new avatar URL
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user!.id);

      if (updateError) throw updateError;

      queryClient.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Profile picture updated!');
    } catch (error: any) {
      console.error('Error uploading avatar:', error);
      toast.error(error.message || 'Failed to upload profile picture');
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <h1 className="text-4xl font-bold mb-8 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Profile</h1>

        {/* Profile Section */}
        <Card className="glass-card mb-8 border-white/20">
          <CardHeader>
            <CardTitle>Account Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="h-20 w-20 border-4 border-primary/50">
                  {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="Profile" />}
                  <AvatarFallback className="bg-primary/20 text-primary text-2xl font-bold">
                    {profile?.display_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <Button
                  size="icon"
                  variant="secondary"
                  className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                >
                  <Upload className="h-4 w-4" />
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Member since</p>
                <p className="font-semibold">
                  {profile?.created_at && new Date(profile.created_at).toLocaleDateString()}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Click the upload icon to change picture
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="display-name">Display Name</Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="input-glow"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Email</Label>
                {!isEditingEmail && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsEditingEmail(true);
                      setNewEmail(user?.email || "");
                    }}
                    className="h-8"
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Change Email
                  </Button>
                )}
              </div>
              {isEditingEmail ? (
                <div className="space-y-2">
                  <Input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="input-glow"
                    placeholder="Enter new email"
                  />
                  <div className="flex gap-2">
                    <Button
                      onClick={handleUpdateEmail}
                      disabled={updateEmailMutation.isPending}
                      className="btn-glow flex-1"
                      size="sm"
                    >
                      {updateEmailMutation.isPending ? "Saving..." : "Save Email"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCancelEmailEdit}
                      disabled={updateEmailMutation.isPending}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Your email will be updated immediately.
                  </p>
                </div>
              ) : (
                <Input
                  value={user?.email || ""}
                  disabled
                  className="input-glow opacity-50 cursor-not-allowed"
                />
              )}
            </div>

            <Button
              onClick={handleUpdateProfile}
              disabled={updateProfileMutation.isPending}
              className="btn-glow w-full"
            >
              {updateProfileMutation.isPending ? "Updating..." : "Update Profile"}
            </Button>
          </CardContent>
        </Card>

        {/* Change Password Section */}
        <Card className="glass-card mb-8 border-white/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Change Password
            </CardTitle>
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
                className="input-glow"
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
                className="input-glow"
              />
            </div>
            <Button
              onClick={handleChangePassword}
              disabled={isChangingPassword || !newPassword || !confirmPassword}
              className="btn-glow w-full"
            >
              {isChangingPassword ? "Updating..." : "Update Password"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Password must be at least 6 characters long.
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card border-white/20 mb-8">
          <CardHeader>
            <CardTitle>Your Stats</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="glass-card p-6 text-center">
                <Sparkles className="h-8 w-8 text-primary mx-auto mb-2" />
                <p className="text-3xl font-bold">{profile?.total_prompts_transformed || 0}</p>
                <p className="text-sm text-muted-foreground">Prompts Transformed</p>
              </div>
              <div className="glass-card p-6 text-center">
                <Heart className="h-8 w-8 text-accent mx-auto mb-2" />
                <p className="text-3xl font-bold">{promptsCount}</p>
                <p className="text-sm text-muted-foreground">Saved Prompts</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Integrations Section */}
        
      </div>
    </div>
  );
}
