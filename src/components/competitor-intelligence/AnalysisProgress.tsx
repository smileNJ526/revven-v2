import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

interface AnalysisStep {
  id: string;
  label: string;
  status: 'pending' | 'processing' | 'complete' | 'error';
  message?: string;
}

interface AnalysisProgressProps {
  emailId: string;
  onComplete?: () => void;
}

export function AnalysisProgress({ emailId, onComplete }: AnalysisProgressProps) {
  const [steps, setSteps] = useState<AnalysisStep[]>([
    { id: 'email', label: 'Analyzing email copy', status: 'processing' },
    { id: 'offer', label: 'Tracking offer details', status: 'pending' },
    { id: 'landing', label: 'Scraping landing page', status: 'pending' },
    { id: 'complete', label: 'Finalizing analysis', status: 'pending' },
  ]);

  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Simulate progress updates
    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 5;
      });
    }, 500);

    // Simulate step updates
    const stepTimeout1 = setTimeout(() => {
      updateStep('email', 'complete');
      updateStep('offer', 'processing');
    }, 3000);

    const stepTimeout2 = setTimeout(() => {
      updateStep('offer', 'complete');
      updateStep('landing', 'processing');
    }, 6000);

    const stepTimeout3 = setTimeout(() => {
      updateStep('landing', 'complete');
      updateStep('complete', 'processing');
    }, 12000);

    const stepTimeout4 = setTimeout(() => {
      updateStep('complete', 'complete');
      onComplete?.();
    }, 15000);

    return () => {
      clearInterval(progressInterval);
      clearTimeout(stepTimeout1);
      clearTimeout(stepTimeout2);
      clearTimeout(stepTimeout3);
      clearTimeout(stepTimeout4);
    };
  }, [emailId, onComplete]);

  const updateStep = (stepId: string, status: AnalysisStep['status'], message?: string) => {
    setSteps(prev => prev.map(step => 
      step.id === stepId ? { ...step, status, message } : step
    ));
  };

  const getStepIcon = (status: AnalysisStep['status']) => {
    switch (status) {
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin text-primary" />;
      case 'complete':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-destructive" />;
      default:
        return <div className="h-4 w-4 rounded-full border-2 border-muted" />;
    }
  };

  return (
    <Card className="p-6">
      <div className="space-y-6">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-lg font-semibold">Analyzing Email...</h3>
            <span className="text-sm text-muted-foreground">{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <div className="space-y-4">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-start gap-3">
              <div className="mt-0.5">
                {getStepIcon(step.status)}
              </div>
              <div className="flex-1">
                <p className={`text-sm font-medium ${
                  step.status === 'complete' ? 'text-muted-foreground' : ''
                }`}>
                  {step.label}
                </p>
                {step.message && (
                  <p className="text-xs text-muted-foreground mt-1">{step.message}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground text-center pt-4 border-t">
          This may take up to 30 seconds. Please don't close this page.
        </p>
      </div>
    </Card>
  );
}
