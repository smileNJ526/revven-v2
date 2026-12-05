import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface TestResult {
  name: string;
  status: 'pass' | 'fail' | 'warning';
  message: string;
  details?: unknown;
}

interface RegressionTestResult {
  status: 'pass' | 'warning' | 'fail';
  timestamp: string;
  duration_ms: number;
  summary: {
    total: number;
    passed: number;
    warnings: number;
    failed: number;
  };
  results: TestResult[];
  recommendations: string[];
}

export function useRegressionTest() {
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<RegressionTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runTests = async () => {
    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const { data, error: invokeError } = await supabase.functions.invoke('regression-test');

      if (invokeError) {
        throw new Error(invokeError.message);
      }

      if (data.error) {
        throw new Error(data.error);
      }

      setResult(data as RegressionTestResult);

      const { passed, warnings, failed } = data.summary;

      if (data.status === 'pass') {
        toast.success(`All ${passed} tests passed`, {
          description: `Completed in ${data.duration_ms}ms`
        });
      } else if (data.status === 'warning') {
        toast.warning(`${passed} passed, ${warnings} warnings`, {
          description: 'Review warnings in the test results'
        });
      } else {
        toast.error(`${failed} tests failed`, {
          description: `${passed} passed, ${warnings} warnings`
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      toast.error('Regression test failed', { description: message });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    runTests,
    isLoading,
    result,
    error
  };
}
