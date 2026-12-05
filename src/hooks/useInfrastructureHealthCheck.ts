import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface BucketInfo {
  id: string;
  name: string;
  public: boolean;
}

interface HealthCheckResult {
  status: 'healthy' | 'issues_found';
  timestamp: string;
  checks: {
    storage_buckets: {
      status: 'pass' | 'fail';
      total: number;
      required: number;
      missing: string[];
      buckets: BucketInfo[];
    };
    infrastructure_function: {
      status: 'pass' | 'fail';
      data: unknown;
      error?: string;
    };
  };
  recommendations: string[];
}

export function useInfrastructureHealthCheck() {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<HealthCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runHealthCheck = async () => {
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const { data, error: invokeError } = await supabase.functions.invoke('admin-health-check');

      if (invokeError) {
        throw new Error(invokeError.message);
      }

      if (data.error) {
        throw new Error(data.error);
      }

      setResult(data as HealthCheckResult);

      if (data.status === 'healthy') {
        toast.success('Infrastructure health check passed');
      } else {
        toast.warning('Infrastructure issues detected', {
          description: `${data.recommendations?.length || 0} recommendation(s)`
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      toast.error('Health check failed', { description: message });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    runHealthCheck,
    isLoading,
    result,
    error
  };
}
