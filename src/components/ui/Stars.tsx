import { Star } from "lucide-react";

interface StarsProps {
  rating: number;
  size?: number;
  className?: string;
}

/**
 * Shared five-star readout. Product cards, the review list and the PDP header
 * all render the same glyph pair, so it lives here rather than being
 * re-implemented per surface.
 */
export function Stars({ rating, size = 14, className }: StarsProps) {
  return (
    <span className={`inline-flex ${className ?? ""}`} aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          size={size}
          className={index < Math.round(rating) ? "fill-brand-gold text-brand-gold" : "text-gray-300"}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}
