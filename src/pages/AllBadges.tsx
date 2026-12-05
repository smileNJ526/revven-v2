import { useAllBadges, useUserBadges } from "@/hooks/useCommunityStats";
import { BadgeCard } from "@/components/community/BadgeCard";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, ArrowLeft, Trophy, Star, Flame, Target, Zap } from "lucide-react";
import { Link } from "react-router";

const CATEGORY_ICONS: Record<string, any> = {
  streak: Flame,
  xp: Zap,
  prompts: Star,
  community: Target,
  special: Trophy,
};

const RARITY_ORDER = ["common", "rare", "epic", "legendary"];

export default function AllBadges() {
  const { data: allBadges, isLoading: badgesLoading } = useAllBadges();
  const { data: userBadges, isLoading: userBadgesLoading } = useUserBadges();

  if (badgesLoading || userBadgesLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const earnedBadgeIds = new Set(userBadges?.map((ub) => ub.badges?.id));
  
  // Group badges by category
  const badgesByCategory = (allBadges || []).reduce((acc, badge) => {
    const category = badge.category || "other";
    if (!acc[category]) acc[category] = [];
    acc[category].push(badge);
    return acc;
  }, {} as Record<string, typeof allBadges>);

  // Sort badges within each category by rarity
  Object.keys(badgesByCategory).forEach((category) => {
    badgesByCategory[category]?.sort((a, b) => {
      const aRarity = RARITY_ORDER.indexOf(a.rarity || "common");
      const bRarity = RARITY_ORDER.indexOf(b.rarity || "common");
      return aRarity - bRarity;
    });
  });

  const categories = Object.keys(badgesByCategory);
  const earnedCount = userBadges?.length || 0;
  const totalCount = allBadges?.length || 0;

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link to="/community-hub">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Trophy className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">All Badges</h1>
          </div>
          <p className="text-muted-foreground">
            You've earned {earnedCount} of {totalCount} badges
          </p>
        </div>
      </div>

      {/* Progress Overview */}
      <Card className="mb-8">
        <CardContent className="py-6">
          <div className="flex flex-wrap gap-6 justify-center">
            {RARITY_ORDER.map((rarity) => {
              const total = allBadges?.filter((b) => b.rarity === rarity).length || 0;
              const earned = allBadges?.filter(
                (b) => b.rarity === rarity && earnedBadgeIds.has(b.id)
              ).length || 0;
              
              return (
                <div key={rarity} className="text-center">
                  <p className={`text-2xl font-bold ${
                    rarity === "common" ? "text-gray-400" :
                    rarity === "rare" ? "text-blue-400" :
                    rarity === "epic" ? "text-purple-400" :
                    "text-amber-400"
                  }`}>
                    {earned}/{total}
                  </p>
                  <p className="text-sm text-muted-foreground capitalize">{rarity}</p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Badges by Category */}
      <Tabs defaultValue={categories[0] || "all"}>
        <TabsList className="mb-6 flex-wrap h-auto gap-1">
          {categories.map((category) => {
            const Icon = CATEGORY_ICONS[category] || Trophy;
            return (
              <TabsTrigger key={category} value={category} className="capitalize">
                <Icon className="h-4 w-4 mr-1" />
                {category}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {categories.map((category) => (
          <TabsContent key={category} value={category}>
            <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {badgesByCategory[category]?.map((badge) => (
                <BadgeCard 
                  key={badge.id} 
                  badge={badge} 
                  earned={earnedBadgeIds.has(badge.id)}
                />
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {!allBadges?.length && (
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No badges available</h3>
            <p className="text-muted-foreground">
              Badges will be added soon!
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
