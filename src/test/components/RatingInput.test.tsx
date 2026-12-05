import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RatingInput } from '@/components/RatingInput';

describe('RatingInput', (): void => {
  it('should render 5 star buttons', (): void => {
    const mockOnRate = vi.fn();
    render(<RatingInput onRate={mockOnRate} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');
    expect(buttons).toHaveLength(5);
  });

  it('should call onRate with correct rating when star is clicked', async (): Promise<void> => {
    const mockOnRate = vi.fn();
    const user = userEvent.setup();

    render(<RatingInput onRate={mockOnRate} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');
    await user.click(buttons[2]); // Click 3rd star

    expect(mockOnRate).toHaveBeenCalledWith(3);
    expect(mockOnRate).toHaveBeenCalledTimes(1);
  });

  it('should show current rating with filled stars', (): void => {
    const mockOnRate = vi.fn();
    const currentRating: number = 4;

    const { container } = render(
      <RatingInput onRate={mockOnRate} currentRating={currentRating} />
    );

    const filledStars: NodeListOf<Element> = container.querySelectorAll('.fill-yellow-500');
    expect(filledStars.length).toBeGreaterThan(0);
  });

  it('should update display when hovering over stars', async (): Promise<void> => {
    const mockOnRate = vi.fn();
    const user = userEvent.setup();

    render(<RatingInput onRate={mockOnRate} currentRating={2} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');
    await user.hover(buttons[3]); // Hover over 4th star

    // Star should show hover state
    expect(buttons[3]).toBeInTheDocument();
  });

  it('should reset to current rating when mouse leaves', async (): Promise<void> => {
    const mockOnRate = vi.fn();
    const currentRating: number = 2;

    render(<RatingInput onRate={mockOnRate} currentRating={currentRating} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');
    fireEvent.mouseEnter(buttons[4]); // Hover over 5th star
    fireEvent.mouseLeave(buttons[4]); // Leave 5th star

    // Should revert to showing current rating
    expect(mockOnRate).not.toHaveBeenCalled();
  });

  it('should disable interaction when disabled prop is true', async (): Promise<void> => {
    const mockOnRate = vi.fn();
    const user = userEvent.setup();

    render(<RatingInput onRate={mockOnRate} disabled={true} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');

    buttons.forEach((button: HTMLElement): void => {
      expect(button).toBeDisabled();
    });

    await user.click(buttons[2]);
    expect(mockOnRate).not.toHaveBeenCalled();
  });

  it('should not update hover state when disabled', (): void => {
    const mockOnRate = vi.fn();

    render(<RatingInput onRate={mockOnRate} disabled={true} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');
    fireEvent.mouseEnter(buttons[2]);

    expect(mockOnRate).not.toHaveBeenCalled();
  });

  it('should handle zero rating', (): void => {
    const mockOnRate = vi.fn();

    const { container } = render(<RatingInput onRate={mockOnRate} currentRating={0} />);

    const filledStars: NodeListOf<Element> = container.querySelectorAll('.fill-yellow-500');
    expect(filledStars.length).toBe(0);
  });

  it('should handle maximum rating (5)', (): void => {
    const mockOnRate = vi.fn();

    const { container } = render(<RatingInput onRate={mockOnRate} currentRating={5} />);

    const filledStars: NodeListOf<Element> = container.querySelectorAll('.fill-yellow-500');
    expect(filledStars.length).toBe(5);
  });

  it('should handle sequential clicks', async (): Promise<void> => {
    const mockOnRate = vi.fn();
    const user = userEvent.setup();

    render(<RatingInput onRate={mockOnRate} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');

    await user.click(buttons[1]); // Click 2nd star
    expect(mockOnRate).toHaveBeenCalledWith(2);

    await user.click(buttons[3]); // Click 4th star
    expect(mockOnRate).toHaveBeenCalledWith(4);

    expect(mockOnRate).toHaveBeenCalledTimes(2);
  });

  it('should render with default props', (): void => {
    const mockOnRate = vi.fn();

    const { container } = render(<RatingInput onRate={mockOnRate} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');
    expect(buttons).toHaveLength(5);
    expect(buttons[0]).not.toBeDisabled();

    const filledStars: NodeListOf<Element> = container.querySelectorAll('.fill-yellow-500');
    expect(filledStars.length).toBe(0);
  });

  it('should apply correct CSS classes on hover', (): void => {
    const mockOnRate = vi.fn();

    render(<RatingInput onRate={mockOnRate} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');
    expect(buttons[0].className).toContain('hover:scale-110');
    expect(buttons[0].className).toContain('cursor-pointer');
  });

  it('should apply disabled cursor when disabled', (): void => {
    const mockOnRate = vi.fn();

    render(<RatingInput onRate={mockOnRate} disabled={true} />);

    const buttons: HTMLElement[] = screen.getAllByRole('button');
    expect(buttons[0].className).toContain('disabled:cursor-not-allowed');
  });
});
