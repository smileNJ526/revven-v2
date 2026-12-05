import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface PendingMusicJob {
  id: string;
  taskId?: string;
  userId: string;
  prompt: string;
  style?: string;
  title?: string;
  customMode: boolean;
  instrumental: boolean;
  status: 'pending' | 'completed' | 'failed';
  providerStatus?: string;
  audioUrl?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

interface SavePendingMusicParams {
  userId: string;
  prompt: string;
  style?: string;
  title?: string;
  customMode: boolean;
  instrumental: boolean;
}

// Map database row to frontend interface
function mapDbRowToJob(row: any): PendingMusicJob {
  return {
    id: row.id,
    taskId: row.task_id || undefined,
    userId: row.user_id,
    prompt: row.prompt || '',
    style: row.style || undefined,
    title: row.title || undefined,
    customMode: row.custom_mode || false,
    instrumental: row.instrumental || false,
    status: row.status as 'pending' | 'completed' | 'failed',
    providerStatus: row.provider_status || undefined,
    audioUrl: row.audio_url || undefined,
    errorMessage: row.error_message || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    expiresAt: row.expires_at,
  };
}

// Standalone functions for use outside React components
export async function savePendingMusicJob(params: SavePendingMusicParams): Promise<string | null> {
  const { data, error } = await supabase
    .from('pending_music_jobs')
    .insert({
      user_id: params.userId,
      prompt: params.prompt,
      style: params.style || null,
      title: params.title || null,
      custom_mode: params.customMode,
      instrumental: params.instrumental,
      status: 'pending',
    })
    .select('id')
    .single();

  if (error) {
    console.error('Error saving pending music job:', error);
    return null;
  }

  return data?.id || null;
}

export async function updateMusicJobTaskId(jobId: string, taskId: string): Promise<boolean> {
  const { error } = await supabase
    .from('pending_music_jobs')
    .update({ task_id: taskId })
    .eq('id', jobId);

  if (error) {
    console.error('Error updating task_id:', error);
    return false;
  }

  return true;
}

export async function updateMusicJobProviderStatus(jobId: string, providerStatus: string): Promise<boolean> {
  const { error } = await supabase
    .from('pending_music_jobs')
    .update({ provider_status: providerStatus })
    .eq('id', jobId);

  if (error) {
    console.error('Error updating provider status:', error);
    return false;
  }

  return true;
}

export async function markMusicJobCompleted(jobId: string, audioUrl?: string): Promise<boolean> {
  const { error } = await supabase
    .from('pending_music_jobs')
    .update({ 
      status: 'completed',
      provider_status: 'SUCCESS',
      audio_url: audioUrl || null,
    })
    .eq('id', jobId);

  if (error) {
    console.error('Error marking job completed:', error);
    return false;
  }

  return true;
}

export async function markMusicJobFailed(jobId: string, errorMessage: string): Promise<boolean> {
  const { error } = await supabase
    .from('pending_music_jobs')
    .update({ 
      status: 'failed',
      provider_status: 'FAILED',
      error_message: errorMessage,
    })
    .eq('id', jobId);

  if (error) {
    console.error('Error marking job failed:', error);
    return false;
  }

  return true;
}

export async function clearMusicJob(jobId: string): Promise<boolean> {
  const { error } = await supabase
    .from('pending_music_jobs')
    .delete()
    .eq('id', jobId);

  if (error) {
    console.error('Error clearing job:', error);
    return false;
  }

  return true;
}

export async function getActiveMusicJobs(userId: string): Promise<PendingMusicJob[]> {
  const { data, error } = await supabase
    .from('pending_music_jobs')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['pending', 'completed'])
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching active jobs:', error);
    return [];
  }

  return (data || []).map(mapDbRowToJob);
}

export async function getMusicJobById(jobId: string): Promise<PendingMusicJob | null> {
  const { data, error } = await supabase
    .from('pending_music_jobs')
    .select('*')
    .eq('id', jobId)
    .single();

  if (error) {
    console.error('Error fetching job:', error);
    return null;
  }

  return data ? mapDbRowToJob(data) : null;
}

// Hook version for backward compatibility (wraps standalone functions)
export function usePendingMusicJob() {
  const savePendingMusic = useCallback(async (params: SavePendingMusicParams) => {
    return savePendingMusicJob(params);
  }, []);

  const updateTaskId = useCallback(async (jobId: string, taskId: string) => {
    return updateMusicJobTaskId(jobId, taskId);
  }, []);

  const updateProviderStatus = useCallback(async (jobId: string, providerStatus: string) => {
    return updateMusicJobProviderStatus(jobId, providerStatus);
  }, []);

  const markJobCompleted = useCallback(async (jobId: string, audioUrl?: string) => {
    return markMusicJobCompleted(jobId, audioUrl);
  }, []);

  const markJobFailed = useCallback(async (jobId: string, errorMessage: string) => {
    return markMusicJobFailed(jobId, errorMessage);
  }, []);

  const clearJob = useCallback(async (jobId: string) => {
    return clearMusicJob(jobId);
  }, []);

  const getAllActiveJobs = useCallback(async (userId: string) => {
    return getActiveMusicJobs(userId);
  }, []);

  const getJobById = useCallback(async (jobId: string) => {
    return getMusicJobById(jobId);
  }, []);

  return {
    savePendingMusic,
    updateTaskId,
    updateProviderStatus,
    markJobCompleted,
    markJobFailed,
    clearJob,
    getAllActiveJobs,
    getJobById,
  };
}
