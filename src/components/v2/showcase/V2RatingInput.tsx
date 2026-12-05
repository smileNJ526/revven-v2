import { Star } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

/**
 * v2-tokenized port of src/components/RatingInput.tsx.
 * Exact behavior parity: 1–5 clickable stars, hover preview, disabled state,
 * onRate(rating) callback. v1 used raw yellow palettes; this uses v2 tokens
 * (filled -> primary, empty -> muted-foreground). Keyboard operable via native
 * <button> elements with an accessible label per star.
 */
interface V2RatingInputProps {
  onRate: (rating: number) => void;
  currentRating?: number;
  disabled?: boolean;
}

export function V2RatingInput({
  onRate,
  currentRating = 0,
  disabled = false,
}: V2RatingInputProps) {
  const [hoveredRating, setHoveredRating] = useState(0);
  const displayRating = hoveredRating || currentRating;

  return (
    <div className="flex items-center gap-1" role="group" aria-label="Rate this prompt">
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          disabled={disabled}
          aria-label={`Rate ${rating} ${rating === 1 ? "star" : "stars"}`}
          aria-pressed={currentRating === rating}
          onMouseEnter={() => !disabled && setHoveredRating(rating)}
          onMouseLeave={() => setHoveredRating(0)}
          onFocus={() => !disabled && setHoveredRating(rating)}
          onBlur={() => setHoveredRating(0)}
          onClick={() => !disabled && onRate(rating)}
          className="cursor-pointer transition-all hover:scale-110 disabled:cursor-not-allowed"
        >
          <Star
            className={cn(
              "h-6 w-6 pointer-events-none transition-colors",
              rating <= displayRating
                ? "fill-primary text-primary"
                : "text-muted-foreground",
            )}
            aria-hidden
          />
        </button>
      ))}
    </div>
  );
}
