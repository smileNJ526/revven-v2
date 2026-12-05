import { Progress } from "@/components/ui/progress";

/**
 * Small labelled score bar used in the v2 tracked-email detail view.
 * Pure presentation on v2 tokens (no raw colors).
 */
export function V2EmailScoreBar({
  label,
  score,
  max = 100,
}: {
  label: string;
  score: number;
  max?: number;
}) {
  const pct = max > 0 ? Math.round((score / max) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground">
          {score}/{max}
        </span>
      </div>
      <Progress value={pct} className="h-2" />
    </div>
  );
}
