/**
 * @file Avatar Video React Query bindings.
 * @layer feature:avatar-video (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Uploads and job submission are mutations (user-triggered side effects), not
 * queries, so they are intentionally uncached — each run is a fresh request.
 * Status polling is a query keyed by the request id; the page drives its
 * `refetchInterval` while a job is in flight. Keys stay under the shared
 * ["v2", ...] namespace for devtools/inspection parity.
 */
import {
  useMutation,
  useQuery,
  skipToken,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  checkAvatarVideoStatus,
  submitAvatarVideo,
  uploadAsset,
  type AvatarInput,
  type AvatarJob,
  type AvatarStatus,
} from "./api";

/** Arguments for the {@link useUploadAsset} mutation. */
export interface UploadAssetVars {
  /** Owning user id (storage folder prefix). */
  readonly userId: string;
  /** The file to upload. */
  readonly file: File;
  /** Whether this is the portrait image or the audio clip. */
  readonly kind: "avatar" | "avatar-audio";
}

/** Namespaced React Query keys for the avatar-video feature. */
export const avatarVideoKeys = {
  /** Root key for every avatar-video entry. */
  root: ["v2", "avatarVideo"] as const,
  /** Mutation key for uploading a portrait or audio asset. */
  upload: ["v2", "avatarVideo", "upload"] as const,
  /** Mutation key for submitting a generation job. */
  submit: ["v2", "avatarVideo", "submit"] as const,
  /** Query key for a job's status poll. */
  status: (requestId: string) => ["v2", "avatarVideo", "status", requestId] as const,
};

/** Mutation that uploads a portrait or audio asset to storage. */
export function useUploadAsset(): UseMutationResult<string, Error, UploadAssetVars> {
  return useMutation<string, Error, UploadAssetVars>({
    mutationKey: avatarVideoKeys.upload,
    mutationFn: ({ userId, file, kind }) => uploadAsset(userId, file, kind),
  });
}

/** Mutation that submits an avatar-video generation job. */
export function useSubmitAvatarVideo(): UseMutationResult<AvatarJob, Error, AvatarInput> {
  return useMutation<AvatarJob, Error, AvatarInput>({
    mutationKey: avatarVideoKeys.submit,
    mutationFn: submitAvatarVideo,
  });
}

/**
 * Polls a submitted job's status. Pass `null` before a job exists (the query
 * stays idle via {@link skipToken}); pass `pollMs` to enable interval polling
 * while the job is in flight.
 */
export function useAvatarVideoStatus(
  job: AvatarJob | null,
  pollMs: number | false,
): UseQueryResult<AvatarStatus> {
  return useQuery<AvatarStatus>({
    queryKey: avatarVideoKeys.status(job?.requestId ?? "idle"),
    queryFn: job === null ? skipToken : () => checkAvatarVideoStatus(job),
    refetchInterval: pollMs,
    gcTime: 0,
  });
}
