import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LogoGenerator from '@/pages/LogoGenerator';
import { supabase } from '@/integrations/supabase/client';

// Mock dependencies
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
  },
}));

vi.mock('sonner', () => ({
  toast: {
    loading: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('react-router', async () =>
{
  const actual = await vi.importActual('react-router');
  return {
    ...actual,
    useNavigate: vi.fn(() => vi.fn()),
  };
});

describe('LogoGenerator', () =>
{
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const TestWrapper = ({ children }: { children: React.ReactNode }) => (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </BrowserRouter>
  );

  // Helper function to select from dropdown
  const selectOption = async (triggerText: string, optionText: string) =>
  {
    const trigger = screen.getByText(triggerText);
    fireEvent.click(trigger);

    await waitFor(() =>
    {
      const option = screen.getByText(optionText);
      fireEvent.click(option);
    });
  };

  const originalConsoleError = console.error;

  beforeEach(() =>
  {
    vi.clearAllMocks();
    queryClient.clear();
    console.error = vi.fn();
  });

  afterEach(() =>
  {
    console.error = originalConsoleError;
  });

  it('renders the logo generator form correctly', () =>
  {
    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    expect(screen.getByText('Ultimate Logo Generator')).toBeInTheDocument();
    expect(screen.getByText('Create stunning, professional logos with advanced AI')).toBeInTheDocument();
    expect(screen.getByLabelText(/Company Name/i)).toBeInTheDocument();
    expect(screen.getByText('Generate Logo')).toBeInTheDocument();
  });

  it('shows validation error when required fields are missing', async () =>
  {
    const { toast } = await import('sonner');

    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    const generateButton = screen.getByText('Generate Logo');
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(toast.error).toHaveBeenCalledWith('Please fill in company name, industry, and style');
    });
  });

  it('updates company name input correctly', () =>
  {
    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    const input = screen.getByLabelText(/Company Name/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Acme Corp' } });

    expect(input.value).toBe('Acme Corp');
  });

  it('updates tagline input correctly', () =>
  {
    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    const input = screen.getByLabelText(/Tagline/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Innovation at its best' } });

    expect(input.value).toBe('Innovation at its best');
  });

  it('shows AI color picker toggle by default', () =>
  {
    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    expect(screen.getByText('Let AI Pick Colors For Me')).toBeInTheDocument();
  });

  it('generates logo successfully with valid inputs', async () =>
  {
    const mockLogoData = {
      logos: [
        { png: 'https://example.com/logo.png', svg: 'https://example.com/logo.svg' }
      ]
    };

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: mockLogoData,
      error: null,
    });

    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    // Fill in required fields
    const companyInput = screen.getByLabelText(/Company Name/i);
    fireEvent.change(companyInput, { target: { value: 'Acme Corp' } });

    // Select industry
    await selectOption('Select your industry', 'Technology');

    // Select style
    await selectOption('Select a style', 'Modern & Tech');

    // Click generate
    const generateButton = screen.getByText('Generate Logo');
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(supabase.functions.invoke).toHaveBeenCalledWith('generate-logo', {
        body: expect.objectContaining({
          companyName: 'Acme Corp',
          industry: 'Technology',
          style: 'modern',
        }),
      });
    });
  });

  it('shows loading state during logo generation', async () =>
  {
    vi.mocked(supabase.functions.invoke).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 1000))
    );

    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    // Fill required fields
    const companyInput = screen.getByLabelText(/Company Name/i);
    fireEvent.change(companyInput, { target: { value: 'Test Co' } });

    await selectOption('Select your industry', 'Technology');
    await selectOption('Select a style', 'Modern & Tech');

    const generateButton = screen.getByText('Generate Logo');
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(screen.getByText('Generating...')).toBeInTheDocument();
    });
  });

  it('handles logo generation error', async () =>
  {
    const { toast } = await import('sonner');

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: null,
      error: new Error('Generation failed'),
    });

    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    // Fill required fields
    const companyInput = screen.getByLabelText(/Company Name/i);
    fireEvent.change(companyInput, { target: { value: 'Test Co' } });

    await selectOption('Select your industry', 'Technology');
    await selectOption('Select a style', 'Modern & Tech');

    const generateButton = screen.getByText('Generate Logo');
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(toast.error).toHaveBeenCalled();
    });
  });

  it('displays generated logo after successful generation', async () =>
  {
    const mockLogoData = {
      logos: [
        { png: 'https://example.com/logo.png', svg: 'https://example.com/logo.svg' }
      ]
    };

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: mockLogoData,
      error: null,
    });

    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    // Fill and submit form
    const companyInput = screen.getByLabelText(/Company Name/i);
    fireEvent.change(companyInput, { target: { value: 'Test Co' } });

    await selectOption('Select your industry', 'Technology');
    await selectOption('Select a style', 'Modern & Tech');

    const generateButton = screen.getByText('Generate Logo');
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      const logo = screen.getByAltText('Generated logo 1');
      expect(logo).toBeInTheDocument();
      expect(logo).toHaveAttribute('src', 'https://example.com/logo.png');
    });
  });

  it('shows download buttons for generated logos', async () =>
  {
    const mockLogoData = {
      logos: [
        { png: 'https://example.com/logo.png', svg: 'https://example.com/logo.svg' }
      ]
    };

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: mockLogoData,
      error: null,
    });

    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    // Fill and submit form
    const companyInput = screen.getByLabelText(/Company Name/i);
    fireEvent.change(companyInput, { target: { value: 'Test Co' } });

    await selectOption('Select your industry', 'Technology');
    await selectOption('Select a style', 'Modern & Tech');

    const generateButton = screen.getByText('Generate Logo');
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      const pngButton = screen.getByRole('button', { name: /PNG/i });
      const svgButton = screen.getByRole('button', { name: /SVG/i });
      expect(pngButton).toBeInTheDocument();
      expect(svgButton).toBeInTheDocument();
    });
  });

  it('shows regenerate button for single logo', async () =>
  {
    const mockLogoData = {
      logos: [
        { png: 'https://example.com/logo.png', svg: null }
      ]
    };

    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: mockLogoData,
      error: null,
    });

    render(
      <TestWrapper>
        <LogoGenerator />
      </TestWrapper>
    );

    // Fill and submit form
    const companyInput = screen.getByLabelText(/Company Name/i);
    fireEvent.change(companyInput, { target: { value: 'Test Co' } });

    await selectOption('Select your industry', 'Technology');
    await selectOption('Select a style', 'Modern & Tech');

    const generateButton = screen.getByText('Generate Logo');
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(screen.getByText(/Regenerate/i)).toBeInTheDocument();
      expect(screen.getByText(/Edit in Creator/i)).toBeInTheDocument();
      expect(screen.getByText(/Create Complete Brand Kit/i)).toBeInTheDocument();
    });
  });

});