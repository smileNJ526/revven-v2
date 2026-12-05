import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, Users, UserPlus, Trash2, Shield, Crown, User as UserIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useUserProfile } from "@/hooks/useUserProfile";
import { toast } from "sonner";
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

export default function Workspaces() {
  const { user } = useAuth();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [selectedWorkspace, setSelectedWorkspace] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{id: string, email: string} | null>(null);

  const { data: profile } = useUserProfile();

  const isBeastOrAdmin = profile?.is_beast || profile?.is_admin || profile?.is_elite;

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
  }, [workspaces]);

  const createWorkspace = async () => {
    if (!newWorkspaceName.trim()) {
      toast.error("Please enter a workspace name");
      return;
    }

    try {
      const { error } = await supabase
        .from("workspaces")
        .insert({
          name: newWorkspaceName.trim(),
          owner_id: user!.id,
        });

      if (error) throw error;

      toast.success("Workspace created successfully!");
      setNewWorkspaceName("");
      setCreateDialogOpen(false);
      refetchWorkspaces();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const inviteMember = async () => {
    if (!inviteEmail.trim() || !selectedWorkspace) {
      toast.error("Please enter an email address");
      return;
    }

    try {
      const { error } = await supabase
        .from("workspace_invites")
        .insert({
          workspace_id: selectedWorkspace,
          email: inviteEmail.trim().toLowerCase(),
          invited_by: user!.id,
        });

      if (error) throw error;

      toast.success(`Invite sent to ${inviteEmail}`);
      setInviteEmail("");
      setInviteDialogOpen(false);
      refetchInvites();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const removeMember = async (memberId: string) => {
    try {
      const { error } = await supabase
        .from("workspace_members")
        .delete()
        .eq("id", memberId);

      if (error) throw error;

      toast.success("Member removed successfully");
      setMemberToRemove(null);
      refetchMembers();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const updateMemberRole = async (memberId: string, newRole: string) => {
    try {
      const { error } = await supabase
        .from("workspace_members")
        .update({ role: newRole })
        .eq("id", memberId);

      if (error) throw error;

      toast.success("Role updated successfully");
      refetchMembers();
    } catch (error: any) {
      toast.error(error.message);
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

      toast.success("Workspace deleted successfully");
      setSelectedWorkspace(null);
      setDeleteConfirmOpen(false);
      refetchWorkspaces();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const getRoleIcon = (role: string) => {
    if (role === "owner") return <Crown className="h-4 w-4" />;
    if (role === "admin") return <Shield className="h-4 w-4" />;
    return <UserIcon className="h-4 w-4" />;
  };

  if (!isBeastOrAdmin) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8">
          <Card className="glass-card border-primary/30">
            <CardContent className="pt-6 text-center">
              <Crown className="h-16 w-16 text-primary mx-auto mb-4" />
              <h2 className="text-2xl font-bold mb-2">BEAST Members Only</h2>
              <p className="text-muted-foreground">
                Workspaces and team collaboration features are exclusively for BEAST tier members.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const currentWorkspace = workspaces?.find(w => w.id === selectedWorkspace);
  const isOwner = currentWorkspace?.owner_id === user?.id;

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Workspaces & Teams
            </h1>
            <p className="text-muted-foreground">
              Collaborate with your team on AI projects
            </p>
          </div>
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Create Workspace
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Workspace</DialogTitle>
                <DialogDescription>
                  Create a workspace to collaborate with your team
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="workspace-name">Workspace Name</Label>
                  <Input
                    id="workspace-name"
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
          <Card className="glass-card">
            <CardContent className="pt-6 text-center">
              <Users className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No workspaces yet</h3>
              <p className="text-muted-foreground mb-4">
                Create your first workspace to start collaborating
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Workspace Selector */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle>Select Workspace</CardTitle>
              </CardHeader>
              <CardContent>
                <Select value={selectedWorkspace || ""} onValueChange={setSelectedWorkspace}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a workspace" />
                  </SelectTrigger>
                  <SelectContent>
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
                <Card className="glass-card">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Team Members</CardTitle>
                      <CardDescription>
                        Manage members in {currentWorkspace?.name}
                      </CardDescription>
                    </div>
                    {isOwner && (
                      <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline" className="gap-2">
                            <UserPlus className="h-4 w-4" />
                            Invite Member
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Invite Team Member</DialogTitle>
                            <DialogDescription>
                              Send an invite to join this workspace
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label htmlFor="invite-email">Email Address</Label>
                              <Input
                                id="invite-email"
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
                          className="flex items-center justify-between p-3 rounded-sm border"
                        >
                          <div className="flex items-center gap-3">
                            {getRoleIcon(member.role)}
                            <div>
                              <p className="font-medium">
                                {member.profiles?.display_name || member.profiles?.email}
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
                                  onValueChange={(value) => updateMemberRole(member.id, value)}
                                >
                                  <SelectTrigger className="w-[120px]">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="admin">Admin</SelectItem>
                                    <SelectItem value="member">Member</SelectItem>
                                  </SelectContent>
                                </Select>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setMemberToRemove({
                                    id: member.id,
                                    email: member.profiles?.email
                                  })}
                                >
                                  <Trash2 className="h-4 w-4" />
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
                        <h4 className="text-sm font-medium mb-3">Pending Invites</h4>
                        <div className="space-y-2">
                          {invites.map((invite: any) => (
                            <div
                              key={invite.id}
                              className="flex items-center justify-between p-2 rounded bg-muted/50"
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
                  <Card className="glass-card border-destructive/50">
                    <CardHeader>
                      <CardTitle className="text-destructive">Danger Zone</CardTitle>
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
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Workspace?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete "{currentWorkspace?.name}" and remove all associated data. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={deleteWorkspace} className="bg-destructive">
                Delete Workspace
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Remove Member Confirmation Dialog */}
        <AlertDialog open={!!memberToRemove} onOpenChange={() => setMemberToRemove(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove Team Member?</AlertDialogTitle>
              <AlertDialogDescription>
                This will remove {memberToRemove?.email} from the workspace. They will lose access to all workspace resources.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => memberToRemove && removeMember(memberToRemove.id)}
                className="bg-destructive"
              >
                Remove Member
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}