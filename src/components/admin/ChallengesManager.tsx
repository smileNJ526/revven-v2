import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Trophy, Calendar, Target } from "lucide-react";
import { format, isPast, isFuture, isWithinInterval, parseISO } from "date-fns";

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

export function ChallengesManager() {
  const queryClient = useQueryClient();
  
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
  
  // Filter state
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Fetch challenges
  const { data: challenges, isLoading } = useQuery({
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
        const { error } = await supabase
          .from("challenges")
          .insert(challengeData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-challenges"] });
      toast.success(editingChallenge ? "Challenge updated!" : "Challenge created!");
      resetForm();
    },
    onError: async (error: any) => {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error.message, "Challenge save"));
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
      toast.success("Challenge deleted");
    },
    onError: () => {
      toast.error("Failed to delete challenge");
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
      toast.success("Challenge status updated");
    },
    onError: () => {
      toast.error("Failed to update challenge");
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
      {/* Create/Edit Form */}
      <Card className="glass-card border-white/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            {editingChallenge ? "Edit Challenge" : "Create New Challenge"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="challenge-title">Title *</Label>
              <Input
                id="challenge-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Weekly Generation Sprint"
                className="input-glow"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="challenge-type">Challenge Type</Label>
              <Select value={challengeType} onValueChange={setChallengeType}>
                <SelectTrigger className="input-glow">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="glass-card border-primary/30">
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
              className="input-glow min-h-[80px]"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="target-type">Target Type</Label>
              <Select value={targetType} onValueChange={setTargetType}>
                <SelectTrigger className="input-glow">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="glass-card border-primary/30">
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
                className="input-glow"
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
                className="input-glow"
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
                className="input-glow"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ends-at">End Date *</Label>
              <Input
                id="ends-at"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="input-glow"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="badge-reward">Badge Reward (Optional)</Label>
              <Select value={badgeId || "none"} onValueChange={(v) => setBadgeId(v === "none" ? null : v)}>
                <SelectTrigger className="input-glow">
                  <SelectValue placeholder="No badge" />
                </SelectTrigger>
                <SelectContent className="glass-card border-primary/30">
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
            <Switch
              id="is-active"
              checked={isActive}
              onCheckedChange={setIsActive}
            />
            <Label htmlFor="is-active">Active</Label>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
              className="btn-glow"
            >
              {saveMutation.isPending
                ? "Saving..."
                : editingChallenge
                ? "Update Challenge"
                : "Create Challenge"}
            </Button>
            {editingChallenge && (
              <Button variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Challenges List */}
      <Card className="glass-card border-white/20">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Existing Challenges</CardTitle>
            <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
              <SelectTrigger className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="active">Active Only</SelectItem>
                <SelectItem value="inactive">Inactive Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground">Loading challenges...</p>
          ) : filteredChallenges?.length === 0 ? (
            <p className="text-muted-foreground">No challenges found.</p>
          ) : (
            <div className="space-y-4">
              {filteredChallenges?.map((challenge) => {
                const status = getChallengeStatus(challenge);
                return (
                  <div
                    key={challenge.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-lg bg-muted/30 border border-border/50"
                  >
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-semibold">{challenge.title}</h4>
                        <Badge variant={status.variant}>{status.label}</Badge>
                        <Badge variant="outline">{challenge.challenge_type}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-1">
                        {challenge.description}
                      </p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Target className="h-3 w-3" />
                          {challenge.target_value} {challenge.target_type}
                        </span>
                        <span className="flex items-center gap-1">
                          <Trophy className="h-3 w-3 text-yellow-500" />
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
                        onClick={() => deleteMutation.mutate(challenge.id)}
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
    </div>
  );
}
