import { useParams, Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCommunityStats, useUserBadges } from "@/hooks/useCommunityStats";
import { useFollowers, useFollowing } from "@/hooks/useFollow";
import { UserRankBadge } from "@/components/community/UserRankBadge";
import { StreakCounter } from "@/components/community/StreakCounter";
import { FollowButton } from "@/components/community/FollowButton";
import { BadgeShowcase } from "@/components/community/BadgeShowcase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, ArrowLeft, MessageCircle, Users, Trophy, Zap } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function MemberProfile() {
  const { userId } = useParams<{ userId: string }>();
  const { user: currentUser } = useAuth();
  const isOwnProfile = currentUser?.id === userId;

  // Fetch profile
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["member-profile", userId],
    queryFn: async () => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!userId,
  });

  const { data: stats, isLoading: statsLoading } = useCommunityStats(userId);
  const { data: badges } = useUserBadges(userId);
  const { data: followers } = useFollowers(userId);
  const { data: following } = useFollowing(userId);

  // Fetch shared prompts
  const { data: sharedPrompts } = useQuery({
    queryKey: ["member-prompts", userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("prompts")
        .select("*")
        .eq("user_id", userId)
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
    enabled: !!userId,
  });

  if (profileLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="container mx-auto py-8 px-4 text-center">
        <h1 className="text-2xl font-bold mb-4">Member not found</h1>
        <Link to="/community-hub">
          <Button>Back to Community</Button>
        </Link>
      </div>
    );
  }

  const displayName = profile.display_name || profile.email?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link to="/community-hub">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <span className="text-muted-foreground">Member Profile</span>
      </div>

      {/* Profile Card */}
      <Card className="mb-8">
        <CardContent className="py-8">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
            {/* Avatar */}
            <Avatar className="h-24 w-24">
              <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>

            {/* Info */}
            <div className="flex-1 text-center md:text-left">
              <div className="flex flex-col md:flex-row items-center gap-4 mb-4">
                <h1 className="text-2xl font-bold">{displayName}</h1>
                <UserRankBadge userId={userId} />
              </div>
              
              <div className="flex flex-wrap justify-center md:justify-start gap-6 mb-4">
                <div className="text-center">
                  <p className="text-2xl font-bold">{stats?.level || 1}</p>
                  <p className="text-sm text-muted-foreground">Level</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{stats?.total_xp || 0}</p>
                  <p className="text-sm text-muted-foreground">XP</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{followers?.length || 0}</p>
                  <p className="text-sm text-muted-foreground">Followers</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{following?.length || 0}</p>
                  <p className="text-sm text-muted-foreground">Following</p>
                </div>
              </div>

              {/* Actions */}
              {!isOwnProfile && (
                <div className="flex justify-center md:justify-start gap-3">
                  <FollowButton targetUserId={userId!} />
                  <Link to={`/messages?user=${userId}`}>
                    <Button variant="outline">
                      <MessageCircle className="h-4 w-4 mr-2" />
                      Message
                    </Button>
                  </Link>
                </div>
              )}
            </div>

            {/* Streak */}
            <StreakCounter userId={userId} />
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="badges">
        <TabsList className="mb-6">
          <TabsTrigger value="badges">Badges</TabsTrigger>
          <TabsTrigger value="prompts">Shared Prompts</TabsTrigger>
          <TabsTrigger value="followers">Followers</TabsTrigger>
          <TabsTrigger value="following">Following</TabsTrigger>
        </TabsList>

        <TabsContent value="badges">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                Badges ({badges?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BadgeShowcase userId={userId} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="prompts">
          <Card>
            <CardHeader>
              <CardTitle>Shared Prompts</CardTitle>
            </CardHeader>
            <CardContent>
              {sharedPrompts?.length ? (
                <div className="space-y-4">
                    {sharedPrompts.map((prompt) => (
                      <div key={prompt.id} className="p-4 rounded-lg border border-border">
                        <h4 className="font-medium mb-1">{prompt.title}</h4>
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {prompt.original_prompt}
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          <span>⭐ {prompt.average_rating?.toFixed(1) || "N/A"}</span>
                        <span>📋 {prompt.copy_count || 0} copies</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No shared prompts yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="followers">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Followers ({followers?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {followers?.length ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {followers.map((follow) => (
                    <Link 
                      key={follow.id} 
                      to={`/members/${follow.follower_id}`}
                      className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors"
                    >
                      <Avatar>
                        <AvatarFallback>U</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">Member</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No followers yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="following">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Following ({following?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {following?.length ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {following.map((follow) => (
                    <Link 
                      key={follow.id} 
                      to={`/members/${follow.following_id}`}
                      className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted transition-colors"
                    >
                      <Avatar>
                        <AvatarFallback>U</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">Member</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  Not following anyone yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
