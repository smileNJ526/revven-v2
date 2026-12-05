import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import { toast } from 'sonner';
import BookCoverGenerator from '@/pages/BookCoverGenerator';
import { supabase } from '@/integrations/supabase/client';

// Mock dependencies
vi.mock('sonner');
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
  },
}));

vi.mock('@/lib/image-utils', () => ({
  downloadImage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('react-router', async () =>
{
  const actual = await vi.importActual('react-router');
  return {
    ...actual,
    useNavigate: vi.fn(() => vi.fn()),
    useParams: vi.fn(() => ({})),
  };
});

// Mock shadcn/ui components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, className }: any) => (
    <button onClick={onClick} disabled={disabled} className={className}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, className }: any) => (
    <input
      id={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={className}
    />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id, rows, className }: any) => (
    <textarea
      id={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      className={className}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select-wrapper" data-value={value}>
      {children}
    </div>
  ),
  SelectTrigger: ({ children, id }: any) => (
    <div id={id} data-testid="select-trigger">{children}</div>
  ),
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ value, children }: any) => (
    <div data-value={value}>{children}</div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardContent: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h2>{children}</h2>,
}));

describe('BookCoverGenerator', () =>
{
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
    vi.spyOn(console, 'error').mockImplementation(() => { });
  });

  afterEach(() =>
  {
    cleanup();
  });

  it('shows empty preview state initially', () =>
  {
    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    expect(screen.getByText('Fill in the details and click Generate')).toBeInTheDocument();
  });

  it('disables generate button when title is empty', () =>
  {
    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const generateButton = screen.getByText('Generate Book Cover');
    expect(generateButton).toBeDisabled();
  });

  it('enables generate button when title is provided', () =>
  {
    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const generateButton = screen.getByText('Generate Book Cover');

    fireEvent.change(titleInput, { target: { value: 'My Awesome Book' } });

    expect(generateButton).not.toBeDisabled();
  });

  it('updates form fields correctly', () =>
  {
    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const authorInput = screen.getByPlaceholderText('Your name or pen name');
    const detailsTextarea = screen.getByPlaceholderText(/Describe specific elements/i);

    fireEvent.change(titleInput, { target: { value: 'Test Book' } });
    fireEvent.change(authorInput, { target: { value: 'John Doe' } });
    fireEvent.change(detailsTextarea, { target: { value: 'Dark and moody' } });

    expect(titleInput).toHaveValue('Test Book');
    expect(authorInput).toHaveValue('John Doe');
    expect(detailsTextarea).toHaveValue('Dark and moody');
  });

  it('successfully generates book cover', async () =>
  {
    const mockImageUrl = 'https://example.com/cover.png';

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: { imageUrl: mockImageUrl },
      error: null,
    });

    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const generateButton = screen.getByText('Generate Book Cover');

    fireEvent.change(titleInput, { target: { value: 'Amazing Novel' } });
    fireEvent.click(generateButton);

    expect(screen.getByText('Generating Cover...')).toBeInTheDocument();

    await waitFor(() =>
    {
      expect(supabase.functions.invoke).toHaveBeenCalledWith('generate-book-cover', {
        body: {
          title: 'Amazing Novel',
          author: '',
          genre: 'General Fiction',
          style: 'Modern and Professional',
          additionalDetails: '',
        },
      });
    });

    await waitFor(() =>
    {
      expect(toast.success).toHaveBeenCalledWith('Book cover generated successfully!');
    });

    await waitFor(() =>
    {
      const image = screen.getByAltText('Book cover for Amazing Novel');
      expect(image).toBeInTheDocument();
      expect(image).toHaveAttribute('src', mockImageUrl);
    });
  });

  it('handles API error correctly', async () =>
  {
    const mockError = new Error('API Error');

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: null,
      error: mockError,
    });

    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const generateButton = screen.getByText('Generate Book Cover');

    fireEvent.change(titleInput, { target: { value: 'Test Book' } });
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(toast.error).toHaveBeenCalled();
    });

    expect(screen.queryByAltText(/Book cover for/i)).not.toBeInTheDocument();
  });

  it('handles data error from edge function', async () =>
  {
    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: { error: 'Generation failed' },
      error: null,
    });

    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const generateButton = screen.getByText('Generate Book Cover');

    fireEvent.change(titleInput, { target: { value: 'Test Book' } });
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(toast.error).toHaveBeenCalledWith('Generation failed');
    });
  });

  it('handles missing imageUrl in response', async () =>
  {
    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: {},
      error: null,
    });

    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const generateButton = screen.getByText('Generate Book Cover');

    fireEvent.change(titleInput, { target: { value: 'Test Book' } });
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(toast.error).toHaveBeenCalledWith('No image was generated');
    });
  });

  it('shows download button after image generation', async () =>
  {
    const mockImageUrl = 'https://example.com/cover.png';

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: { imageUrl: mockImageUrl },
      error: null,
    });

    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const generateButton = screen.getByText('Generate Book Cover');

    fireEvent.change(titleInput, { target: { value: 'Test Book' } });
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(screen.getByText('PNG')).toBeInTheDocument();
    });
  });

  it('triggers download when download button is clicked', async () =>
  {
    const mockImageUrl = 'https://example.com/cover.png';
    const { downloadImage } = await import('@/lib/image-utils');

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: { imageUrl: mockImageUrl },
      error: null,
    });

    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const generateButton = screen.getByText('Generate Book Cover');

    fireEvent.change(titleInput, { target: { value: 'My Book' } });
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(screen.getByText('PNG')).toBeInTheDocument();
    });

    const downloadButton = screen.getByText('PNG');
    fireEvent.click(downloadButton);

    await waitFor(() =>
    {
      expect(downloadImage).toHaveBeenCalledWith(mockImageUrl, 'My_Book_cover', 'png');
      expect(toast.success).toHaveBeenCalledWith('Cover downloaded as PNG!');
    });
  });


  it('renders tips section', () =>
  {
    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    expect(screen.getByText('Tips for Great Book Covers')).toBeInTheDocument();
    expect(screen.getByText('Title & Typography')).toBeInTheDocument();
    expect(screen.getByText('Genre Appropriate')).toBeInTheDocument();
    expect(screen.getByText('Stand Out')).toBeInTheDocument();
    expect(screen.getByText('Professional Quality')).toBeInTheDocument();
  });

  it('trims whitespace from inputs before submission', async () =>
  {
    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: { imageUrl: 'https://example.com/cover.png' },
      error: null,
    });

    render(
      <TestWrapper>
        <BookCoverGenerator />
      </TestWrapper>
    );

    const titleInput = screen.getByPlaceholderText('Enter your book title');
    const authorInput = screen.getByPlaceholderText('Your name or pen name');
    const detailsTextarea = screen.getByPlaceholderText(/Describe specific elements/i);
    const generateButton = screen.getByText('Generate Book Cover');

    fireEvent.change(titleInput, { target: { value: '  Spaced Title  ' } });
    fireEvent.change(authorInput, { target: { value: '  John Doe  ' } });
    fireEvent.change(detailsTextarea, { target: { value: '  Some details  ' } });
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(supabase.functions.invoke).toHaveBeenCalledWith('generate-book-cover', {
        body: {
          title: 'Spaced Title',
          author: 'John Doe',
          genre: 'General Fiction',
          style: 'Modern and Professional',
          additionalDetails: 'Some details',
        },
      });
    });
  });
});