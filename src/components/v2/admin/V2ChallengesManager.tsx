import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Pencil, Trash2, Trophy, Calendar, Target, Bot } from "lucide-react";
import { format, isPast, isFuture, isWithinInterval, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { seedRevsChallenges } from "@/lib/revsChallenges";
import {
  V2ErrorState,
  V2EmptyState,
  V2SkeletonList,
} from "@/components/v2/states/V2States";

interface Challenge {
  id: string;
  title: string;
  description: string;
  challenge_type: string;
  target_type: string;
  target_value: number;
  xp_reward: number;
  badge_id: string | null;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  created_at: string;
}

interface BadgeOption {
  id: string;
  name: string;
  icon: string;
}

export function V2ChallengesManager() {
  const queryClient = useQueryClient();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [challengeType, setChallengeType] = useState("weekly");
  const [targetType, setTargetType] = useState("generations");
  const [targetValue, setTargetValue] = useState("5");
  const [xpReward, setXpReward] = useState("100");
  const [badgeId, setBadgeId] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [editingChallenge, setEditingChallenge] = useState<Challenge | null>(null);

  // Dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Challenge | null>(null);

  // Filter state
  const [isSeedingRevs, setIsSeedingRevs] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Fetch challenges
  const {
    data: challenges,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["admin-challenges"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("challenges")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Challenge[];
    },
  });

  // Fetch badges for dropdown
  const { data: badges } = useQuery({
    queryKey: ["badges-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("badges")
        .select("id, name, icon")
        .order("name", { ascending: true });
      if (error) throw error;
      return data as BadgeOption[];
    },
  });

  // Create/Update mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!title.trim() || !description.trim() || !startsAt || !endsAt) {
        throw new Error("Title, description, and dates are required");
      }

      const challengeData = {
        title: title.trim(),
        description: description.trim(),
        challenge_type: challengeType,
        target_type: targetType,
        target_value: parseInt(targetValue),
        xp_reward: parseInt(xpReward),
        badge_id: badgeId || null,
        starts_at: new Date(startsAt).toISOString(),
        ends_at: new Date(endsAt).toISOString(),
        is_active: isActive,
      };

      if (editingChallenge) {
        const { error } = await supabase
          .from("challenges")
          .update(challengeData)
          .eq("id", editingChallenge.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("challenges").insert(challengeData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-challenges"] });
      v2Toast.success({
        title: editingChallenge ? "Challenge updated!" : "Challenge created!",
      });
      resetForm();
      setFormOpen(false);
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      v2Toast.error({
        title: "Failed to save challenge",
        description: getFriendlyErrorMessage(error.message, "Challenge save"),
      });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("challenges").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-challenges"] });
      v2Toast.success({ title: "Challenge deleted" });
      setDeleteTarget(null);
    },
    onError: () => {
      v2Toast.error({ title: "Failed to delete challenge" });
    },
  });

  // Toggle active mutation
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("challenges")
        .update({ is_active: !is_active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-challenges"] });
      v2Toast.success({ title: "Challenge status updated" });
    },
    onError: () => {
      v2Toast.error({ title: "Failed to update challenge" });
    },
  });

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setChallengeType("weekly");
    setTargetType("generations");
    setTargetValue("5");
    setXpReward("100");
    setBadgeId(null);
    setStartsAt("");
    setEndsAt("");
    setIsActive(true);
    setEditingChallenge(null);
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const handleEdit = (challenge: Challenge) => {
    setEditingChallenge(challenge);
    setTitle(challenge.title);
    setDescription(challenge.description);
    setChallengeType(challenge.challenge_type);
    setTargetType(challenge.target_type);
    setTargetValue(challenge.target_value.toString());
    setXpReward(challenge.xp_reward.toString());
    setBadgeId(challenge.badge_id);
    setStartsAt(challenge.starts_at.slice(0, 16));
    setEndsAt(challenge.ends_at.slice(0, 16));
    setIsActive(challenge.is_active);
    setFormOpen(true);
  };

  const getChallengeStatus = (challenge: Challenge) => {
    const now = new Date();
    const start = parseISO(challenge.starts_at);
    const end = parseISO(challenge.ends_at);

    if (!challenge.is_active) {
      return { label: "Inactive", variant: "secondary" as const };
    }
    if (isPast(end)) {
      return { label: "Expired", variant: "destructive" as const };
    }
    if (isFuture(start)) {
      return { label: "Upcoming", variant: "outline" as const };
    }
    if (isWithinInterval(now, { start, end })) {
      return { label: "Active", variant: "default" as const };
    }
    return { label: "Unknown", variant: "secondary" as const };
  };

  const filteredChallenges = challenges?.filter((c) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "active") return c.is_active;
    if (statusFilter === "inactive") return !c.is_active;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Challenges List */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-primary" />
              Challenges
            </CardTitle>
            <div className="flex items-center gap-2">
              <Select
                value={statusFilter}
                onValueChange={(v: any) => setStatusFilter(v)}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={portalClass} style={{ zoom: scale }}>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="active">Active Only</SelectItem>
                  <SelectItem value="inactive">Inactive Only</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                className="gap-2"
                disabled={isSeedingRevs}
                onClick={async () => {
                  setIsSeedingRevs(true);
                  try {
                    await seedRevsChallenges();
                    queryClient.invalidateQueries({ queryKey: ["admin-challenges"] });
                    v2Toast.success({
                      title: "Revven Agent challenges published",
                      description: "Intro challenges for the Revven Agent are now live for 90 days.",
                    });
                  } catch {
                    v2Toast.error({ title: "Failed to publish Revven Agent challenges" });
                  } finally {
                    setIsSeedingRevs(false);
                  }
                }}
              >
                <Bot className="h-4 w-4" />
                Publish Revven Agent Challenges
              </Button>
              <Button onClick={openCreate} className="gap-2">
                <Plus className="h-4 w-4" />
                New Challenge
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <V2SkeletonList rows={4} />
          ) : isError ? (
            <V2ErrorState
              title="Failed to load challenges"
              onRetry={() => refetch()}
            />
          ) : filteredChallenges?.length === 0 ? (
            <V2EmptyState
              icon={Trophy}
              title="No challenges found"
              description="Create a new challenge to get started."
              action={
                <Button onClick={openCreate} className="gap-2">
                  <Plus className="h-4 w-4" />
                  New Challenge
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredChallenges?.map((challenge) => {
                const status = getChallengeStatus(challenge);
                return (
                  <div
                    key={challenge.id}
                    className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-muted/30 p-4 md:flex-row md:items-center"
                  >
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-semibold text-foreground">
                          {challenge.title}
                        </h4>
                        <Badge variant={status.variant}>{status.label}</Badge>
                        <Badge variant="outline">{challenge.challenge_type}</Badge>
                      </div>
                      <p className="line-clamp-1 text-sm text-muted-foreground">
                        {challenge.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Target className="h-3 w-3" />
                          {challenge.target_value} {challenge.target_type}
                        </span>
                        <span className="flex items-center gap-1">
                          <Trophy className="h-3 w-3 text-primary" />
                          {challenge.xp_reward} XP
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(parseISO(challenge.starts_at), "MMM d")} -{" "}
                          {format(parseISO(challenge.ends_at), "MMM d, yyyy")}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={challenge.is_active}
                        onCheckedChange={() =>
                          toggleActiveMutation.mutate({
                            id: challenge.id,
                            is_active: challenge.is_active,
                          })
                        }
                        disabled={toggleActiveMutation.isPending}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEdit(challenge)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setDeleteTarget(challenge)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent
          className={cn(
            portalClass,
            "max-h-[90vh] overflow-y-auto sm:max-w-2xl",
          )}
          style={{ zoom: scale }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-primary" />
              {editingChallenge ? "Edit Challenge" : "Create New Challenge"}
            </DialogTitle>
            <DialogDescription>
              Configure the challenge details, targets, and rewards.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="challenge-title">Title *</Label>
                <Input
                  id="challenge-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Weekly Generation Sprint"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="challenge-type">Challenge Type</Label>
                <Select value={challengeType} onValueChange={setChallengeType}>
                  <SelectTrigger id="challenge-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="special">Special Event</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="challenge-description">Description *</Label>
              <Textarea
                id="challenge-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what users need to do to complete this challenge..."
                className="min-h-[80px]"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="target-type">Target Type</Label>
                <Select value={targetType} onValueChange={setTargetType}>
                  <SelectTrigger id="target-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="generations">Generations</SelectItem>
                    <SelectItem value="logins">Daily Logins</SelectItem>
                    <SelectItem value="posts">Community Posts</SelectItem>
                    <SelectItem value="comments">Comments</SelectItem>
                    <SelectItem value="badges">Badges Earned</SelectItem>
                    <SelectItem value="prompts">Prompts Created</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="target-value">Target Value *</Label>
                <Input
                  id="target-value"
                  type="number"
                  min="1"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="e.g., 10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="xp-reward">XP Reward *</Label>
                <Input
                  id="xp-reward"
                  type="number"
                  min="0"
                  value={xpReward}
                  onChange={(e) => setXpReward(e.target.value)}
                  placeholder="e.g., 100"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="starts-at">Start Date *</Label>
                <Input
                  id="starts-at"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ends-at">End Date *</Label>
                <Input
                  id="ends-at"
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="badge-reward">Badge Reward (Optional)</Label>
                <Select
                  value={badgeId || "none"}
                  onValueChange={(v) => setBadgeId(v === "none" ? null : v)}
                >
                  <SelectTrigger id="badge-reward">
                    <SelectValue placeholder="No badge" />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={{ zoom: scale }}>
                    <SelectItem value="none">No badge</SelectItem>
                    {badges?.map((badge) => (
                      <SelectItem key={badge.id} value={badge.id}>
                        {badge.icon} {badge.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Switch id="is-active" checked={isActive} onCheckedChange={setIsActive} />
              <Label htmlFor="is-active">Active</Label>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending
                ? "Saving..."
                : editingChallenge
                  ? "Update Challenge"
                  : "Create Challenge"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete challenge?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget?.title}
              </span>
              . This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default V2ChallengesManager;
