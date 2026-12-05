import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Navigation } from '@/components/Navigation';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock the AuthContext
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'test-user-id', email: 'test@example.com' },
    signOut: vi.fn(),
  }),
}));

// Mock the supabase client
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          single: () => Promise.resolve({ data: null }),
        }),
      }),
    }),
  },
}));

describe('Navigation Component', () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  const renderNavigation = () => {
    return render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Navigation />
        </BrowserRouter>
      </QueryClientProvider>
    );
  };

  beforeEach(() => {
    queryClient.clear();
  });

  it('should render without crashing', () => {
    renderNavigation();
    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('should render the logo', () => {
    renderNavigation();
    const logo = screen.getByAltText('Revven Logo');
    expect(logo).toBeInTheDocument();
  });

  it('should render the Prompter link', () => {
    renderNavigation();
    expect(screen.getByText('Prompter')).toBeInTheDocument();
  });

  it('should render the Library link', () => {
    renderNavigation();
    expect(screen.getByText('Library')).toBeInTheDocument();
  });

  it('should render the Community link', () => {
    renderNavigation();
    expect(screen.getByText('Community')).toBeInTheDocument();
  });

  it('should render the Free AI Event link', () => {
    renderNavigation();
    expect(screen.getByText('Free AI Event')).toBeInTheDocument();
  });
});
