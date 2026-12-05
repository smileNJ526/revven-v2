import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getNextQueueSlot,
  connectPlatform,
  getConnectedAccounts,
  schedulePost,
  configureQueueSlots,
  cancelScheduledPost,
} from '@/lib/late-api';

// Mock the supabase client
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
  },
}));

describe('late-api utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getNextQueueSlot', () => {
    it('should return next hour as ISO string', async () => {
      const result = await getNextQueueSlot('test-profile-id');

      expect(result).toBeDefined();
      expect(result.nextSlot).toBeDefined();

      // Check that it's a valid ISO date string
      const date = new Date(result.nextSlot);
      expect(date.toString()).not.toBe('Invalid Date');

      // Check that it's in the future
      expect(date.getTime()).toBeGreaterThan(Date.now());
    });

    it('should return time with zeroed minutes, seconds, and milliseconds', async () => {
      const result = await getNextQueueSlot('test-profile-id');
      const date = new Date(result.nextSlot);

      expect(date.getMinutes()).toBe(0);
      expect(date.getSeconds()).toBe(0);
      expect(date.getMilliseconds()).toBe(0);
    });
  });

  describe('connectPlatform', () => {
    it('should call the edge function with correct parameters', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      vi.mocked(supabase.functions.invoke).mockResolvedValue({
        data: { authUrl: 'https://example.com/oauth' },
        error: null,
      } as any);

      const result = await connectPlatform('twitter', 'test-profile-id');

      expect(supabase.functions.invoke).toHaveBeenCalledWith('late-connect-account', {
        body: expect.objectContaining({
          platform: 'twitter',
          profileId: 'test-profile-id',
        }),
      });

      expect(result).toEqual({ authUrl: 'https://example.com/oauth' });
    });

    it('should throw error when no authUrl is returned', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      vi.mocked(supabase.functions.invoke).mockResolvedValue({
        data: {},
        error: null,
      } as any);

      await expect(connectPlatform('twitter', 'test-profile-id')).rejects.toThrow(
        'Invalid response from connection service'
      );
    });

    it('should handle BYOK error for Twitter', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      vi.mocked(supabase.functions.invoke).mockResolvedValue({
        data: null,
        error: { message: 'non-2xx status code' },
      } as any);

      await expect(connectPlatform('twitter', 'test-profile-id')).rejects.toThrow(
        'X (Twitter) requires you to configure your own API credentials (BYOK)'
      );
    });
  });

  describe('getConnectedAccounts', () => {
    it('should return connected accounts', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const mockAccounts = [
        { platform: 'twitter', accountId: '123', username: 'test', isActive: true },
      ];

      vi.mocked(supabase.functions.invoke).mockResolvedValue({
        data: { accounts: mockAccounts },
        error: null,
      } as any);

      const result = await getConnectedAccounts('test-profile-id');

      expect(supabase.functions.invoke).toHaveBeenCalledWith('late-get-accounts', {
        body: { profileId: 'test-profile-id' },
      });

      expect(result).toEqual(mockAccounts);
    });

    it('should return empty array when no accounts', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      vi.mocked(supabase.functions.invoke).mockResolvedValue({
        data: {},
        error: null,
      } as any);

      const result = await getConnectedAccounts('test-profile-id');
      expect(result).toEqual([]);
    });
  });

  describe('schedulePost', () => {
    it('should schedule a post successfully', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      const mockPost = { _id: 'post-123' };
      vi.mocked(supabase.functions.invoke).mockResolvedValue({
        data: { post: mockPost },
        error: null,
      } as any);

      const postData = {
        caption: 'Test post',
        scheduledTime: '2025-01-01T12:00:00Z',
        timezone: 'UTC',
        platforms: [{ platform: 'twitter', accountId: '123' }],
      };

      const result = await schedulePost(postData);

      expect(supabase.functions.invoke).toHaveBeenCalledWith('late-schedule-post', {
        body: expect.objectContaining({
          content: 'Test post',
          scheduledFor: '2025-01-01T12:00:00Z',
          timezone: 'UTC',
          platforms: [{ platform: 'twitter', accountId: '123' }],
          publishNow: false,
        }),
      });

      expect(result).toEqual({ post: mockPost });
    });
  });

  describe('configureQueueSlots', () => {
    it('should throw not implemented error', async () => {
      await expect(
        configureQueueSlots('test-profile-id', [], 'UTC')
      ).rejects.toThrow('Queue configuration not yet implemented');
    });
  });

  describe('cancelScheduledPost', () => {
    it('should cancel a post successfully', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      vi.mocked(supabase.functions.invoke).mockResolvedValue({
        data: {},
        error: null,
      } as any);

      await cancelScheduledPost('post-123');

      expect(supabase.functions.invoke).toHaveBeenCalledWith('late-cancel-post', {
        body: { postId: 'post-123' },
      });
    });

    it('should throw when API returns error', async () => {
      const { supabase } = await import('@/integrations/supabase/client');
      vi.mocked(supabase.functions.invoke).mockResolvedValue({
        data: { error: 'Post not found' },
        error: null,
      } as any);

      await expect(cancelScheduledPost('post-123')).rejects.toThrow('Post not found');
    });
  });
});
