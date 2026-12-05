import { useUserBadges, useAllBadges } from "@/hooks/useCommunityStats";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { V2BadgeCard } from "./V2BadgeCard";
import { V2LoadingState } from "@/components/v2/states/V2States";

/**
 * v2 port of src/components/community/BadgeShowcase.tsx.
 * Same data (useUserBadges + useAllBadges), same category grouping, same
 * secret-category gating, same earned/locked derivation. Restyled with shadcn
 * primitives + v2 semantic tokens only. v1 file left untouched.
 */

const CATEGORY_LABELS: Record<string, { label: string; icon: string }> = {
  creator: { label: "Creator", icon: "🎨" },
  quality: { label: "Quality", icon: "⭐" },
  social: { label: "Social", icon: "🤝" },
  competition: { label: "Competition", icon: "🏆" },
  streak: { label: "Streak", icon: "🔥" },
  challenge: { label: "Challenge", icon: "🎯" },
  secret: { label: "Secret", icon: "🔮" },
};

export function V2BadgeShowcase({
  userId,
  showLocked = true,
}: {
  userId?: string;
  showLocked?: boolean;
}) {
  const { data: userBadges, isLoading: loadingUserBadges } =
    useUserBadges(userId);
  const { data: allBadges, isLoading: loadingAllBadges } = useAllBadges();

  if (loadingUserBadges || loadingAllBadges) {
    return <V2LoadingState />;
  }

  const earnedBadgeIds = new Set(userBadges?.map((ub) => ub.badge_id) || []);
  const categories = [
    ...new Set(allBadges?.map((b) => b.category) || []),
  ].filter((c) => c !== "secret" || earnedBadgeIds.size > 0);

  const getBadgesForCategory = (category: string) => {
    const badges = allBadges?.filter((b) => b.category === category) || [];
    if (!showLocked) {
      return badges.filter((b) => earnedBadgeIds.has(b.id));
    }
    return badges;
  };

  if (categories.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No badges available yet
      </p>
    );
  }

  return (
    <Tabs defaultValue={categories[0]} className="w-full">
      <TabsList className="mb-4 flex h-auto flex-wrap gap-1">
        {categories.map((category) => (
          <TabsTrigger key={category} value={category} className="text-xs">
            <span aria-hidden>{CATEGORY_LABELS[category]?.icon}</span>{" "}
            {CATEGORY_LABELS[category]?.label || category}
          </TabsTrigger>
        ))}
      </TabsList>

      {categories.map((category) => (
        <TabsContent key={category} value={category}>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8">
            {getBadgesForCategory(category).map((badge) => {
              const userBadge = userBadges?.find(
                (ub) => ub.badge_id === badge.id,
              );
              return (
                <V2BadgeCard
                  key={badge.id}
                  badge={badge}
                  earned={!!userBadge}
                  earnedAt={userBadge?.earned_at}
                />
              );
            })}
          </div>
          {getBadgesForCategory(category).length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No badges in this category yet
            </p>
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}
