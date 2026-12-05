import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DollarSign, TrendingUp, Users, Zap, Activity, Database } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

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

export default function AdminUsageAnalytics() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [topUsers, setTopUsers] = useState<UserUsage[]>([]);
  const [features, setFeatures] = useState<FeatureUsage[]>([]);
  const [models, setModels] = useState<ModelUsage[]>([]);
  const [timeRange, setTimeRange] = useState<'today' | 'week' | 'month' | 'all'>('month');
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/');
      return;
    }
    
    // Check if user is admin
    const checkAdmin = async () => {
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .single();
      
      if (!data) {
        navigate('/');
        return;
      }
      
      setIsAdmin(true);
      fetchAnalytics();
    };
    
    checkAdmin();
  }, [user, navigate, timeRange]);

  const fetchAnalytics = async () => {
    setLoading(true);
    
    try {
      const dateFilter = getDateFilter();
      
      // Overall stats
      const { data: allLogs } = await supabase
        .from('usage_logs')
        .select('estimated_cost_usd, total_tokens, created_at');
      
      if (allLogs) {
        const totalCost = allLogs.reduce((sum, log) => sum + (log.estimated_cost_usd || 0), 0);
        const totalTokens = allLogs.reduce((sum, log) => sum + (log.total_tokens || 0), 0);
        
        const today = new Date().toISOString().split('T')[0];
        const todayCost = allLogs
          .filter(log => log.created_at?.startsWith(today))
          .reduce((sum, log) => sum + (log.estimated_cost_usd || 0), 0);
        
        const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
        const thisMonthCost = allLogs
          .filter(log => log.created_at && log.created_at >= monthStart)
          .reduce((sum, log) => sum + (log.estimated_cost_usd || 0), 0);
        
        setStats({
          totalCalls: allLogs.length,
          totalTokens,
          totalCost,
          todayCost,
          thisMonthCost
        });
      }
      
      // Top users by cost
      const { data: usersData } = await supabase
        .from('usage_logs')
        .select('user_id, estimated_cost_usd, total_tokens')
        .gte('created_at', dateFilter);
      
      if (usersData) {
        const userMap = new Map<string, UserUsage>();
        
        usersData.forEach(log => {
          const userId = log.user_id;
          if (!userMap.has(userId)) {
            userMap.set(userId, {
              user_id: userId,
              email: 'Loading...',
              total_cost: 0,
              total_tokens: 0,
              api_calls: 0
            });
          }
          
          const user = userMap.get(userId)!;
          user.total_cost += log.estimated_cost_usd || 0;
          user.total_tokens += log.total_tokens || 0;
          user.api_calls += 1;
        });
        
        // Fetch emails for all users
        const userIds = Array.from(userMap.keys());
        if (userIds.length > 0) {
          const { data: profilesData } = await supabase
            .from('profiles')
            .select('id, email')
            .in('id', userIds);
          
          if (profilesData) {
            profilesData.forEach(profile => {
              const user = userMap.get(profile.id);
              if (user) {
                user.email = profile.email || 'Unknown';
              }
            });
          }
        }
        
        const sortedUsers = Array.from(userMap.values())
          .sort((a, b) => b.total_cost - a.total_cost);
        
        setTopUsers(sortedUsers);
      }
      
      // Feature breakdown
      const { data: featuresData } = await supabase
        .from('usage_logs')
        .select('feature_type, estimated_cost_usd')
        .gte('created_at', dateFilter);
      
      if (featuresData) {
        const featureMap = new Map<string, FeatureUsage>();
        
        featuresData.forEach(log => {
          const feature = log.feature_type;
          if (!featureMap.has(feature)) {
            featureMap.set(feature, {
              feature_type: feature,
              calls: 0,
              total_cost: 0,
              avg_cost_per_call: 0
            });
          }
          
          const f = featureMap.get(feature)!;
          f.calls += 1;
          f.total_cost += log.estimated_cost_usd || 0;
        });
        
        const sortedFeatures = Array.from(featureMap.values())
          .map(f => ({ ...f, avg_cost_per_call: f.total_cost / f.calls }))
          .sort((a, b) => b.total_cost - a.total_cost);
        
        setFeatures(sortedFeatures);
      }
      
      // Model usage
      const { data: modelsData } = await supabase
        .from('usage_logs')
        .select('model_used, estimated_cost_usd, total_tokens')
        .gte('created_at', dateFilter);
      
      if (modelsData) {
        const modelMap = new Map<string, ModelUsage>();
        
        modelsData.forEach(log => {
          const model = log.model_used || 'unknown';
          if (!modelMap.has(model)) {
            modelMap.set(model, {
              model_used: model,
              calls: 0,
              total_cost: 0,
              total_tokens: 0
            });
          }
          
          const m = modelMap.get(model)!;
          m.calls += 1;
          m.total_cost += log.estimated_cost_usd || 0;
          m.total_tokens += log.total_tokens || 0;
        });
        
        const sortedModels = Array.from(modelMap.values())
          .sort((a, b) => b.total_cost - a.total_cost);
        
        setModels(sortedModels);
      }
      
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDateFilter = () => {
    const now = new Date();
    switch (timeRange) {
      case 'today':
        return now.toISOString().split('T')[0];
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return weekAgo.toISOString();
      case 'month':
        const monthAgo = new Date(now.getFullYear(), now.getMonth(), 1);
        return monthAgo.toISOString();
      case 'all':
      default:
        return '2020-01-01';
    }
  };

  const formatCost = (cost: number) => `$${cost.toFixed(4)}`;
  const formatTokens = (tokens: number) => `${(tokens / 1000).toFixed(1)}k`;

  if (loading) {
    return (
      <div className="container mx-auto p-8 space-y-8">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-8 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">AI Usage Analytics</h1>
          <p className="text-muted-foreground">Monitor AI costs and usage across your platform</p>
        </div>
        
        <div className="flex gap-4">
          <Select value={timeRange} onValueChange={(v: any) => setTimeRange(v)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="week">Last 7 Days</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
            </SelectContent>
          </Select>
          
          <Button onClick={fetchAnalytics} variant="outline">
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Cost</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCost(stats?.totalCost || 0)}</div>
            <p className="text-xs text-muted-foreground">All time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCost(stats?.thisMonthCost || 0)}</div>
            <p className="text-xs text-muted-foreground">Current billing period</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCost(stats?.todayCost || 0)}</div>
            <p className="text-xs text-muted-foreground">Last 24 hours</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tokens</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatTokens(stats?.totalTokens || 0)}</div>
            <p className="text-xs text-muted-foreground">{stats?.totalCalls || 0} API calls</p>
          </CardContent>
        </Card>
      </div>

      {/* Top Users */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            All Users by Cost ({topUsers.length})
          </CardTitle>
          <CardDescription>All users sorted by AI resource consumption (highest to lowest)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-[600px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead className="text-right">API Calls</TableHead>
                  <TableHead className="text-right">Tokens</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topUsers.map((user) => (
                  <TableRow key={user.user_id}>
                    <TableCell className="font-medium">{user.email}</TableCell>
                    <TableCell className="text-right">{user.api_calls}</TableCell>
                    <TableCell className="text-right">{formatTokens(user.total_tokens)}</TableCell>
                    <TableCell className="text-right font-mono">{formatCost(user.total_cost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Feature Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Feature Breakdown
            </CardTitle>
            <CardDescription>Cost per feature type</CardDescription>
          </CardHeader>
          <CardContent>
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
                      <Badge variant="secondary">{feature.feature_type}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{feature.calls}</TableCell>
                    <TableCell className="text-right font-mono">{formatCost(feature.total_cost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Model Usage */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Model Usage
            </CardTitle>
            <CardDescription>Cost per AI model</CardDescription>
          </CardHeader>
          <CardContent>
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
                    <TableCell className="text-right">{model.calls}</TableCell>
                    <TableCell className="text-right font-mono">{formatCost(model.total_cost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}