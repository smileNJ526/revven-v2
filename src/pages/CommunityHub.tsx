import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Users, MessageSquare, Trophy, Target, Sparkles, Share2 } from "lucide-react";
import { Link } from "react-router";
import { useCommunityStats, XP_THRESHOLDS, getXPForNextLevel } from "@/hooks/useCommunityStats";
import { useAuth } from "@/contexts/AuthContext";
import { Progress } from "@/components/ui/progress";
import { UserRankBadge } from "@/components/community/UserRankBadge";

export default function CommunityHub() {
  const { user } = useAuth();
  const { data: stats, isLoading } = useCommunityStats(user?.id);

  const getRankName = (level: number) => {
    const threshold = XP_THRESHOLDS.find(t => t.level === level);
    return threshold?.name || "Novice";
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl">
      {/* Hero Section */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-bold">Revven Community <span className="text-lg font-normal text-muted-foreground">(Beta)</span></h1>
        </div>
        <p className="text-muted-foreground">
          Level up, earn badges, compete on leaderboards, and connect with fellow creators
        </p>
      </div>

      {/* Quick Stats Banner */}
      <Card className="mb-8 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-primary/20">
        <CardContent className="py-6">
          {isLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-2xl font-bold">Lv. {stats?.level || 1}</p>
                <p className="text-xs text-muted-foreground">{stats?.rank_name || getRankName(stats?.level || 1)}</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-2xl font-bold">{stats?.total_xp || 0}</p>
                <p className="text-xs text-muted-foreground">XP</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-2xl font-bold">{stats?.current_streak || 0}</p>
                <p className="text-xs text-muted-foreground">Day Streak</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-2xl font-bold">{stats?.badge_count || 0}</p>
                <p className="text-xs text-muted-foreground">Badges</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* XP Progress to Next Level */}
      {stats && stats.level < 10 && (
        <Card className="mb-8 border-primary/20">
          <CardContent className="py-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3">
                <UserRankBadge userId={user?.id} size="md" />
                <span className="text-sm text-muted-foreground">
                  {getXPForNextLevel(stats.current_xp, stats.level).required - getXPForNextLevel(stats.current_xp, stats.level).current} XP to next level
                </span>
              </div>
            </div>
            <Progress value={getXPForNextLevel(stats.current_xp, stats.level).percentage} className="h-2" />
          </CardContent>
        </Card>
      )}

      {/* Quick Navigation */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-8">
        <Link to="/community-showcase">
          <Button variant="outline" className="w-full h-20 flex flex-col gap-2 border-primary/50 hover:bg-primary/10">
            <Share2 className="h-5 w-5 text-primary" />
            <span>Showcase</span>
          </Button>
        </Link>
        <Link to="/forums">
          <Button variant="outline" className="w-full h-20 flex flex-col gap-2">
            <MessageSquare className="h-5 w-5" />
            <span>Forums</span>
          </Button>
        </Link>
        <Link to="/feed">
          <Button variant="outline" className="w-full h-20 flex flex-col gap-2">
            <Users className="h-5 w-5" />
            <span>Feed</span>
          </Button>
        </Link>
        <Link to="/challenges">
          <Button variant="outline" className="w-full h-20 flex flex-col gap-2">
            <Target className="h-5 w-5" />
            <span>Challenges</span>
          </Button>
        </Link>
        <Link to="/badges">
          <Button variant="outline" className="w-full h-20 flex flex-col gap-2">
            <Trophy className="h-5 w-5" />
            <span>Badges</span>
          </Button>
        </Link>
        <Link to="/my-rank">
          <Button variant="outline" className="w-full h-20 flex flex-col gap-2">
            <Sparkles className="h-5 w-5" />
            <span>My Progress</span>
          </Button>
        </Link>
      </div>

      {/* Earn XP Card */}
      <Card className="mb-8 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent border-amber-500/30">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            Earn XP & Badges
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
              <Share2 className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">Share a Prompt</p>
                <p className="text-muted-foreground text-xs">+50 XP per share</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
              <Trophy className="h-5 w-5 text-amber-500 mt-0.5" />
              <div>
                <p className="font-medium">Get Rated</p>
                <p className="text-muted-foreground text-xs">+10 XP per rating received</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
              <MessageSquare className="h-5 w-5 text-blue-500 mt-0.5" />
              <div>
                <p className="font-medium">Comment on Prompts</p>
                <p className="text-muted-foreground text-xs">+5 XP per comment</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Your Stats */}
      <Card>
        <CardHeader>
          <CardTitle>Your Stats</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="p-3 rounded-lg bg-muted">
                <p className="text-2xl font-bold">{stats?.badge_count || 0}</p>
                <p className="text-xs text-muted-foreground">Badges</p>
              </div>
              <div className="p-3 rounded-lg bg-muted">
                <p className="text-2xl font-bold">{stats?.prompt_count || 0}</p>
                <p className="text-xs text-muted-foreground">Prompts</p>
              </div>
              <div className="p-3 rounded-lg bg-muted">
                <p className="text-2xl font-bold">{stats?.follower_count || 0}</p>
                <p className="text-xs text-muted-foreground">Followers</p>
              </div>
              <div className="p-3 rounded-lg bg-muted">
                <p className="text-2xl font-bold">{stats?.following_count || 0}</p>
                <p className="text-xs text-muted-foreground">Following</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
