import { useUserBadges, useAllBadges } from "@/hooks/useCommunityStats";
import { BadgeCard } from "./BadgeCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

interface BadgeShowcaseProps {
  userId?: string;
  showLocked?: boolean;
}

const CATEGORY_LABELS: Record<string, { label: string; icon: string }> = {
  creator: { label: "Creator", icon: "🎨" },
  quality: { label: "Quality", icon: "⭐" },
  social: { label: "Social", icon: "🤝" },
  competition: { label: "Competition", icon: "🏆" },
  streak: { label: "Streak", icon: "🔥" },
  challenge: { label: "Challenge", icon: "🎯" },
  secret: { label: "Secret", icon: "🔮" },
};

export function BadgeShowcase({ userId, showLocked = true }: BadgeShowcaseProps) {
  const { data: userBadges, isLoading: loadingUserBadges } = useUserBadges(userId);
  const { data: allBadges, isLoading: loadingAllBadges } = useAllBadges();

  if (loadingUserBadges || loadingAllBadges) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const earnedBadgeIds = new Set(userBadges?.map((ub) => ub.badge_id) || []);
  const categories = [...new Set(allBadges?.map((b) => b.category) || [])].filter(c => c !== "secret" || earnedBadgeIds.size > 0);

  const getBadgesForCategory = (category: string) => {
    const badges = allBadges?.filter((b) => b.category === category) || [];
    if (!showLocked) {
      return badges.filter((b) => earnedBadgeIds.has(b.id));
    }
    return badges;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          🏅 Badges
          <span className="text-sm font-normal text-muted-foreground">
            ({userBadges?.length || 0} / {allBadges?.filter(b => !b.is_secret).length || 0})
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue={categories[0]} className="w-full">
          <TabsList className="flex flex-wrap h-auto gap-1 mb-4">
            {categories.map((category) => (
              <TabsTrigger key={category} value={category} className="text-xs">
                {CATEGORY_LABELS[category]?.icon} {CATEGORY_LABELS[category]?.label || category}
              </TabsTrigger>
            ))}
          </TabsList>

          {categories.map((category) => (
            <TabsContent key={category} value={category}>
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3">
                {getBadgesForCategory(category).map((badge) => {
                  const userBadge = userBadges?.find((ub) => ub.badge_id === badge.id);
                  return (
                    <BadgeCard
                      key={badge.id}
                      badge={badge}
                      earned={!!userBadge}
                      earnedAt={userBadge?.earned_at}
                      size="md"
                    />
                  );
                })}
              </div>
              {getBadgesForCategory(category).length === 0 && (
                <p className="text-center text-muted-foreground py-8">
                  No badges in this category yet
                </p>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
