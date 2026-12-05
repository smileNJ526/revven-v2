/**
 * @file v2-owned test utilities: strict-typed render helpers and fixtures.
 * @layer test
 *
 * Allowed imports: @/v2/* (same layer or below), @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Do NOT reuse v1's `src/test/mocks/supabase.ts` — it is loosely typed and
 * fails the strict type-checked lint; v2 tests mock exactly one layer down
 * instead (see the testing policy in ARCHITECTURE.md).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import type { Session, User } from "@/shared/auth";
import type { ProfileSummary } from "@/v2/features/profile/api";

/**
 * The value shape returned by the shared `useAuth()` hook, for building
 * mock return values in tests without importing v1's context internals.
 */
export interface AuthStateFixture {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

/** Builds a minimal-but-valid Supabase {@link User} for tests. */
export function makeUser(overrides: Partial<User> = {}): User {
  const base: User = {
    id: "test-user-id",
    aud: "authenticated",
    email: "tester@example.com",
    created_at: "2026-01-01T00:00:00.000Z",
    app_metadata: {},
    user_metadata: {},
  };
  return { ...base, ...overrides };
}

/** Builds a signed-in (by default) auth state for mocking `@/shared/auth`. */
export function makeAuthState(overrides: Partial<AuthStateFixture> = {}): AuthStateFixture {
  return {
    user: makeUser(),
    session: null,
    loading: false,
    signOut: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

/** Builds a complete {@link ProfileSummary} row for tests. */
export function makeProfile(overrides: Partial<ProfileSummary> = {}): ProfileSummary {
  return {
    id: "test-user-id",
    email: "tester@example.com",
    display_name: "Test User",
    avatar_url: null,
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

/** QueryClient tuned for tests: no retries, no cache persistence between tests. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
      mutations: { retry: false },
    },
  });
}

export interface RenderWithProvidersOptions {
  /** Initial URL for the MemoryRouter. @defaultValue "/" */
  route?: string;
  /** Bring your own QueryClient (e.g. to inspect the cache). */
  queryClient?: QueryClient;
}

/**
 * Renders `ui` inside the providers v2 code assumes at runtime
 * (QueryClientProvider + a router). Returns RTL's result plus the
 * QueryClient for cache assertions.
 */
export function renderWithProviders(
  ui: ReactElement,
  { route = "/", queryClient = createTestQueryClient() }: RenderWithProvidersOptions = {},
): RenderResult & { queryClient: QueryClient } {
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}
