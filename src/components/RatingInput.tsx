import { Star } from "lucide-react";
import { useState } from "react";

interface RatingInputProps {
  onRate: (rating: number) => void;
  currentRating?: number;
  disabled?: boolean;
}

export const RatingInput = ({ onRate, currentRating = 0, disabled = false }: RatingInputProps) => {
  const [hoveredRating, setHoveredRating] = useState(0);
  const displayRating = hoveredRating || currentRating;

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          disabled={disabled}
          onMouseEnter={() => !disabled && setHoveredRating(rating)}
          onMouseLeave={() => setHoveredRating(0)}
          onClick={() => !disabled && onRate(rating)}
          className="transition-all hover:scale-110 disabled:cursor-not-allowed cursor-pointer"
        >
          <Star
            className={`h-6 w-6 transition-colors pointer-events-none ${
              rating <= displayRating
                ? "fill-yellow-500 text-yellow-500"
                : "text-muted-foreground hover:text-yellow-400"
            }`}
          />
        </button>
      ))}
    </div>
  );
};
