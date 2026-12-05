import { vi } from 'vitest';
import type { User, Session, AuthChangeEvent, Subscription } from '@supabase/supabase-js';

export interface MockAuthResponse {
  data: {
    user: User | null;
    session: Session | null;
  };
  error: Error | null;
}

export interface MockAuthStateCallback {
  (event: AuthChangeEvent, session: Session | null): void;
}

export const createMockUser = (overrides?: Partial<User>): User => ({
  id: '123e4567-e89b-12d3-a456-426614174000',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'test@example.com',
  email_confirmed_at: '2024-01-01T00:00:00Z',
  phone: '',
  confirmed_at: '2024-01-01T00:00:00Z',
  last_sign_in_at: '2024-01-01T00:00:00Z',
  app_metadata: {},
  user_metadata: {},
  identities: [],
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  is_anonymous: false,
  ...overrides,
});

export const createMockSession = (overrides?: Partial<Session>): Session => ({
  access_token: 'mock_access_token',
  refresh_token: 'mock_refresh_token',
  expires_in: 3600,
  expires_at: Date.now() / 1000 + 3600,
  token_type: 'bearer',
  user: createMockUser(),
  ...overrides,
});

export const createMockSupabaseClient = () => {
  const authStateCallbacks: MockAuthStateCallback[] = [];

  const mockAuth = {
    getSession: vi.fn<() => Promise<MockAuthResponse>>().mockResolvedValue({
      data: {
        user: null,
        session: null,
      },
      error: null,
    }),
    onAuthStateChange: vi.fn((callback: MockAuthStateCallback) => {
      authStateCallbacks.push(callback);
      return {
        data: {
          subscription: {
            id: 'mock-subscription-id',
            unsubscribe: vi.fn(),
            callback,
          } as unknown as Subscription,
        },
      };
    }),
    signOut: vi.fn<() => Promise<{ error: Error | null }>>().mockResolvedValue({ error: null }),
    signInWithPassword: vi.fn<() => Promise<MockAuthResponse>>().mockResolvedValue({
      data: {
        user: createMockUser(),
        session: createMockSession(),
      },
      error: null,
    }),
    signUp: vi.fn<() => Promise<MockAuthResponse>>().mockResolvedValue({
      data: {
        user: createMockUser(),
        session: createMockSession(),
      },
      error: null,
    }),
  };

  const mockFrom = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    then: vi.fn(),
  });

  return {
    auth: mockAuth,
    from: mockFrom,
    triggerAuthStateChange: (event: AuthChangeEvent, session: Session | null): void => {
      authStateCallbacks.forEach((callback) => callback(event, session));
    },
  };
};

export type MockSupabaseClient = ReturnType<typeof createMockSupabaseClient>;
