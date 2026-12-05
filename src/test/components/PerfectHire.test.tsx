import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import PerfectHire from '@/pages/PerfectHire';

// Mock the dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@tanstack/react-query');
vi.mock('react-router', async () =>
{
  const actual = await vi.importActual('react-router');
  return {
    ...actual,
    useNavigate: vi.fn(() => vi.fn()),
    useParams: vi.fn(() => ({})),
  };
});

// Mock the child components to simplify testing
vi.mock('@/components/Navigation', () => ({
  Navigation: () => <div>Navigation Mock</div>,
}));

vi.mock('@/components/perfect-hire/QuestionFlow', () => ({
  QuestionFlow: () => <div>QuestionFlow Mock</div>,
}));

vi.mock('@/components/perfect-hire/LoadingScreen', () => ({
  LoadingScreen: () => <div>LoadingScreen Mock</div>,
}));

vi.mock('@/components/perfect-hire/ResultsView', () => ({
  ResultsView: () => <div>ResultsView Mock</div>,
}));

describe('PerfectHire', () =>
{
  const mockUser = { id: 'user-123', email: 'test@example.com' };
  const TestWrapper = ({ children }: { children: React.ReactNode }) => (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      {children}
    </BrowserRouter>
  );

  beforeEach(() =>
  {
    vi.clearAllMocks();
  });

  it('shows Pro member message for non-elite users', () =>
  {
    // Mock auth
    vi.mocked(useAuth).mockReturnValue({
      user: mockUser,
    } as any);

    // Mock useQuery to return non-elite profile
    vi.mocked(useQuery).mockReturnValue({
      data: { is_elite: false, is_beast: false },
      isLoading: false,
      isError: false,
    } as any);

    render(
      <TestWrapper>
        <PerfectHire />
      </TestWrapper>
    );

    expect(screen.getByText(/Perfect Hire Generator is available for Pro members only/i)).toBeInTheDocument();
  });

  it('renders intake form for elite users', () =>
  {
    vi.mocked(useAuth).mockReturnValue({
      user: mockUser,
    } as any);

    // Mock profile query (first call)
    vi.mocked(useQuery).mockReturnValue({
      data: { is_elite: true, is_beast: false },
      isLoading: false,
      isError: false,
    } as any);

    render(
      <TestWrapper>
        <PerfectHire />
      </TestWrapper>
    );

    expect(screen.getByText('Perfect Hire Generator')).toBeInTheDocument();
    expect(screen.getByText('What do you need help with?')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Be as specific or vague as you want...')).toBeInTheDocument();
  });

  it('renders intake form for beast users', () =>
  {
    vi.mocked(useAuth).mockReturnValue({
      user: mockUser,
    } as any);

    vi.mocked(useQuery).mockReturnValue({
      data: { is_elite: false, is_beast: true },
      isLoading: false,
      isError: false,
    } as any);

    render(
      <TestWrapper>
        <PerfectHire />
      </TestWrapper>
    );

    expect(screen.getByText('Perfect Hire Generator')).toBeInTheDocument();
  });

  it('handles different useQuery calls correctly', () =>
  {
    vi.mocked(useAuth).mockReturnValue({
      user: mockUser,
    } as any);

    // Mock multiple useQuery calls
    vi.mocked(useQuery)
      .mockReturnValueOnce({
        // First call - profile query
        data: { is_elite: true, is_beast: false },
        isLoading: false,
        isError: false,
      } as any)
      .mockReturnValueOnce({
        // Second call - posting query
        data: null,
        isLoading: false,
        isError: false,
      } as any);

    render(
      <TestWrapper>
        <PerfectHire />
      </TestWrapper>
    );

    expect(screen.getByText('Perfect Hire Generator')).toBeInTheDocument();
  });

  it('disables button when description is too short', () =>
  {
    vi.mocked(useAuth).mockReturnValue({ user: mockUser } as any);
    vi.mocked(useQuery).mockReturnValue({
      data: { is_elite: true, is_beast: false },
      isLoading: false,
    } as any);

    render(
      <TestWrapper>
        <PerfectHire />
      </TestWrapper>
    );

    const textarea = screen.getByPlaceholderText('Be as specific or vague as you want...');
    const button = screen.getByText("Let's Figure This Out");

    // Initially button should be disabled (empty input)
    expect(button).toBeDisabled();

    // Type something short
    fireEvent.change(textarea, { target: { value: 'short' } });

    // Button should still be disabled
    expect(button).toBeDisabled();
  });
});