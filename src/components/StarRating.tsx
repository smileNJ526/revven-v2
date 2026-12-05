import { Star } from "lucide-react";

interface StarRatingProps {
  rating: number;
  maxRating?: number;
  showCount?: boolean;
  count?: number;
  size?: "sm" | "md" | "lg";
}

export const StarRating = ({ 
  rating, 
  maxRating = 5, 
  showCount = false, 
  count = 0,
  size = "md" 
}: StarRatingProps) => {
  const sizeClasses = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5"
  };

  const renderStars = () => {
    const stars = [];
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.25 && rating % 1 < 0.75;
    const hasThreeQuarterStar = rating % 1 >= 0.75;

    for (let i = 0; i < maxRating; i++) {
      if (i < fullStars) {
        // Full star
        stars.push(
          <Star 
            key={i} 
            className={`${sizeClasses[size]} fill-yellow-500 text-yellow-500`}
          />
        );
      } else if (i === fullStars && (hasHalfStar || hasThreeQuarterStar)) {
        // Half or three-quarter star
        stars.push(
          <div key={i} className="relative inline-block">
            <Star className={`${sizeClasses[size]} text-muted-foreground`} />
            <div 
              className="absolute top-0 left-0 overflow-hidden" 
              style={{ width: hasThreeQuarterStar ? '75%' : '50%' }}
            >
              <Star className={`${sizeClasses[size]} fill-yellow-500 text-yellow-500`} />
            </div>
          </div>
        );
      } else {
        // Empty star
        stars.push(
          <Star 
            key={i} 
            className={`${sizeClasses[size]} text-muted-foreground`}
          />
        );
      }
    }
    return stars;
  };

  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center gap-0.5">
        {renderStars()}
      </div>
      {showCount && (
        <span className="text-sm text-muted-foreground ml-1">
          {rating.toFixed(1)} ({count} {count === 1 ? 'rating' : 'ratings'})
        </span>
      )}
    </div>
  );
};
