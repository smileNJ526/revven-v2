import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import App from '@/App';

// Mock all the page components
vi.mock('@/pages/Landing', () => ({ default: (): JSX.Element => <div>Landing</div> }));
vi.mock('@/pages/Dashboard', () => ({ default: (): JSX.Element => <div>Dashboard</div> }));
vi.mock('@/pages/SharedVSL', () => ({ default: (): JSX.Element => <div>SharedVSL</div> }));

// Mock contexts
vi.mock('@/contexts/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }): JSX.Element => <div>{children}</div>,
  useAuth: (): { user: null; loading: false; session: null; signOut: () => Promise<void> } => ({
    user: null,
    loading: false,
    session: null,
    signOut: async (): Promise<void> => {},
  }),
}));

vi.mock('@/contexts/WorkspaceContext', () => ({
  WorkspaceProvider: ({ children }: { children: React.ReactNode }): JSX.Element => <div>{children}</div>,
  useWorkspace: (): {
    currentWorkspace: null;
    workspaces: [];
    setCurrentWorkspace: () => void;
    refreshWorkspaces: () => Promise<void>;
    isLoading: false;
  } => ({
    currentWorkspace: null,
    workspaces: [],
    setCurrentWorkspace: (): void => {},
    refreshWorkspaces: async (): Promise<void> => {},
    isLoading: false,
  }),
}));

describe('App Component', (): void => {
  it('should render without crashing', (): void => {
    const result: RenderResult = render(<App />);
    expect(result.container).toBeDefined();
  });

  it('should render with providers', (): void => {
    const { container }: RenderResult = render(<App />);
    expect(container.querySelector('div')).toBeInTheDocument();
  });
});
