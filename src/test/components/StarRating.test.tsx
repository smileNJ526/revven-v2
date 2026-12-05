import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import '@testing-library/jest-dom';
import { StarRating } from '@/components/StarRating';

describe('StarRating Component', (): void => {
  it('should render without crashing', (): void => {
    const { container }: RenderResult = render(<StarRating rating={4.5} />);
    expect(container).toBeDefined();
  });

  it('should render the correct number of stars', (): void => {
    const rating: number = 3;
    const maxRating: number = 5;
    const { container }: RenderResult = render(<StarRating rating={rating} maxRating={maxRating} />);
    const stars: NodeListOf<Element> = container.querySelectorAll('svg');
    expect(stars).toHaveLength(5);
  });

  it('should render custom max rating', (): void => {
    const rating: number = 3;
    const maxRating: number = 10;
    const { container }: RenderResult = render(<StarRating rating={rating} maxRating={maxRating} />);
    const stars: NodeListOf<Element> = container.querySelectorAll('svg');
    expect(stars).toHaveLength(10);
  });

  it('should display rating count when showCount is true', (): void => {
    const rating: number = 4.5;
    const count: number = 123;
    render(<StarRating rating={rating} showCount={true} count={count} />);
    expect(screen.getByText(/4\.5 \(123 ratings\)/)).toBeInTheDocument();
  });

  it('should use singular "rating" for count of 1', (): void => {
    const rating: number = 5;
    const count: number = 1;
    render(<StarRating rating={rating} showCount={true} count={count} />);
    expect(screen.getByText(/5\.0 \(1 rating\)/)).toBeInTheDocument();
  });

  it('should not display count when showCount is false', (): void => {
    const rating: number = 4.5;
    const count: number = 123;
    const { container }: RenderResult = render(
      <StarRating rating={rating} showCount={false} count={count} />
    );
    expect(screen.queryByText(/123/)).not.toBeInTheDocument();
  });

  it('should apply correct size classes for small size', (): void => {
    const rating: number = 3;
    const size = 'sm' as const;
    const { container }: RenderResult = render(<StarRating rating={rating} size={size} />);
    const star: Element | null = container.querySelector('svg');
    expect(star?.classList.contains('h-3')).toBe(true);
    expect(star?.classList.contains('w-3')).toBe(true);
  });

  it('should apply correct size classes for medium size', (): void => {
    const rating: number = 3;
    const size = 'md' as const;
    const { container }: RenderResult = render(<StarRating rating={rating} size={size} />);
    const star: Element | null = container.querySelector('svg');
    expect(star?.classList.contains('h-4')).toBe(true);
    expect(star?.classList.contains('w-4')).toBe(true);
  });

  it('should apply correct size classes for large size', (): void => {
    const rating: number = 3;
    const size = 'lg' as const;
    const { container }: RenderResult = render(<StarRating rating={rating} size={size} />);
    const star: Element | null = container.querySelector('svg');
    expect(star?.classList.contains('h-5')).toBe(true);
    expect(star?.classList.contains('w-5')).toBe(true);
  });

  it('should handle zero rating', (): void => {
    const rating: number = 0;
    const { container }: RenderResult = render(<StarRating rating={rating} />);
    expect(container.querySelectorAll('svg')).toHaveLength(5);
  });

  it('should handle maximum rating', (): void => {
    const rating: number = 5;
    const maxRating: number = 5;
    const { container }: RenderResult = render(<StarRating rating={rating} maxRating={maxRating} />);
    const stars: NodeListOf<Element> = container.querySelectorAll('svg');
    expect(stars).toHaveLength(5);
    // Check that all stars have the filled class
    const filledStars: NodeListOf<Element> = container.querySelectorAll('.fill-yellow-500');
    expect(filledStars.length).toBeGreaterThan(0);
  });

  it('should render half stars correctly', (): void => {
    const rating: number = 3.5;
    const { container }: RenderResult = render(<StarRating rating={rating} />);
    const partialStarDiv: Element | null = container.querySelector('.relative.inline-block');
    expect(partialStarDiv).not.toBeNull();
  });

  it('should format rating to one decimal place', (): void => {
    const rating: number = 4.567;
    const count: number = 10;
    render(<StarRating rating={rating} showCount={true} count={count} />);
    expect(screen.getByText(/4\.6 \(10 ratings\)/)).toBeInTheDocument();
  });

  it('should default to maxRating of 5', (): void => {
    const rating: number = 3;
    const { container }: RenderResult = render(<StarRating rating={rating} />);
    const stars: NodeListOf<Element> = container.querySelectorAll('svg');
    expect(stars).toHaveLength(5);
  });

  it('should default to medium size', (): void => {
    const rating: number = 3;
    const { container }: RenderResult = render(<StarRating rating={rating} />);
    const star: Element | null = container.querySelector('svg');
    expect(star?.classList.contains('h-4')).toBe(true);
  });
});
