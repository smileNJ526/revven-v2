import { useChallenges, useChallengeProgress } from "@/hooks/useCommunityStats";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Loader2, Target, Clock, Trophy } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

export function ChallengesPanel() {
  const { data: challenges, isLoading: loadingChallenges } = useChallenges();
  const { data: progress, isLoading: loadingProgress } = useChallengeProgress();

  if (loadingChallenges || loadingProgress) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Active Challenges</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const getProgressForChallenge = (challengeId: string) => {
    return progress?.find((p) => p.challenge_id === challengeId);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          🎯 Active Challenges
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {challenges?.map((challenge) => {
          const challengeProgress = getProgressForChallenge(challenge.id);
          const currentValue = challengeProgress?.current_value || 0;
          const percentage = Math.min(100, (currentValue / challenge.target_value) * 100);
          const isCompleted = !!challengeProgress?.completed_at;

          return (
            <div
              key={challenge.id}
              className={cn(
                "p-4 rounded-lg border transition-all",
                isCompleted ? "bg-emerald-500/10 border-emerald-500/30" : "bg-muted/50"
              )}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold">{challenge.title}</h4>
                    <Badge variant="outline" className="text-xs">
                      {challenge.challenge_type}
                    </Badge>
                    {isCompleted && (
                      <Trophy className="h-4 w-4 text-amber-500" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{challenge.description}</p>
                </div>
                <div className="text-right">
                  <span className="text-sm font-semibold text-amber-500">+{challenge.xp_reward} XP</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {currentValue} / {challenge.target_value}
                  </span>
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatDistanceToNow(new Date(challenge.ends_at), { addSuffix: true })}
                  </span>
                </div>
                <Progress value={percentage} className={cn("h-2", isCompleted && "bg-emerald-500/20")} />
              </div>
            </div>
          );
        })}

        {(!challenges || challenges.length === 0) && (
          <div className="text-center py-8">
            <Target className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No active challenges right now.</p>
            <p className="text-sm text-muted-foreground">Check back soon!</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
