import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import { useAuth } from '@/contexts/AuthContext';
import ContentCalendar from '@/pages/ContentCalendar';
import { supabase } from '@/integrations/supabase/client';

// Shared mutable "database" state the supabase mock reads from.
// Projects live in the content_calendar_projects table (localStorage is only
// a one-time legacy migration source), so tests seed dbState.projectRows.
const dbState = vi.hoisted(() => ({
  projectRows: [] as any[],
  insertedProjectRows: [] as any[],
}));

// Builds a chainable, awaitable supabase query stub: every intermediate step
// (select/eq/order/limit/...) returns the chain, awaiting it anywhere resolves
// to { data: rows(), error: null } — matching how the component chains queries
// (e.g. select('*').order(...), select(...).eq(...).eq(...).order(...).limit(...)).
const makeChain = (rows: () => any[], onInsert?: (rows: any[]) => void) => {
  const chain: any = {};
  const resolve = () => Promise.resolve({ data: rows(), error: null });
  for (const method of ['select', 'eq', 'order', 'limit', 'update', 'delete']) {
    chain[method] = vi.fn(() => chain);
  }
  chain.insert = vi.fn((inserted: any) => {
    onInsert?.(Array.isArray(inserted) ? inserted : [inserted]);
    return chain;
  });
  chain.single = vi.fn(() => Promise.resolve({ data: rows()[0] ?? null, error: null }));
  chain.maybeSingle = vi.fn(() => Promise.resolve({ data: rows()[0] ?? null, error: null }));
  chain.then = (onFulfilled: any, onRejected: any) => resolve().then(onFulfilled, onRejected);
  return chain;
};

// Mock dependencies
vi.mock('@/contexts/AuthContext');
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
    from: vi.fn((table: string) => {
      if (table === 'content_calendar_projects') {
        // select() sees rows inserted earlier in the same flow (migration path)
        return makeChain(
          () => [...dbState.projectRows, ...dbState.insertedProjectRows],
          (rows) => dbState.insertedProjectRows.push(...rows),
        );
      }
      // content_calendars, knowledge_bases, and anything else: empty tables
      return makeChain(() => []);
    }),
  },
}));

// The generate flow attaches auth headers before invoking the edge function
vi.mock('@/lib/functionAuth', () => ({
  getFunctionAuthHeaders: vi.fn(() => Promise.resolve({ Authorization: 'Bearer test-token' })),
}));

// Mock child components
vi.mock('@/components/content-calendar/ProjectModal', () => ({
  ProjectModal: ({ isOpen, onClose }: any) =>
    isOpen ? <div data-testid="project-modal">Project Modal Mock<button onClick={onClose}>Close</button></div> : null,
}));

vi.mock('@/components/content-calendar/ProjectSelector', () => ({
  ProjectSelector: ({ projects, onSelectProject }: any) => (
    <div data-testid="project-selector">
      {projects.map((p: any) => (
        <button key={p.id} onClick={() => onSelectProject(p)}>
          {p.projectName}
        </button>
      ))}
    </div>
  ),
}));

vi.mock('@/components/content-calendar/CalendarDisplay', () => ({
  CalendarDisplay: () => <div data-testid="calendar-display">Calendar Display Mock</div>,
}));

vi.mock('@/components/content-calendar/NewsFetcher', () => ({
  NewsFetcher: ({ onArticlesFetched }: any) => (
    <div data-testid="news-fetcher">
      <button onClick={() => onArticlesFetched([{ id: '1', title: 'Test Article' }])}>
        Fetch News
      </button>
    </div>
  ),
}));

vi.mock('@/components/content-calendar/ArticleSelector', () => ({
  ArticleSelector: () => <div data-testid="article-selector">Article Selector Mock</div>,
}));

vi.mock('@/components/content-calendar/ConnectedAccountsManager', () => ({
  ConnectedAccountsManager: () => <div data-testid="accounts-manager">Accounts Manager Mock</div>,
}));

vi.mock('@/components/content-calendar/SchedulingModal', () => ({
  SchedulingModal: ({ isOpen }: any) =>
    isOpen ? <div data-testid="scheduling-modal">Scheduling Modal Mock</div> : null,
}));

