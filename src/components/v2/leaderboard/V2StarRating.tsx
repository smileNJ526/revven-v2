import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface V2StarRatingProps {
  rating: number;
  maxRating?: number;
  size?: "sm" | "md" | "lg";
}

/**
 * v2-tokenized star rating (parity with src/components/StarRating.tsx logic,
 * full/half/three-quarter/empty stars) but using v2 semantic tokens only —
 * filled stars map to `primary`, empty to `muted-foreground`.
 */
export function V2StarRating({
  rating,
  maxRating = 5,
  size = "md",
}: V2StarRatingProps) {
  const sizeClasses = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  } as const;

  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.25 && rating % 1 < 0.75;
  const hasThreeQuarterStar = rating % 1 >= 0.75;

  const stars = [];
  for (let i = 0; i < maxRating; i++) {
    if (i < fullStars) {
      stars.push(
        <Star
          key={i}
          className={cn(sizeClasses[size], "fill-primary text-primary")}
          aria-hidden
        />,
      );
    } else if (i === fullStars && (hasHalfStar || hasThreeQuarterStar)) {
      stars.push(
        <div key={i} className="relative inline-block">
          <Star
            className={cn(sizeClasses[size], "text-muted-foreground")}
            aria-hidden
          />
          <div
            className="absolute left-0 top-0 overflow-hidden"
            style={{ width: hasThreeQuarterStar ? "75%" : "50%" }}
          >
            <Star
              className={cn(sizeClasses[size], "fill-primary text-primary")}
              aria-hidden
            />
          </div>
        </div>,
      );
    } else {
      stars.push(
        <Star
          key={i}
          className={cn(sizeClasses[size], "text-muted-foreground")}
          aria-hidden
        />,
      );
    }
  }

  return (
    <div
      className="flex items-center gap-0.5"
      role="img"
      aria-label={`Rated ${rating.toFixed(1)} out of ${maxRating}`}
    >
      {stars}
    </div>
  );
}
