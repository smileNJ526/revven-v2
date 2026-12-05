import { Navigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  Activity,
  Database,
  DollarSign,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import {
  V2EmptyState,
  V2ErrorState,
  V2LoadingState,
  V2SkeletonList,
} from "@/components/v2/states/V2States";
import { useState } from "react";

/* ------------------------------- Types (parity) ----------------------------- */

interface UsageStats {
  totalCalls: number;
  totalTokens: number;
  totalCost: number;
  todayCost: number;
  thisMonthCost: number;
}

interface UserUsage {
  user_id: string;
  email: string;
  total_cost: number;
  total_tokens: number;
  api_calls: number;
}

interface FeatureUsage {
  feature_type: string;
  calls: number;
  total_cost: number;
  avg_cost_per_call: number;
}

interface ModelUsage {
  model_used: string;
  calls: number;
  total_cost: number;
  total_tokens: number;
}

interface AnalyticsData {
  stats: UsageStats;
  topUsers: UserUsage[];
  features: FeatureUsage[];
  models: ModelUsage[];
  truncated: boolean;
}

/** Hard safety cap so a fetch can never pull unbounded rows. */
const USAGE_LOG_CAP = 10000;

type TimeRange = "today" | "week" | "month" | "all";

/* ------------------------------ Data fetching ------------------------------- */

function getDateFilter(timeRange: TimeRange): string {
  const now = new Date();
  switch (timeRange) {
    case "today":
      return now.toISOString().split("T")[0];
    case "week": {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return weekAgo.toISOString();
    }
    case "month": {
      const monthAgo = new Date(now.getFullYear(), now.getMonth(), 1);
      return monthAgo.toISOString();
    }
    case "all":
    default:
      return "2020-01-01";
  }
}

async function fetchAnalytics(timeRange: TimeRange): Promise<AnalyticsData> {
  const dateFilter = getDateFilter(timeRange);

  let truncated = false;

  // Overall stats
  const { data: allLogs, error: allLogsError } = await supabase
    .from("usage_logs")
    .select("estimated_cost_usd, total_tokens, created_at")
    .gte("created_at", dateFilter)
    .order("created_at", { ascending: false })
    .limit(USAGE_LOG_CAP);
  if (allLogsError) throw allLogsError;
  if (allLogs && allLogs.length === USAGE_LOG_CAP) truncated = true;

  let stats: UsageStats = {
    totalCalls: 0,
    totalTokens: 0,
    totalCost: 0,
    todayCost: 0,
    thisMonthCost: 0,
  };

  if (allLogs) {
    const totalCost = allLogs.reduce(
      (sum, log) => sum + (log.estimated_cost_usd || 0),
      0,
    );
    const totalTokens = allLogs.reduce(
      (sum, log) => sum + (log.total_tokens || 0),
      0,
    );

    const today = new Date().toISOString().split("T")[0];
    const todayCost = allLogs
      .filter((log) => log.created_at?.startsWith(today))
      .reduce((sum, log) => sum + (log.estimated_cost_usd || 0), 0);

    const monthStart = new Date(
      new Date().getFullYear(),
      new Date().getMonth(),
      1,
    ).toISOString();
    const thisMonthCost = allLogs
      .filter((log) => log.created_at && log.created_at >= monthStart)
      .reduce((sum, log) => sum + (log.estimated_cost_usd || 0), 0);

    stats = {
      totalCalls: allLogs.length,
      totalTokens,
      totalCost,
      todayCost,
      thisMonthCost,
    };
  }

  // Top users by cost
  let topUsers: UserUsage[] = [];
  const { data: usersData, error: usersError } = await supabase
    .from("usage_logs")
    .select("user_id, estimated_cost_usd, total_tokens")
    .gte("created_at", dateFilter)
    .order("created_at", { ascending: false })
    .limit(USAGE_LOG_CAP);
  if (usersError) throw usersError;
  if (usersData && usersData.length === USAGE_LOG_CAP) truncated = true;

  if (usersData) {
    const userMap = new Map<string, UserUsage>();

    usersData.forEach((log) => {
      const userId = log.user_id;
      if (!userMap.has(userId)) {
        userMap.set(userId, {
          user_id: userId,
          email: "Loading...",
          total_cost: 0,
          total_tokens: 0,
          api_calls: 0,
        });
      }

      const u = userMap.get(userId)!;
      u.total_cost += log.estimated_cost_usd || 0;
      u.total_tokens += log.total_tokens || 0;
      u.api_calls += 1;
    });

    // Fetch emails for all users
    const userIds = Array.from(userMap.keys());
    if (userIds.length > 0) {
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, email")
        .in("id", userIds);
      if (profilesError) throw profilesError;

      if (profilesData) {
        profilesData.forEach((profile) => {
          const u = userMap.get(profile.id);
          if (u) {
            u.email = profile.email || "Unknown";
          }
        });
      }
    }

    topUsers = Array.from(userMap.values()).sort(
      (a, b) => b.total_cost - a.total_cost,
    );
  }

  // Feature breakdown
  let features: FeatureUsage[] = [];
  const { data: featuresData, error: featuresError } = await supabase
    .from("usage_logs")
    .select("feature_type, estimated_cost_usd")
    .gte("created_at", dateFilter)
    .order("created_at", { ascending: false })
    .limit(USAGE_LOG_CAP);
  if (featuresError) throw featuresError;
  if (featuresData && featuresData.length === USAGE_LOG_CAP) truncated = true;

  if (featuresData) {
    const featureMap = new Map<string, FeatureUsage>();

    featuresData.forEach((log) => {
      const feature = log.feature_type;
      if (!featureMap.has(feature)) {
        featureMap.set(feature, {
          feature_type: feature,
          calls: 0,
          total_cost: 0,
          avg_cost_per_call: 0,
        });
      }

      const f = featureMap.get(feature)!;
      f.calls += 1;
      f.total_cost += log.estimated_cost_usd || 0;
    });

    features = Array.from(featureMap.values())
      .map((f) => ({ ...f, avg_cost_per_call: f.total_cost / f.calls }))
      .sort((a, b) => b.total_cost - a.total_cost);
  }

  // Model usage
  let models: ModelUsage[] = [];
  const { data: modelsData, error: modelsError } = await supabase
    .from("usage_logs")
    .select("model_used, estimated_cost_usd, total_tokens")
    .gte("created_at", dateFilter)
    .order("created_at", { ascending: false })
    .limit(USAGE_LOG_CAP);
  if (modelsError) throw modelsError;
  if (modelsData && modelsData.length === USAGE_LOG_CAP) truncated = true;

  if (modelsData) {
    const modelMap = new Map<string, ModelUsage>();

    modelsData.forEach((log) => {
      const model = log.model_used || "unknown";
      if (!modelMap.has(model)) {
        modelMap.set(model, {
          model_used: model,
          calls: 0,
          total_cost: 0,
          total_tokens: 0,
        });
      }

      const m = modelMap.get(model)!;
      m.calls += 1;
      m.total_cost += log.estimated_cost_usd || 0;
      m.total_tokens += log.total_tokens || 0;
    });

    models = Array.from(modelMap.values()).sort(
      (a, b) => b.total_cost - a.total_cost,
    );
  }

  return { stats, topUsers, features, models, truncated };
}

/* -------------------------------- Formatting -------------------------------- */

const formatCost = (cost: number) => `$${cost.toFixed(4)}`;
const formatTokens = (tokens: number) => `${(tokens / 1000).toFixed(1)}k`;

/* --------------------------------- Charts ----------------------------------- */

const featureChartConfig = {
  total_cost: {
    label: "Cost (USD)",
    color: "hsl(var(--chart-1))",
  },
} satisfies ChartConfig;

const modelChartConfig = {
  total_cost: {
    label: "Cost (USD)",
    color: "hsl(var(--chart-2))",
  },
} satisfies ChartConfig;

/* ---------------------------------- Page ------------------------------------ */

export default function V2AdminUsageAnalytics() {
  const { data: profile, isLoading } = useUserProfile();

  if (isLoading) {
    return (
      <div className="v2-theme">
        <V2LoadingState fullPage />
      </div>
    );
  }

  if (!profile?.is_admin) {
    return <Navigate to="/v2/home" replace />;
  }

  return (
    <V2Layout>
      <V2AnalyticsContent />
    </V2Layout>
  );
}

function V2AnalyticsContent() {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const portalStyle = { zoom: scale } as const;

  const [timeRange, setTimeRange] = useState<TimeRange>("month");

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["v2-usage-analytics", timeRange],
    queryFn: () => fetchAnalytics(timeRange),
  });

  const stats = data?.stats;
  const topUsers = data?.topUsers ?? [];
  const features = data?.features ?? [];
  const models = data?.models ?? [];
  const truncated = data?.truncated ?? false;

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10">
      {/* Header */}
      <V2PageHeader
        title="AI Usage Analytics"
        description="Monitor AI costs and usage across your platform"
        actions={
          <>
            <Select
              value={timeRange}
              onValueChange={(v) => setTimeRange(v as TimeRange)}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass} style={portalStyle}>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">Last 7 Days</SelectItem>
                <SelectItem value="month">This Month</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>

            <Button
              onClick={() => refetch()}
              variant="outline"
              disabled={isFetching}
            >
              {isFetching ? "Refreshing…" : "Refresh"}
            </Button>
          </>
        }
      />

      {isError ? (
        <div className="mt-10">
          <V2ErrorState
            title="Couldn't load analytics"
            description="There was a problem fetching usage data."
            onRetry={() => refetch()}
          />
        </div>
      ) : isLoading ? (
        <div className="mt-8 space-y-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader className="pb-2">
                  <div className="h-4 w-24 animate-pulse rounded bg-muted" />
                </CardHeader>
                <CardContent>
                  <div className="h-8 w-32 animate-pulse rounded bg-muted" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardContent className="pt-6">
              <V2SkeletonList rows={5} />
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {truncated && (
            <p className="text-sm text-muted-foreground">
              Stats computed from the most recent 10,000 events
            </p>
          )}

          {/* Key Metrics */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Cost</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">
                  {formatCost(stats?.totalCost || 0)}
                </div>
                <p className="text-xs text-muted-foreground">Selected range</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">This Month</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">
                  {formatCost(stats?.thisMonthCost || 0)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Current billing period
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Today</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">
                  {formatCost(stats?.todayCost || 0)}
                </div>
                <p className="text-xs text-muted-foreground">Last 24 hours</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Total Tokens
                </CardTitle>
                <Zap className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">
                  {formatTokens(stats?.totalTokens || 0)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {stats?.totalCalls || 0} API calls
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-primary" />
                  Cost by Feature
                </CardTitle>
                <CardDescription>
                  Estimated cost (USD) grouped by feature type
                </CardDescription>
              </CardHeader>
              <CardContent>
                {features.length === 0 ? (
                  <V2EmptyState
                    icon={Activity}
                    title="No feature usage"
                    description="No usage was recorded in this period."
                  />
                ) : (
                  <ChartContainer
                    config={featureChartConfig}
                    className="h-[280px] w-full"
                  >
                    <BarChart
                      accessibilityLayer
                      data={features}
                      layout="vertical"
                      margin={{ left: 8, right: 12 }}
                    >
                      <CartesianGrid horizontal={false} />
                      <YAxis
                        dataKey="feature_type"
                        type="category"
                        tickLine={false}
                        axisLine={false}
                        width={110}
                      />
                      <XAxis dataKey="total_cost" type="number" hide />
                      <ChartTooltip
                        cursor={false}
                        content={
                          <ChartTooltipContent
                            formatter={(value) => formatCost(Number(value))}
                          />
                        }
                      />
                      <Bar
                        dataKey="total_cost"
                        fill="var(--color-total_cost)"
                        radius={4}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5 text-primary" />
                  Cost by Model
                </CardTitle>
                <CardDescription>
                  Estimated cost (USD) grouped by AI model
                </CardDescription>
              </CardHeader>
              <CardContent>
                {models.length === 0 ? (
                  <V2EmptyState
                    icon={Database}
                    title="No model usage"
                    description="No usage was recorded in this period."
                  />
                ) : (
                  <ChartContainer
                    config={modelChartConfig}
                    className="h-[280px] w-full"
                  >
                    <BarChart
                      accessibilityLayer
                      data={models}
                      layout="vertical"
                      margin={{ left: 8, right: 12 }}
                    >
                      <CartesianGrid horizontal={false} />
                      <YAxis
                        dataKey="model_used"
                        type="category"
                        tickLine={false}
                        axisLine={false}
                        width={110}
                      />
                      <XAxis dataKey="total_cost" type="number" hide />
                      <ChartTooltip
                        cursor={false}
                        content={
                          <ChartTooltipContent
                            formatter={(value) => formatCost(Number(value))}
                          />
                        }
                      />
                      <Bar
                        dataKey="total_cost"
                        fill="var(--color-total_cost)"
                        radius={4}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Top Users */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                All Users by Cost ({topUsers.length})
              </CardTitle>
              <CardDescription>
                All users sorted by AI resource consumption (highest to lowest)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {topUsers.length === 0 ? (
                <V2EmptyState
                  icon={Users}
                  title="No usage in this period"
                  description="Try a wider time range."
                />
              ) : (
                <div className="max-h-[600px] overflow-y-auto">
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-background">
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead className="text-right">API Calls</TableHead>
                        <TableHead className="text-right">Tokens</TableHead>
                        <TableHead className="text-right">Cost</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topUsers.map((u) => (
                        <TableRow key={u.user_id}>
                          <TableCell className="font-medium">
                            {u.email}
                          </TableCell>
                          <TableCell className="text-right">
                            {u.api_calls}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatTokens(u.total_tokens)}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCost(u.total_cost)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* Feature Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-primary" />
                  Feature Breakdown
                </CardTitle>
                <CardDescription>Cost per feature type</CardDescription>
              </CardHeader>
              <CardContent>
                {features.length === 0 ? (
                  <V2EmptyState
                    icon={Activity}
                    title="No feature usage"
                    description="No usage was recorded in this period."
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Feature</TableHead>
                        <TableHead className="text-right">Calls</TableHead>
                        <TableHead className="text-right">Total Cost</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {features.map((feature) => (
                        <TableRow key={feature.feature_type}>
                          <TableCell>
                            <Badge variant="secondary">
                              {feature.feature_type}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {feature.calls}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCost(feature.total_cost)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Model Usage */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5 text-primary" />
                  Model Usage
                </CardTitle>
                <CardDescription>Cost per AI model</CardDescription>
              </CardHeader>
              <CardContent>
                {models.length === 0 ? (
                  <V2EmptyState
                    icon={Database}
                    title="No model usage"
                    description="No usage was recorded in this period."
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Model</TableHead>
                        <TableHead className="text-right">Calls</TableHead>
                        <TableHead className="text-right">Total Cost</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {models.map((model) => (
                        <TableRow key={model.model_used}>
                          <TableCell>
                            <Badge variant="outline">{model.model_used}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {model.calls}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatCost(model.total_cost)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </main>
  );
}