vi.mock('@/components/content-calendar/ScheduledPostsView', () => ({
  ScheduledPostsView: () => <div data-testid="scheduled-posts">Scheduled Posts Mock</div>,
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock('@/lib/late-api', () => ({
  getOrCreateProfile: vi.fn(() => Promise.resolve('profile-123')),
  ConnectedAccount: {},
}));

// A content_calendar_projects row as stored in the DB (snake_case), the shape
// rowToProject() in ContentCalendar.tsx maps from.
const makeDbProjectRow = (overrides: Record<string, any> = {}) => ({
  id: 'project-1',
  project_name: 'Test Project',
  business_name: 'Test Business',
  industry: 'Tech',
  target_audience: 'Developers',
  main_offering: 'Software',
  unique_value: 'Fast',
  brand_voice: 'Professional',
  primary_goal: 'Awareness',
  knowledge_base: null,
  platform: 'Instagram',
  late_profile_id: null,
  auto_schedule_enabled: false,
  use_queue: false,
  brand_voice_id: null,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const mockCalendarData = {
  calendar: {
    businessName: 'Test Business',
    weekRange: 'Nov 1-7, 2024',
    days: [
      {
        day: 'Monday',
        angle: 'Test Angle',
        caption: 'Test caption',
        visualConcept: 'Test visual',
        hashtags: [],
        cta: 'Test CTA',
      },
    ],
    strategyNotes: {
      contentMix: 'Test',
      keyThemes: 'Test',
      conversionPath: 'Test',
    },
  },
};

describe('ContentCalendar', () =>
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

  // Renders the page with one project seeded in the DB and waits for it to load.
  const renderWithProject = async (rowOverrides: Record<string, any> = {}) =>
  {
    dbState.projectRows = [makeDbProjectRow(rowOverrides)];

    render(
      <TestWrapper>
        <ContentCalendar />
      </TestWrapper>
    );

    return await screen.findByText('Test Project');
  };

  beforeEach(() =>
  {
    vi.clearAllMocks();
    localStorage.clear();
    dbState.projectRows = [];
    dbState.insertedProjectRows = [];
    // Suppress console.log in tests to reduce noise
    vi.spyOn(console, 'log').mockImplementation(() => { });
    vi.spyOn(console, 'error').mockImplementation(() => { });

    vi.mocked(useAuth).mockReturnValue({
      user: mockUser,
    } as any);
  });

  afterEach(() =>
  {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders the main header and description', () =>
  {
    render(
      <TestWrapper>
        <ContentCalendar />
      </TestWrapper>
    );

    expect(screen.getByText('7-Day Content Calendar Generator')).toBeInTheDocument();
    expect(screen.getByText(/Create AI-powered social media content calendars/i)).toBeInTheDocument();
  });

  it('shows empty state when no projects exist', async () =>
  {
    render(
      <TestWrapper>
        <ContentCalendar />
      </TestWrapper>
    );

    expect(await screen.findByText('No saved projects yet')).toBeInTheDocument();
    expect(screen.getByText('Create your first business profile to get started')).toBeInTheDocument();
    expect(screen.getByText('Create Your First Project')).toBeInTheDocument();
  });

  it('shows the embedded onboarding guide and hides v1 chrome in embedded mode', async () =>
  {
    render(
      <TestWrapper>
        <ContentCalendar embedded />
      </TestWrapper>
    );

    // Embedded (v2) empty state is the 3-step onboarding guide.
    expect(await screen.findByText('Create your first content calendar')).toBeInTheDocument();
    expect(screen.getByText(/Add your profile/i)).toBeInTheDocument();
    expect(screen.getByText(/Edit & schedule/i)).toBeInTheDocument();
    expect(screen.getByText('Create Your First Project')).toBeInTheDocument();

    // v1-only chrome/copy must NOT render inside the v2 shell.
    expect(screen.queryByText('7-Day Content Calendar Generator')).not.toBeInTheDocument();
    expect(screen.queryByText('No saved projects yet')).not.toBeInTheDocument();
  });

  it('opens project modal when clicking create project button', async () =>
  {
    render(
      <TestWrapper>
        <ContentCalendar />
      </TestWrapper>
    );

    const createButton = await screen.findByText('Create Your First Project');
    fireEvent.click(createButton);

    expect(screen.getByTestId('project-modal')).toBeInTheDocument();
  });

  it('loads projects from the database on mount', async () =>
  {
    await renderWithProject();

    expect(screen.getByText('Select a Project')).toBeInTheDocument();
    expect(screen.getByTestId('project-selector')).toBeInTheDocument();
  });

  it('migrates legacy localStorage projects into the database', async () =>
  {
    const legacyProject = {
      id: 'legacy-1',
      projectName: 'Test Project',
      businessName: 'Test Business',
      industry: 'Tech',
      targetAudience: 'Developers',
      mainOffering: 'Software',
      uniqueValue: 'Fast',
      brandVoice: 'Professional',
      primaryGoal: 'Awareness',
      platform: 'Instagram',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem('revven_content_calendar_projects', JSON.stringify([legacyProject]));

    render(
      <TestWrapper>
        <ContentCalendar />
      </TestWrapper>
    );

    // The migrated project is inserted into the DB, the legacy key is removed,
    // and the reloaded project list renders.
    await screen.findByText('Select a Project');
    expect(dbState.insertedProjectRows).toEqual([
      expect.objectContaining({
        project_name: 'Test Project',
        business_name: 'Test Business',
        user_id: 'user-123',
      }),
    ]);
    await waitFor(() =>
    {
      expect(localStorage.getItem('revven_content_calendar_projects')).toBeNull();
    });
  });

  it('displays project details when a project is selected', async () =>
  {
    const projectButton = await renderWithProject();
    fireEvent.click(projectButton);

    expect(screen.getByText('Test Business')).toBeInTheDocument();
    expect(screen.getByText('Instagram')).toBeInTheDocument();
    expect(screen.getByText('Professional')).toBeInTheDocument();
    expect(screen.getByText('Awareness')).toBeInTheDocument();
  });

  it('shows generate calendar button when project is selected', async () =>
  {
    const projectButton = await renderWithProject();
    fireEvent.click(projectButton);

    expect(screen.getByText(/Generate Calendar/i)).toBeInTheDocument();
  });

  it('calls supabase function when generating calendar', async () =>
  {
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: mockCalendarData,
      error: null,
    });

    const projectButton = await renderWithProject();
    fireEvent.click(projectButton);

    const generateButton = screen.getByText(/Generate Calendar/i);
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(supabase.functions.invoke).toHaveBeenCalledWith(
        'generate-content-calendar',
        expect.objectContaining({
          body: expect.objectContaining({
            project: expect.objectContaining({
              projectName: 'Test Project',
            }),
          }),
        })
      );
    });
  });

  it('displays calendar after successful generation', async () =>
  {
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: mockCalendarData,
      error: null,
    });

    const projectButton = await renderWithProject();
    fireEvent.click(projectButton);

    const generateButton = screen.getByText(/Generate Calendar/i);
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(screen.getByTestId('calendar-display')).toBeInTheDocument();
    }, { timeout: 5000 });
  });

  it('shows connected accounts manager when project has lateProfileId', async () =>
  {
    const projectButton = await renderWithProject({ late_profile_id: 'late-profile-123' });
    fireEvent.click(projectButton);

    expect(screen.getByTestId('accounts-manager')).toBeInTheDocument();
  });

  it('shows article selector when news articles are fetched', async () =>
  {
    const projectButton = await renderWithProject();
    fireEvent.click(projectButton);

    const fetchButton = screen.getByText('Fetch News');
    fireEvent.click(fetchButton);

    expect(screen.getByTestId('article-selector')).toBeInTheDocument();
  });

  it('shows save calendar button after calendar is generated', async () =>
  {
    vi.mocked(supabase.functions.invoke).mockResolvedValue({
      data: mockCalendarData,
      error: null,
    });

    const projectButton = await renderWithProject();
    fireEvent.click(projectButton);

    const generateButton = screen.getByText(/Generate Calendar/i);
    fireEvent.click(generateButton);

    await waitFor(() =>
    {
      expect(screen.getByText('Save Calendar')).toBeInTheDocument();
    }, { timeout: 5000 });
  });
});
