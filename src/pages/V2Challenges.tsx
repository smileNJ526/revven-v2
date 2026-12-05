import { Link } from "react-router";
import {
  ArrowLeft,
  Target,
  Trophy,
  Clock,
  Zap,
  CheckCircle,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import { useChallenges, useChallengeProgress } from "@/hooks/useCommunityStats";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import V2Layout from "@/components/v2/V2Layout";
import { V2LoadingState } from "@/components/v2/states/V2States";
import {
  REVS_CHALLENGES,
  getLocalRevsCounts,
  getLocalAwardedIds,
} from "@/lib/revsChallenges";

/**
 * v2 port of src/pages/Challenges.tsx (Sidebar > Achievements > "Challenges";
 * v1 route "/challenges" -> Challenges).
 *
 * Strict data + UX parity with v1:
 *  - Challenge listing via useChallenges() (queryKey ["active-challenges"];
 *    challenges where is_active + ends_at >= now, ordered by ends_at).
 *  - Per-user progress via useChallengeProgress() (queryKey
 *    ["challenge-progress", user.id]; challenge_progress joined to challenges).
 *    Same hooks, same payloads/invalidations.
 *  - Active vs Completed derivation identical to v1:
 *    - active = challenges whose ends_at > now (re-checked client-side exactly
 *      as v1 does, on top of the query's server-side gte filter).
 *    - completed = progress rows with completed_at set.
 *  - Progress math preserved exactly (read-only, not duplicated logic — same
 *    inline formula v1 uses): currentValue = progress.current_value || 0;
 *    progressPercent = min(100, (currentValue / target_value) * 100).
 *  - isCompleted derived from challengeProgress.completed_at != null.
 *  - Same rewards/XP display (xp_reward), same "Ends {relative}" via
 *    formatDistanceToNow, same completed-at relative time.
 *  - Same two tabs (Active / Completed) with counts, same empty states.
 *  - Loading = either query loading (single spinner in v1) -> V2LoadingState.
 *
 * v1 has NO join/participate mutations, no completion-claim actions, and no
 * upcoming state — the page is purely a read-only display of server-computed
 * progress. That behavior is preserved exactly; nothing added.
 *
 * Restyled with shadcn primitives + v2 semantic tokens only. Green "completed"
 * accents in v1 use raw color utilities; here mapped to semantic tokens
 * (primary for completed emphasis) to satisfy the v2 zero-raw-color rule while
 * keeping the same visual hierarchy. v1 files left untouched.
 */

export default function V2Challenges() {
  return (
    <V2Layout>
      <V2ChallengesContent />
    </V2Layout>
  );
}

function V2ChallengesContent() {
  const { data: challenges, isLoading: challengesLoading } = useChallenges();
  const { data: progress, isLoading: progressLoading } = useChallengeProgress();

  if (challengesLoading || progressLoading) {
    return <V2LoadingState message="Loading challenges…" />;
  }

  const getProgressForChallenge = (challengeId: string) =>
    progress?.find((p) => p.challenge_id === challengeId);

  const dbChallenges =
    challenges?.filter((c) => new Date(c.ends_at) > new Date()) || [];

  // Revs (Revven Agent) intro challenges: shown from the app itself until
  // they are published in the database (then the DB rows take over).
  const localCounts = getLocalRevsCounts();
  const localAwarded = new Set(getLocalAwardedIds());
  const revsLocal = REVS_CHALLENGES.filter(
    (def) => !challenges?.some((c) => c.id === def.id),
  ).map((def) => ({
    id: def.id,
    title: def.title,
    description: def.description,
    challenge_type: "revs",
    target_value: def.target_value,
    xp_reward: def.xp_reward,
    ends_at: null as string | null,
    localValue: Math.min(localCounts[def.target_type] ?? 0, def.target_value),
    localCompleted:
      localAwarded.has(def.id) ||
      (localCounts[def.target_type] ?? 0) >= def.target_value,
  }));

  const activeChallenges = [
    ...revsLocal.filter((c) => !c.localCompleted),
    ...dbChallenges,
  ];

  const completedChallenges = progress?.filter((p) => p.completed_at) || [];
  const revsLocalCompleted = revsLocal.filter((c) => c.localCompleted);

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10">
      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild aria-label="Go back">
          <Link to="/v2/home">
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
        </Button>
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Target className="h-6 w-6 text-primary" aria-hidden />
            <h1 className="text-3xl font-semibold tracking-tight">Challenges</h1>
          </div>
          <p className="text-muted-foreground">
            Complete challenges to earn XP and badges
          </p>
        </div>
      </div>

      <Tabs defaultValue="active">
        <TabsList className="mb-6 flex h-auto flex-wrap gap-1">
          <TabsTrigger value="active">
            Active ({activeChallenges.length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            Completed ({completedChallenges.length + revsLocalCompleted.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          {activeChallenges.length > 0 ? (
            <div className="grid gap-4">
              {activeChallenges.map((challenge) => {
                const isLocal = "localValue" in challenge;
                const challengeProgress = getProgressForChallenge(challenge.id);
                const currentValue = isLocal
                  ? challenge.localValue
                  : challengeProgress?.current_value || 0;
                const progressPercent = Math.min(
                  100,
                  (currentValue / challenge.target_value) * 100,
                );
                const isCompleted = challengeProgress?.completed_at != null;

                return (
                  <Card
                    key={challenge.id}
                    className={cn(isCompleted && "border-primary/30 bg-primary/5")}
                  >
                    <CardContent className="py-6">
                      <div className="flex items-start gap-4">
                        <div
                          className={cn(
                            "rounded-lg p-3",
                            isCompleted ? "bg-primary/20" : "bg-primary/10",
                          )}
                        >
                          {isCompleted ? (
                            <CheckCircle
                              className="h-6 w-6 text-primary"
                              aria-hidden
                            />
                          ) : (
                            <Target
                              className="h-6 w-6 text-primary"
                              aria-hidden
                            />
                          )}
                        </div>

                        <div className="flex-1">
                          <div className="mb-1 flex items-center gap-2">
                            <h3 className="text-lg font-semibold">
                              {challenge.title}
                            </h3>
                            <Badge variant="outline" className="capitalize">
                              {challenge.challenge_type}
                            </Badge>
                          </div>
                          <p className="mb-4 text-muted-foreground">
                            {challenge.description}
                          </p>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span>
                                {currentValue} / {challenge.target_value}
                              </span>
                              <span className="text-muted-foreground">
                                {progressPercent.toFixed(0)}%
                              </span>
                            </div>
                            <Progress
                              value={progressPercent}
                              className="h-2"
                              aria-label={`${challenge.title} progress`}
                              aria-valuenow={Math.round(progressPercent)}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            />
                          </div>

                          <div className="mt-4 flex items-center gap-4 text-sm">
                            <div className="flex items-center gap-1 text-primary">
                              <Zap className="h-4 w-4" aria-hidden />
                              <span>{challenge.xp_reward} XP</span>
                            </div>
                            {challenge.ends_at && (
                              <div className="flex items-center gap-1 text-muted-foreground">
                                <Clock className="h-4 w-4" aria-hidden />
                                <span>
                                  Ends{" "}
                                  {formatDistanceToNow(
                                    new Date(challenge.ends_at),
                                    { addSuffix: true },
                                  )}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <Target
                  className="mx-auto mb-4 h-12 w-12 text-muted-foreground"
                  aria-hidden
                />
                <h3 className="mb-2 text-lg font-medium">No active challenges</h3>
                <p className="text-muted-foreground">
                  Check back soon for new challenges!
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="completed">
          {completedChallenges.length + revsLocalCompleted.length > 0 ? (
            <div className="grid gap-4">
              {revsLocalCompleted.map((c) => (
                <Card key={c.id} className="border-primary/30 bg-primary/5">
                  <CardContent className="py-6">
                    <div className="flex items-center gap-4">
                      <div className="rounded-lg bg-primary/20 p-3">
                        <Trophy className="h-6 w-6 text-primary" aria-hidden />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold">{c.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          +{c.xp_reward} XP earned
                        </p>
                      </div>
                      <Badge className="border-primary/30 bg-primary/20 text-primary">
                        <CheckCircle className="mr-1 h-3 w-3" aria-hidden />
                        Complete
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {completedChallenges.map((cp) => (
                <Card key={cp.id} className="border-primary/30 bg-primary/5">
                  <CardContent className="py-6">
                    <div className="flex items-center gap-4">
                      <div className="rounded-lg bg-primary/20 p-3">
                        <Trophy className="h-6 w-6 text-primary" aria-hidden />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold">
                          {(cp.challenges as { title?: string } | null)?.title ||
                            "Challenge"}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Completed{" "}
                          {cp.completed_at &&
                            formatDistanceToNow(new Date(cp.completed_at), {
                              addSuffix: true,
                            })}
                        </p>
                      </div>
                      <Badge className="border-primary/30 bg-primary/20 text-primary">
                        <CheckCircle className="mr-1 h-3 w-3" aria-hidden />
                        Complete
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <Trophy
                  className="mx-auto mb-4 h-12 w-12 text-muted-foreground"
                  aria-hidden
                />
                <h3 className="mb-2 text-lg font-medium">
                  No completed challenges
                </h3>
                <p className="text-muted-foreground">
                  Complete active challenges to see them here!
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </main>
  );
}
