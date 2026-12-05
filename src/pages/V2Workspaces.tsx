import { useState, useEffect } from "react";
import {
  Plus,
  Users,
  UserPlus,
  Trash2,
  Shield,
  Crown,
  User as UserIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useUserProfile } from "@/hooks/useUserProfile";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/pages/Workspaces.tsx (v1 route "/workspaces").
 *
 * Behavior parity (backend OUT OF SCOPE — calls reused verbatim):
 *  - Guard: BEAST/admin/elite only (is_beast || is_admin || is_elite) via
 *    useUserProfile; identical access-denied card otherwise.
 *  - Workspaces list: workspaces select("*") order created_at desc, enabled on
 *    user && isBeastOrAdmin. Auto-selects first workspace when none selected.
 *  - Members: workspace_members select with joined profiles(email, display_name)
 *    filtered by workspace_id, enabled on selectedWorkspace.
 *  - Invites: workspace_invites select("*") where workspace_id & status=pending.
 *  - Create workspace: insert { name (trimmed), owner_id: user.id }, reset +
 *    refetchWorkspaces.
 *  - Invite member: workspace_invites insert { workspace_id, email (trim/lower),
 *    invited_by: user.id }, reset + refetchInvites.
 *  - Remove member: workspace_members delete().eq("id", memberId) + refetch.
 *  - Update role: workspace_members update({ role }).eq("id", memberId) + refetch.
 *  - Delete workspace: workspaces delete().eq("id", selectedWorkspace) + refetch.
 *  - Workspace switching here is the local `selectedWorkspace` selector (which
 *    workspace's members/invites/danger-zone to manage). The global
 *    WorkspaceContext currentWorkspace setter/persistence is NOT touched on this
 *    page in v1 (it lives in the per-tool selector, which is out of scope), so
 *    parity is preserved by keeping local selection only.
 *
 * Restyled with shadcn primitives + v2 semantic tokens only (v1 glass-card and
 * from-primary/to-accent gradient dropped for solid token surfaces/text).
 * sonner toasts -> v2Toast. v1 destructive AlertDialogs preserved. v1 files
 * left untouched.
 */

export default function V2Workspaces() {
  return (
    <V2Layout>
      <V2WorkspacesContent />
    </V2Layout>
  );
}

function V2WorkspacesContent() {
  const { user } = useAuth();
  const { isDark, scale } = useV2Shell();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [selectedWorkspace, setSelectedWorkspace] = useState<string | null>(
    null,
  );
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{
    id: string;
    email: string;
  } | null>(null);

  const { data: profile } = useUserProfile();

  const isBeastOrAdmin =
    profile?.is_beast || profile?.is_admin || profile?.is_elite;

  const portalClass = cn("v2-theme", isDark && "dark");

  // Fetch workspaces
  const { data: workspaces, refetch: refetchWorkspaces } = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workspaces")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user && !!isBeastOrAdmin,
  });

  // Fetch members for selected workspace
  const { data: members, refetch: refetchMembers } = useQuery({
    queryKey: ["workspace-members", selectedWorkspace],
    queryFn: async () => {
      if (!selectedWorkspace) return [];
      const { data, error } = await supabase
        .from("workspace_members")
        .select(`
          *,
          profiles:user_id (
            email,
            display_name
          )
        `)
        .eq("workspace_id", selectedWorkspace);
      if (error) throw error;
      return data;
    },
    enabled: !!selectedWorkspace,
  });

  // Fetch invites for selected workspace
  const { data: invites, refetch: refetchInvites } = useQuery({
    queryKey: ["workspace-invites", selectedWorkspace],
    queryFn: async () => {
      if (!selectedWorkspace) return [];
      const { data, error } = await supabase
        .from("workspace_invites")
        .select("*")
        .eq("workspace_id", selectedWorkspace)
        .eq("status", "pending");
      if (error) throw error;
      return data;
    },
    enabled: !!selectedWorkspace,
  });

  useEffect(() => {
    if (workspaces && workspaces.length > 0 && !selectedWorkspace) {
      setSelectedWorkspace(workspaces[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaces]);

  const createWorkspace = async () => {
    if (!newWorkspaceName.trim()) {
      v2Toast.error({ title: "Please enter a workspace name" });
      return;
    }

    try {
      const { error } = await supabase.from("workspaces").insert({
        name: newWorkspaceName.trim(),
        owner_id: user!.id,
      });

      if (error) throw error;

      v2Toast.success({ title: "Workspace created successfully!" });
      setNewWorkspaceName("");
      setCreateDialogOpen(false);
      refetchWorkspaces();
    } catch (error: any) {
      v2Toast.error({ title: error.message });
    }
  };

  const inviteMember = async () => {
    if (!inviteEmail.trim() || !selectedWorkspace) {
      v2Toast.error({ title: "Please enter an email address" });
      return;
    }

    try {
      const { error } = await supabase.from("workspace_invites").insert({
        workspace_id: selectedWorkspace,
        email: inviteEmail.trim().toLowerCase(),
        invited_by: user!.id,
      });

      if (error) throw error;

      v2Toast.success({ title: `Invite sent to ${inviteEmail}` });
      setInviteEmail("");
      setInviteDialogOpen(false);
      refetchInvites();
    } catch (error: any) {
      v2Toast.error({ title: error.message });
    }
  };

  const removeMember = async (memberId: string) => {
    try {
      const { error } = await supabase
        .from("workspace_members")
        .delete()
        .eq("id", memberId);

      if (error) throw error;

      v2Toast.success({ title: "Member removed successfully" });
      setMemberToRemove(null);
      refetchMembers();
    } catch (error: any) {
      v2Toast.error({ title: error.message });
    }
  };

  const updateMemberRole = async (memberId: string, newRole: string) => {
    try {
      const { error } = await supabase
        .from("workspace_members")
        .update({ role: newRole })
        .eq("id", memberId);

      if (error) throw error;

      v2Toast.success({ title: "Role updated successfully" });
      refetchMembers();
    } catch (error: any) {
      v2Toast.error({ title: error.message });
    }
  };

  const deleteWorkspace = async () => {
    if (!selectedWorkspace) return;

    try {
      const { error } = await supabase
        .from("workspaces")
        .delete()
        .eq("id", selectedWorkspace);

      if (error) throw error;

      v2Toast.success({ title: "Workspace deleted successfully" });
      setSelectedWorkspace(null);
      setDeleteConfirmOpen(false);
      refetchWorkspaces();
    } catch (error: any) {
      v2Toast.error({ title: error.message });
    }
  };

  const getRoleIcon = (role: string) => {
    if (role === "owner") return <Crown className="h-4 w-4" aria-hidden />;
    if (role === "admin") return <Shield className="h-4 w-4" aria-hidden />;
    return <UserIcon className="h-4 w-4" aria-hidden />;
  };

  if (!isBeastOrAdmin) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Card className="border-primary/30">
          <CardContent className="pt-6 text-center">
            <Crown
              className="mx-auto mb-4 h-16 w-16 text-primary"
              aria-hidden
            />
            <h2 className="mb-2 text-2xl font-bold">BEAST Members Only</h2>
            <p className="text-muted-foreground">
              Workspaces and team collaboration features are exclusively for
              BEAST tier members.
            </p>
          </CardContent>
        </Card>
      </main>
    );
  }

  const currentWorkspace = workspaces?.find((w) => w.id === selectedWorkspace);
  const isOwner = currentWorkspace?.owner_id === user?.id;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="mb-2 text-2xl font-bold tracking-tight text-primary sm:text-3xl lg:text-4xl">
            Workspaces &amp; Teams
          </h1>
          <p className="text-muted-foreground">
            Collaborate with your team on AI projects
          </p>
        </div>
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" aria-hidden />
              Create Workspace
            </Button>
          </DialogTrigger>
          <DialogContent className={portalClass} style={{ zoom: scale }}>
            <DialogHeader>
              <DialogTitle>Create New Workspace</DialogTitle>
              <DialogDescription>
                Create a workspace to collaborate with your team
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="v2-workspace-name">Workspace Name</Label>
                <Input
                  id="v2-workspace-name"
                  placeholder="e.g., Marketing Team"
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                />
              </div>
              <Button onClick={createWorkspace} className="w-full">
                Create Workspace
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {workspaces && workspaces.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center">
            <Users
              className="mx-auto mb-4 h-16 w-16 text-muted-foreground"
              aria-hidden
            />
            <h3 className="mb-2 text-xl font-semibold">No workspaces yet</h3>
            <p className="mb-4 text-muted-foreground">
              Create your first workspace to start collaborating
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Workspace Selector */}
          <Card>
            <CardHeader>
              <CardTitle>Select Workspace</CardTitle>
            </CardHeader>
            <CardContent>
              <Select
                value={selectedWorkspace || ""}
                onValueChange={setSelectedWorkspace}
              >
                <SelectTrigger aria-label="Select workspace">
                  <SelectValue placeholder="Select a workspace" />
                </SelectTrigger>
                <SelectContent className={portalClass}>
                  {workspaces?.map((workspace) => (
                    <SelectItem key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {selectedWorkspace && (
            <>
              {/* Team Members */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Team Members</CardTitle>
                    <CardDescription>
                      Manage members in {currentWorkspace?.name}
                    </CardDescription>
                  </div>
                  {isOwner && (
                    <Dialog
                      open={inviteDialogOpen}
                      onOpenChange={setInviteDialogOpen}
                    >
                      <DialogTrigger asChild>
                        <Button variant="outline" className="gap-2">
                          <UserPlus className="h-4 w-4" aria-hidden />
                          Invite Member
                        </Button>
                      </DialogTrigger>
                      <DialogContent
                        className={portalClass}
                        style={{ zoom: scale }}
                      >
                        <DialogHeader>
                          <DialogTitle>Invite Team Member</DialogTitle>
                          <DialogDescription>
                            Send an invite to join this workspace
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="v2-invite-email">
                              Email Address
                            </Label>
                            <Input
                              id="v2-invite-email"
                              type="email"
                              placeholder="teammate@example.com"
                              value={inviteEmail}
                              onChange={(e) => setInviteEmail(e.target.value)}
                            />
                          </div>
                          <Button onClick={inviteMember} className="w-full">
                            Send Invite
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {members?.map((member: any) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between rounded-sm border border-border p-3"
                      >
                        <div className="flex items-center gap-3">
                          {getRoleIcon(member.role)}
                          <div>
                            <p className="font-medium">
                              {member.profiles?.display_name ||
                                member.profiles?.email}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {member.profiles?.email}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{member.role}</Badge>
                          {isOwner && member.role !== "owner" && (
                            <>
                              <Select
                                value={member.role}
                                onValueChange={(value) =>
                                  updateMemberRole(member.id, value)
                                }
                              >
                                <SelectTrigger
                                  className="w-[120px]"
                                  aria-label={`Change role for ${member.profiles?.email}`}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className={portalClass}>
                                  <SelectItem value="admin">Admin</SelectItem>
                                  <SelectItem value="member">Member</SelectItem>
                                </SelectContent>
                              </Select>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setMemberToRemove({
                                    id: member.id,
                                    email: member.profiles?.email,
                                  })
                                }
                                aria-label={`Remove ${member.profiles?.email}`}
                              >
                                <Trash2 className="h-4 w-4" aria-hidden />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Pending Invites */}
                  {invites && invites.length > 0 && (
                    <div className="mt-6">
                      <h4 className="mb-3 text-sm font-medium">
                        Pending Invites
                      </h4>
                      <div className="space-y-2">
                        {invites.map((invite: any) => (
                          <div
                            key={invite.id}
                            className="flex items-center justify-between rounded bg-muted/50 p-2"
                          >
                            <span className="text-sm">{invite.email}</span>
                            <Badge variant="secondary">Pending</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Danger Zone */}
              {isOwner && (
                <Card className="border-destructive/50">
                  <CardHeader>
                    <CardTitle className="text-destructive">
                      Danger Zone
                    </CardTitle>
                    <CardDescription>
                      Irreversible actions for this workspace
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="destructive"
                      onClick={() => setDeleteConfirmOpen(true)}
                    >
                      Delete Workspace
                    </Button>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete workspace?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{currentWorkspace?.name}" and remove
              all associated data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={deleteWorkspace}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove Member Confirmation Dialog */}
      <AlertDialog
        open={!!memberToRemove}
        onOpenChange={() => setMemberToRemove(null)}
      >
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove team member?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {memberToRemove?.email} from the workspace. They
              will lose access to all workspace resources.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => memberToRemove && removeMember(memberToRemove.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
