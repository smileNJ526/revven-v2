// Late API Integration via Edge Functions (server-side API key)
import { supabase } from "@/integrations/supabase/client";

export interface LateApiConfig {
  profileId?: string;
}

export interface ConnectedAccount {
  platform: string;
  accountId: string;
  username: string;
  isActive: boolean;
}

export interface SchedulePostData {
  caption: string;
  scheduledTime: string; // ISO format
  timezone: string;
  platforms: { platform: string; accountId: string }[];
  mediaUrls?: string[]; // Optional image/video URLs
  publishNow?: boolean; // Post immediately instead of scheduling
  subreddit?: string; // Reddit subreddit name (without r/ prefix)
}

export interface QueueSlot {
  dayOfWeek: number;
  time: string;
}

// Connect a platform account via OAuth
export const connectPlatform = async (
  platform: string,
  profileId: string
): Promise<{ authUrl: string }> => {
  const redirectUrl = `${window.location.origin}/oauth-success`;
  
  const { data, error } = await supabase.functions.invoke('late-connect-account', {
    body: { platform, profileId, redirectUrl },
  });

  console.log('Connect response:', { data, error });

  // Handle errors - Supabase throws FunctionsHttpError for non-2xx without response body
  if (error) {
    console.log('Error details:', error);
    // For Twitter, if we get a non-2xx error, it's likely BYOK requirement
    if (platform.toLowerCase() === 'twitter' && error.message?.includes('non-2xx status code')) {
      const byokError = new Error('X (Twitter) requires you to configure your own API credentials (BYOK)');
      (byokError as any).requiresByok = true;
      throw byokError;
    }
    throw error;
  }

  // Check data response for BYOK (for other platforms that might return it in 2xx)
  if (data?.requiresByok || data?.error?.includes('BYOK')) {
    console.log('BYOK detected in data');
    const byokError = new Error(data.error || 'This platform requires BYOK');
    (byokError as any).requiresByok = true;
    throw byokError;
  }
  
  // Ensure we have authUrl for successful connections
  if (!data?.authUrl) {
    throw new Error('Invalid response from connection service');
  }
  
  return data;
};

// Get connected accounts
export const getConnectedAccounts = async (
  profileId: string,
  registerNewForPlatform?: string
): Promise<ConnectedAccount[]> => {
  const body: any = { profileId };
  if (registerNewForPlatform) {
    body.registerNewForPlatform = registerNewForPlatform;
  }

  const { data, error } = await supabase.functions.invoke('late-get-accounts', {
    body,
  });

  if (error) throw error;
  
  console.log('Connected accounts from API:', data.accounts);
  
  return data.accounts || [];
};

// Schedule a post
export const schedulePost = async (
  postData: SchedulePostData
): Promise<{ post: { _id: string } }> => {
  const { data, error } = await supabase.functions.invoke('late-schedule-post', {
    body: {
      content: postData.caption,
      scheduledFor: postData.scheduledTime,
      timezone: postData.timezone,
      platforms: postData.platforms,
      mediaUrls: postData.mediaUrls,
      publishNow: postData.publishNow || false,
      subreddit: postData.subreddit,
    },
  });

  if (error) {
    // Try to extract the real error from the response body
    let realMessage = error.message;
    try {
      if (error?.context && typeof error.context.json === 'function') {
        const body = await error.context.json();
        if (body?.error) realMessage = body.error;
      }
    } catch {
      // Couldn't parse — use original message
    }
    throw new Error(realMessage);
  }
  return data;
};

// Get next available queue slot (placeholder - Late API might not support this yet)
export const getNextQueueSlot = async (
  profileId: string
): Promise<{ nextSlot: string }> => {
  // For now, return next hour
  const nextHour = new Date();
  nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
  return { nextSlot: nextHour.toISOString() };
};

// Get scheduled posts
export const getScheduledPosts = async (
  startDate: string,
  endDate: string,
  profileId?: string
): Promise<any[]> => {
  const { data, error } = await supabase.functions.invoke('late-get-scheduled-posts', {
    body: { startDate, endDate, profileId },
  });

  if (error) throw error;
  return data.posts || [];
};

// Get or create profile for current user
export const getOrCreateProfile = async (
  businessName: string,
  accessToken: string
): Promise<string> => {
  if (!accessToken) {
    throw new Error('You must be logged in to enable scheduling. Please try logging out and back in.');
  }

  const attemptProfileCreation = async (token: string) => {
    const { data, error } = await supabase.functions.invoke('late-get-profile', {
      body: { businessName },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (error) {
      console.error('Profile creation error:', error);
      let realMessage = 'Failed to create scheduling profile';
      try {
        if (error?.context && typeof error.context.json === 'function') {
          const body = await error.context.json();
          if (body?.error) realMessage = body.error;
        }
      } catch {
        // Couldn't parse response body
      }
      throw new Error(realMessage);
    }

    return data.profileId;
  };

  // First attempt with provided token
  try {
    return await attemptProfileCreation(accessToken);
  } catch (firstError: any) {
    console.warn('First profile attempt failed, refreshing session and retrying...', firstError.message);
    
    // Refresh session and retry once
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const freshToken = sessionData?.session?.access_token;
      if (freshToken && freshToken !== accessToken) {
        return await attemptProfileCreation(freshToken);
      }
    } catch (retryError) {
      console.error('Retry also failed:', retryError);
    }
    
    // If retry failed or no fresh token, throw the original error
    throw firstError;
  }
};

// Disconnect a platform account
export const disconnectPlatform = async (
  accountId: string
): Promise<void> => {
  const { data, error } = await supabase.functions.invoke('late-disconnect-account', {
    body: { accountId },
  });

  if (error) throw error;
};

// Configure queue slots (placeholder)
export const configureQueueSlots = async (
  profileId: string,
  slots: QueueSlot[],
  timezone: string
): Promise<void> => {
  throw new Error('Queue configuration not yet implemented');
};

// Edit a scheduled post's content
export const editScheduledPost = async (
  postId: string,
  content: string
): Promise<any> => {
  const { data, error } = await supabase.functions.invoke('late-edit-post', {
    body: { postId, content },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
};

// Cancel a scheduled post
export const cancelScheduledPost = async (
  postId: string
): Promise<void> => {
  const { data, error } = await supabase.functions.invoke('late-cancel-post', {
    body: { postId },
  });

  if (error) throw error;
  if (data?.error) throw new Error(data.error);
};
