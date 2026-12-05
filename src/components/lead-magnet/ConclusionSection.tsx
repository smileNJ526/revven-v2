import { Card } from "@/components/ui/card";
import { CheckCircle2, ArrowRight, Sparkles } from "lucide-react";

interface ConclusionProps {
  conclusion: {
    summary: string;
    next_steps: string;
    cta: string;
  };
  brandingInfo: {
    businessName: string;
    additionalBranding: string;
  };
}

export function ConclusionSection({ conclusion, brandingInfo }: ConclusionProps) {
  return (
    <Card className="p-8 bg-gradient-to-br from-primary/5 to-accent/5 border-2">
      <h2 className="text-3xl font-bold mb-6 text-foreground">Conclusion</h2>
      
      <div className="space-y-6">
        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-primary" />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-lg mb-2 text-foreground">Key Takeaways</h3>
            <p className="text-muted-foreground leading-relaxed">{conclusion.summary}</p>
          </div>
        </div>
        
        <div className="flex gap-4">
          <div className="flex-shrink-0">
            <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
              <ArrowRight className="w-5 h-5 text-accent" />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-lg mb-2 text-foreground">Next Steps</h3>
            <p className="text-muted-foreground leading-relaxed">{conclusion.next_steps}</p>
          </div>
        </div>
        
        <div className="mt-8 p-6 bg-gradient-to-r from-primary to-accent rounded-lg">
          <div className="flex items-start gap-4">
            <Sparkles className="w-6 h-6 text-white flex-shrink-0 mt-1" />
            <div>
              <h3 className="font-bold text-lg mb-2 text-white">Ready for More?</h3>
              <p className="text-white/90 leading-relaxed mb-3">{conclusion.cta}</p>
              {brandingInfo.businessName && (
                <p className="text-white font-semibold">{brandingInfo.businessName}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
