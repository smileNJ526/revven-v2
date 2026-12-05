import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface PendingVideoJob {
  id?: string;
  taskId?: string;
  requestId?: string;
  responseUrl?: string;
  statusUrl?: string;
  userId: string;
  model: string;
  mode: string;
  prompt: string;
  status: 'pending' | 'completed' | 'failed' | 'expired';
  videoUrl?: string;
  errorMessage?: string;
  expiresAt: string;
  createdAt?: string;
}

export function usePendingVideoJob() {
  /**
   * Save a new pending video job to the database.
   * This replaces any existing pending job for the user (one active job per user).
   */
  const savePendingVideo = useCallback(async (data: {
    taskId?: string;
    requestId?: string;
    responseUrl?: string;
    statusUrl?: string;
    userId: string;
    model: string;
    mode: string;
    prompt: string;
  }): Promise<string | null> => {
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    
    // Only delete COMPLETED jobs (drafts) for this user AND model
    // Pending jobs are preserved — they may still be processing on the provider side
    await supabase
      .from('pending_video_jobs')
      .delete()
      .eq('user_id', data.userId)
      .eq('status', 'completed')
      .eq('model', data.model);
    
    // Then insert the new job
    const { data: insertedJob, error } = await supabase
      .from('pending_video_jobs')
      .insert({
        user_id: data.userId,
        task_id: data.taskId || null,
        request_id: data.requestId || null,
        response_url: data.responseUrl || null,
        status_url: data.statusUrl || null,
        model: data.model,
        mode: data.mode,
        prompt: data.prompt || '',
        status: 'pending',
        expires_at: expiresAt,
      })
      .select('id')
      .single();
    
    if (error) {
      console.error('Failed to save pending video job:', error);
      return null;
    }
    
    return insertedJob?.id || null;
  }, []);

  /**
   * Get the user's current pending video job from the database.
   * Returns null if no pending job exists or if it's expired.
   */
  /**
   * Get all active video jobs (pending + completed drafts) for the user.
   * Returns empty array if no jobs exist.
   */
  const getAllActiveVideos = useCallback(async (userId: string): Promise<PendingVideoJob[]> => {
    const { data, error } = await supabase
      .from('pending_video_jobs')
      .select('*')
      .eq('user_id', userId)
      .in('status', ['pending', 'completed'])
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error('Failed to get active video jobs:', error);
      return [];
    }
    
    if (!data || data.length === 0) return [];
    
    return data.map(job => ({
      id: job.id,
      taskId: job.task_id || undefined,
      requestId: job.request_id || undefined,
      responseUrl: job.response_url || undefined,
      statusUrl: job.status_url || undefined,
      userId: job.user_id,
      model: job.model,
      mode: job.mode,
      prompt: job.prompt || '',
      status: job.status as 'pending' | 'completed' | 'failed' | 'expired',
      videoUrl: job.video_url || undefined,
      errorMessage: job.error_message || undefined,
      expiresAt: job.expires_at,
      createdAt: job.created_at,
    }));
  }, []);

  /**
   * Get the user's current pending video job from the database.
   * Returns null if no pending job exists.
   * Note: expires_at filter removed - jobs persist until manually cancelled or completed.
   */
  const getPendingVideo = useCallback(async (userId: string): Promise<PendingVideoJob | null> => {
    const { data, error } = await supabase
      .from('pending_video_jobs')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    
    if (error) {
      console.error('Failed to get pending video job:', error);
      return null;
    }
    
    if (!data) return null;
    
    return {
      id: data.id,
      taskId: data.task_id || undefined,
      requestId: data.request_id || undefined,
      responseUrl: data.response_url || undefined,
      statusUrl: data.status_url || undefined,
      userId: data.user_id,
      model: data.model,
      mode: data.mode,
      prompt: data.prompt || '',
      status: data.status as 'pending' | 'completed' | 'failed' | 'expired',
      videoUrl: data.video_url || undefined,
      errorMessage: data.error_message || undefined,
      expiresAt: data.expires_at,
      createdAt: data.created_at,
    };
  }, []);

  /**
   * Check if there's a completed video job waiting for the user.
   * This handles the case where video finished while user was on different device.
   */
  const getCompletedVideo = useCallback(async (userId: string): Promise<PendingVideoJob | null> => {
    const { data, error } = await supabase
      .from('pending_video_jobs')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    
    if (error || !data) return null;
    
    return {
      id: data.id,
      taskId: data.task_id || undefined,
      requestId: data.request_id || undefined,
      responseUrl: data.response_url || undefined,
      statusUrl: data.status_url || undefined,
      userId: data.user_id,
      model: data.model,
      mode: data.mode,
      prompt: data.prompt || '',
      status: 'completed',
      videoUrl: data.video_url || undefined,
      expiresAt: data.expires_at,
      createdAt: data.created_at,
    };
  }, []);

  /**
   * Clear/delete a pending video job (called on success, failure, or timeout).
   */
  const clearPendingVideo = useCallback(async (userId: string, jobId?: string): Promise<void> => {
    if (jobId) {
      await supabase
        .from('pending_video_jobs')
        .delete()
        .eq('id', jobId);
    } else {
      // Clear all pending jobs for this user
      await supabase
        .from('pending_video_jobs')
        .delete()
        .eq('user_id', userId)
        .in('status', ['pending', 'completed', 'failed', 'expired']);
    }
  }, []);

  /**
   * Mark a job as completed with the video URL.
   * This is called from the frontend when polling succeeds.
   */
  const markJobCompleted = useCallback(async (
    userId: string,
    videoUrl: string,
    requestId?: string,
    taskId?: string
  ): Promise<void> => {
    const query = supabase
      .from('pending_video_jobs')
      .update({ status: 'completed', video_url: videoUrl })
      .eq('user_id', userId)
      .eq('status', 'pending');
    
    if (requestId) {
      query.eq('request_id', requestId);
    } else if (taskId) {
      query.eq('task_id', taskId);
    }
    
    await query;
  }, []);

  /**
   * Mark a job as failed with an error message.
   */
  const markJobFailed = useCallback(async (
    userId: string,
    errorMessage: string,
    requestId?: string,
    taskId?: string
  ): Promise<void> => {
    const query = supabase
      .from('pending_video_jobs')
      .update({ status: 'failed', error_message: errorMessage })
      .eq('user_id', userId)
      .eq('status', 'pending');
    
    if (requestId) {
      query.eq('request_id', requestId);
    } else if (taskId) {
      query.eq('task_id', taskId);
    }
    
    await query;
  }, []);

  return {
    savePendingVideo,
    getPendingVideo,
    getAllActiveVideos,
    getCompletedVideo,
    clearPendingVideo,
    markJobCompleted,
    markJobFailed,
  };
}
