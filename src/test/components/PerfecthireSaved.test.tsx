import { useAuth } from "@/contexts/AuthContext";
import PerfectHireSaved from "@/pages/PerfectHireSaved";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { formatDistanceToNow } from "date-fns";
import { BrowserRouter } from "react-router";
import { it, vi, describe, beforeEach, expect } from "vitest";

vi.mock("@/contexts/AuthContext");
vi.mock("@tanstack/react-query");
vi.mock("react-router", async () =>
{
  const actual = await vi.importActual("react-router");

  return {
    ...actual,
    useNavigate: vi.fn(() => vi.fn())
  }
});
vi.mock("@/components/ui/use-toast", () => ({
  toast: vi.fn(),
}));

describe(("PerfectHireSaved"), async () =>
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

  beforeEach(() => vi.clearAllMocks());

  it("shows loading state while fetching posts", async () =>
  {
    vi.mocked(useAuth).mockReturnValue({ user: mockUser } as any);
    vi.mocked(useQuery).mockReturnValue({
      data: [],
      isLoading: true
    } as any);

    const { container } = render(
      <TestWrapper>
        <PerfectHireSaved />
      </TestWrapper>
    );

    const loader = container.querySelector(".animate-spin");
    expect(loader).toBeTruthy();
  });

  it("shows empty state when no postings found", async () =>
  {
    vi.mocked(useAuth).mockReturnValue({ user: mockUser } as any);
    vi.mocked(useQuery).mockReturnValue({
      data: []
    } as any);

    render(
      <TestWrapper>
        <PerfectHireSaved />
      </TestWrapper>
    );

    const info = screen.getByText("No hire packages yet");

    expect(info).toBeInTheDocument();
  });

  it("render cards of post", async () =>
  {
    vi.mocked(useAuth).mockReturnValue({ user: mockUser } as any);
    vi.mocked(useQuery).mockReturnValue({
      data: [
        {
          id: "post-1",
          generated_content: JSON.stringify({
            jobPosting: "### Role: Senior Frontend Developer at Acme Corp\nLocation: Remote\n..."
          }),
          created_at: "2025-10-01T12:00:00Z",
          initial_description: "We're looking for a skilled frontend developer to join our team and build amazing UIs.",
          budget_range: "100-200"
        }
      ]
    } as any);

    render(
      <TestWrapper>
        <PerfectHireSaved />
      </TestWrapper>
    );

    const card = screen.getByText((content, element) =>
    {
      const createdDate = formatDistanceToNow(new Date("2025-10-01T12:00:00Z"), {
        addSuffix: true,
      });
      const createdText = `Created ${createdDate}`;

      return element?.textContent?.startsWith(createdText);
    });

    expect(card).toBeInTheDocument();
  });

  it("shows delete confirmation modal", async () =>
  {
    vi.mocked(useAuth).mockReturnValue({ user: mockUser } as any);
    vi.mocked(useQuery).mockReturnValue({
      data: [
        {
          id: "post-1",
          generated_content: JSON.stringify({
            jobPosting: "### Role: Senior Frontend Developer at Acme Corp\nLocation: Remote\n..."
          }),
          created_at: "2025-10-01T12:00:00Z",
          initial_description: "We're looking for a skilled frontend developer to join our team and build amazing UIs.",
          budget_range: "100-200"
        }
      ]
    } as any);

    render(
      <TestWrapper>
        <PerfectHireSaved />
      </TestWrapper>
    );

    const deleteButtons = screen.getAllByLabelText("Delete package");
    const deleteButton = deleteButtons[0];

    expect(deleteButton).toBeDefined();

    fireEvent.click(deleteButton);

    const deleteConfirmationMessage = screen.getByText("Are you sure you want to delete this hire package? This action cannot be undone.");
    expect(deleteConfirmationMessage).toBeInTheDocument();
  });

  it("should delete posting when delete button is clicked", async () =>
  {
    const mockMutate = vi.fn();

    vi.mocked(useAuth).mockReturnValue({ user: mockUser } as any);
    vi.mocked(useQuery).mockReturnValue({
      data: [
        {
          id: "post-1",
          generated_content: JSON.stringify({
            jobPosting: "### Role: Senior Frontend Developer at Acme Corp\nLocation: Remote\n..."
          }),
          created_at: "2025-10-01T12:00:00Z",
          initial_description: "We're looking for a skilled frontend developer to join our team and build amazing UIs.",
          budget_range: "100-200"
        }
      ]
    } as any);

    vi.mocked(useMutation).mockReturnValue({
      mutate: mockMutate,
      mutateAsync: vi.fn(),
      isLoading: false,
      isError: false,
      isSuccess: false,
      data: undefined,
      error: null,
    } as any);

    render(
      <TestWrapper>
        <PerfectHireSaved />
      </TestWrapper>
    );

    const deleteButtons = screen.getAllByLabelText("Delete package");
    fireEvent.click(deleteButtons[0]);

    const confirmButton = screen.getByRole("button", { name: /delete/i });
    fireEvent.click(confirmButton);

    await waitFor(() =>
    {
      expect(mockMutate).toHaveBeenCalledWith("post-1");
    });
  });
});