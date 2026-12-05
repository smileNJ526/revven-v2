import { useParams, Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
  MessageCircle,
  Users,
  Trophy,
  Copy,
  Star,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCommunityStats, useUserBadges } from "@/hooks/useCommunityStats";
import { useFollowers, useFollowing } from "@/hooks/useFollow";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import V2Layout from "@/components/v2/V2Layout";
import {
  V2LoadingState,
  V2EmptyState,
} from "@/components/v2/states/V2States";
import { V2MemberRankBadge } from "@/components/v2/members/V2MemberRankBadge";
import { V2StreakCounter } from "@/components/v2/members/V2StreakCounter";
import { V2FollowButton } from "@/components/v2/members/V2FollowButton";
import { V2BadgeShowcase } from "@/components/v2/members/V2BadgeShowcase";

/**
 * v2 port of src/pages/MemberProfile.tsx (public Member Profile at /members/:userId).
 * Strict data parity with v1:
 *  - Profile query: queryKey ["member-profile", userId], `profiles` select * by id (.single()).
 *  - Community stats via useCommunityStats(userId) (level, XP, streak).
 *  - Badges via useUserBadges(userId) (count in tab title).
 *  - Followers/Following via useFollowers(userId)/useFollowing(userId) (counts + lists).
 *  - Shared prompts: queryKey ["member-prompts", userId], `prompts` where user_id + is_public,
 *    ordered created_at desc, limit 10 (title / original_prompt / average_rating / copy_count).
 *  - Own-profile handling: hides Follow + Message actions when currentUser.id === userId.
 *  - Follow/unfollow mutations replicated with identical `user_follows` payloads and the same
 *    invalidations (see V2FollowButton).
 * Restyled with shadcn primitives + v2 semantic tokens only (polished profile card is the
 * sanctioned improvement). v1 files left untouched.
 */

export default function V2MemberProfile() {
  return (
    <V2Layout>
      <V2MemberProfileContent />
    </V2Layout>
  );
}

function V2MemberProfileContent() {
  const { userId } = useParams<{ userId: string }>();
  const { user: currentUser } = useAuth();
  const isOwnProfile = currentUser?.id === userId;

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
  const { data: followers } = useFollowers(userId!);
  const { data: following } = useFollowing(userId!);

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
    return <V2LoadingState message="Loading profile…" />;
  }

  if (!profile) {
    return (
      <main className="mx-auto w-full max-w-4xl px-6 py-16">
        <V2EmptyState
          icon={Users}
          title="Member not found"
          description="This member profile doesn't exist or is no longer available."
          action={
            <Button asChild>
              <Link to="/v2/leaderboard">Back to Leaderboard</Link>
            </Button>
          }
        />
      </main>
    );
  }

  const displayName =
    profile.display_name || profile.email?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10">
      {/* Breadcrumb trail */}
      <Breadcrumb className="mb-8">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/v2/community-hub">Community</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <span>Members</span>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="max-w-[16rem] truncate">
              {displayName}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Profile Card */}
      <Card className="mb-8 overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-primary/15 via-primary/5 to-transparent" />
        <CardContent className="pb-8">
          <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
            {/* Avatar */}
            <Avatar className="-mt-12 h-24 w-24 border-4 border-background shadow-sm">
              {profile.avatar_url && (
                <AvatarImage
                  src={profile.avatar_url}
                  alt={`${displayName} avatar`}
                />
              )}
              <AvatarFallback className="bg-primary/10 text-2xl font-bold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>

            {/* Info */}
            <div className="flex-1 text-center md:pt-3 md:text-left">
              <div className="mb-4 flex flex-col items-center gap-3 md:flex-row">
                <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">
                  {displayName}
                </h1>
                <V2MemberRankBadge userId={userId} />
              </div>

              <div className="mb-4 flex flex-wrap justify-center gap-6 md:justify-start">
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
              {!isOwnProfile && userId && (
                <div className="flex justify-center gap-3 md:justify-start">
                  <V2FollowButton targetUserId={userId} />
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/v2/messages?user=${userId}`}>
                      <MessageCircle className="mr-2 h-4 w-4" aria-hidden />
                      Message
                    </Link>
                  </Button>
                </div>
              )}
            </div>

            {/* Streak */}
            <div className="md:pt-3">
              <V2StreakCounter userId={userId} />
            </div>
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
                <Trophy className="h-5 w-5 text-primary" aria-hidden />
                Badges ({badges?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <V2BadgeShowcase userId={userId} />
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
                    <div
                      key={prompt.id}
                      className="rounded-lg border border-border p-4"
                    >
                      <h4 className="mb-1 font-medium">{prompt.title}</h4>
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {prompt.original_prompt}
                      </p>
                      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Star
                            className="h-3.5 w-3.5 text-primary"
                            aria-hidden
                          />
                          {prompt.average_rating?.toFixed(1) || "N/A"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Copy className="h-3.5 w-3.5" aria-hidden />
                          {prompt.copy_count || 0} copies
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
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
                <Users className="h-5 w-5 text-primary" aria-hidden />
                Followers ({followers?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {followers?.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {followers.map((follow) => (
                    <Link
                      key={follow.id}
                      to={`/v2/members/${follow.follower_id}`}
                      className="flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Avatar>
                        <AvatarFallback>U</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">Member</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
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
                <Users className="h-5 w-5 text-primary" aria-hidden />
                Following ({following?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {following?.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {following.map((follow) => (
                    <Link
                      key={follow.id}
                      to={`/v2/members/${follow.following_id}`}
                      className="flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Avatar>
                        <AvatarFallback>U</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">Member</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Not following anyone yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}
