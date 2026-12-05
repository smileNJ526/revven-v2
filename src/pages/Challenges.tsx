import { useChallenges, useChallengeProgress } from "@/hooks/useCommunityStats";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, ArrowLeft, Target, Trophy, Clock, Zap, CheckCircle } from "lucide-react";
import { Link } from "react-router";
import { formatDistanceToNow } from "date-fns";

export default function Challenges() {
  const { data: challenges, isLoading: challengesLoading } = useChallenges();
  const { data: progress, isLoading: progressLoading } = useChallengeProgress();

  if (challengesLoading || progressLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const getProgressForChallenge = (challengeId: string) => {
    return progress?.find((p) => p.challenge_id === challengeId);
  };

  const activeChallenges = challenges?.filter(
    (c) => new Date(c.ends_at) > new Date()
  ) || [];

  const completedChallenges = progress?.filter((p) => p.completed_at) || [];

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link to="/community-hub">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Target className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">Challenges</h1>
          </div>
          <p className="text-muted-foreground">
            Complete challenges to earn XP and badges
          </p>
        </div>
      </div>

      <Tabs defaultValue="active">
        <TabsList className="mb-6">
          <TabsTrigger value="active">Active ({activeChallenges.length})</TabsTrigger>
          <TabsTrigger value="completed">Completed ({completedChallenges.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          {activeChallenges.length > 0 ? (
            <div className="grid gap-4">
              {activeChallenges.map((challenge) => {
                const challengeProgress = getProgressForChallenge(challenge.id);
                const currentValue = challengeProgress?.current_value || 0;
                const progressPercent = Math.min(100, (currentValue / challenge.target_value) * 100);
                const isCompleted = challengeProgress?.completed_at != null;

                return (
                  <Card 
                    key={challenge.id}
                    className={isCompleted ? "border-green-500/30 bg-green-500/5" : ""}
                  >
                    <CardContent className="py-6">
                      <div className="flex items-start gap-4">
                        <div className={`p-3 rounded-lg ${
                          isCompleted ? "bg-green-500/20" : "bg-primary/10"
                        }`}>
                          {isCompleted ? (
                            <CheckCircle className="h-6 w-6 text-green-500" />
                          ) : (
                            <Target className="h-6 w-6 text-primary" />
                          )}
                        </div>
                        
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-lg">{challenge.title}</h3>
                            <Badge variant="outline" className="capitalize">
                              {challenge.challenge_type}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground mb-4">
                            {challenge.description}
                          </p>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span>{currentValue} / {challenge.target_value}</span>
                              <span className="text-muted-foreground">
                                {progressPercent.toFixed(0)}%
                              </span>
                            </div>
                            <Progress value={progressPercent} className="h-2" />
                          </div>

                          <div className="flex items-center gap-4 mt-4 text-sm">
                            <div className="flex items-center gap-1 text-yellow-500">
                              <Zap className="h-4 w-4" />
                              <span>{challenge.xp_reward} XP</span>
                            </div>
                            <div className="flex items-center gap-1 text-muted-foreground">
                              <Clock className="h-4 w-4" />
                              <span>
                                Ends {formatDistanceToNow(new Date(challenge.ends_at), { addSuffix: true })}
                              </span>
                            </div>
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
                <Target className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No active challenges</h3>
                <p className="text-muted-foreground">
                  Check back soon for new challenges!
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="completed">
          {completedChallenges.length > 0 ? (
            <div className="grid gap-4">
              {completedChallenges.map((cp) => (
                <Card key={cp.id} className="border-green-500/30 bg-green-500/5">
                  <CardContent className="py-6">
                    <div className="flex items-center gap-4">
                      <div className="p-3 rounded-lg bg-green-500/20">
                        <Trophy className="h-6 w-6 text-green-500" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold">
                          {(cp.challenges as any)?.title || "Challenge"}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Completed {cp.completed_at && formatDistanceToNow(new Date(cp.completed_at), { addSuffix: true })}
                        </p>
                      </div>
                      <Badge className="bg-green-500/20 text-green-500 border-green-500/30">
                        <CheckCircle className="h-3 w-3 mr-1" />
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
                <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No completed challenges</h3>
                <p className="text-muted-foreground">
                  Complete active challenges to see them here!
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
