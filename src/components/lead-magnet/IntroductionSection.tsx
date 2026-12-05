import { Card } from "@/components/ui/card";
import { Lightbulb, AlertCircle, Target } from "lucide-react";

interface IntroductionProps {
  intro: {
    hook: string;
    problem: string;
    solution_preview: string;
  };
}

export function IntroductionSection({ intro }: IntroductionProps) {
  return (
    <Card className="p-8 bg-gradient-to-br from-background to-muted">
      <h2 className="text-3xl font-bold mb-6 text-foreground">Introduction</h2>
      
      <div className="space-y-6">
        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Lightbulb className="w-5 h-5 text-primary" />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-lg mb-2 text-foreground">The Opportunity</h3>
            <p className="text-muted-foreground leading-relaxed">{intro.hook}</p>
          </div>
        </div>
        
        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-destructive" />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-lg mb-2 text-foreground">The Challenge</h3>
            <p className="text-muted-foreground leading-relaxed">{intro.problem}</p>
          </div>
        </div>
        
        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
              <Target className="w-5 h-5 text-accent" />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-lg mb-2 text-foreground">The Solution</h3>
            <p className="text-muted-foreground leading-relaxed">{intro.solution_preview}</p>
          </div>
        </div>
      </div>
    </Card>
  );
}
