/**
 * @file Public shared-video page (`/shared-video/:slug`). Default-export v2
 *       module lazy-mounted from src/App.tsx. Plays a shared AI video (native
 *       controls) with metadata and an MP4 download inside the consistent
 *       ShareLayout frame.
 * @layer public page (composition root)
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import type { ReactElement } from "react";
import { useParams } from "react-router";
import { Calendar, Cpu, Download, Video } from "lucide-react";
import { toast } from "sonner";
import { ShareLayout } from "@/v2/features/share/ShareLayout";
import { ShareLoading, ShareNotFound } from "@/v2/features/share/ShareStates";
import { useAffiliateReferrer, useSharedVideo } from "@/v2/features/share/useShare";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90";

export default function SharedVideo(): ReactElement {
  const { slug } = useParams<{ slug: string }>();
  const { data: video, isLoading } = useSharedVideo(slug);
  const affiliateLink = useAffiliateReferrer(video?.user_id);

  if (isLoading) {
    return <ShareLoading />;
  }
  if (!video) {
    return (
      <ShareNotFound
        title="Video not found"
        description="This video may have been removed, or the link is incorrect."
      />
    );
  }

  const clip = video;

  async function handleDownload(): Promise<void> {
    try {
      const response = await fetch(clip.video_url);
      if (!response.ok) {
        throw new Error(`Download failed with status ${String(response.status)}`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${clip.title.replace(/\s+/g, "_")}.mp4`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success("Video downloaded");
    } catch {
      toast.error("Failed to download video");
    }
  }

  return (
    <ShareLayout
      seo={{ title: `${clip.title} — Revven`, description: clip.description ?? undefined }}
      hero={{
        kicker: "Shared video",
        icon: Video,
        title: clip.title,
        subtitle: clip.description ?? undefined,
        actions: (
          <button
            type="button"
            onClick={() => {
              void handleDownload();
            }}
            className={primaryButton}
          >
            <Download className="h-4 w-4" />
            Download MP4
          </button>
        ),
      }}
      cta={{
        title: "Create your own AI videos",
        description: "Generate cinematic AI videos with state-of-the-art models in Revven's Creator Studio.",
        href: affiliateLink ?? "/",
      }}
    >
      <div className="space-y-6">
        <div className="overflow-hidden rounded-2xl border border-border bg-black">
          <video src={clip.video_url} controls playsInline className="mx-auto max-h-[75vh] w-full" />
        </div>

        <dl className="space-y-3 rounded-xl border border-border bg-card p-5 text-sm">
          {clip.model_used ? (
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-muted-foreground" />
              <dt className="text-muted-foreground">Model</dt>
              <dd className="font-medium">{clip.model_used}</dd>
            </div>
          ) : null}
          {clip.created_at ? (
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <dt className="text-muted-foreground">Created</dt>
              <dd className="font-medium">{new Date(clip.created_at).toLocaleDateString()}</dd>
            </div>
          ) : null}
          {clip.prompt_used ? (
            <div className="border-t border-border pt-3">
              <dt className="mb-1 text-xs text-muted-foreground">Prompt</dt>
              <dd className="rounded-lg bg-muted/50 p-3">{clip.prompt_used}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </ShareLayout>
  );
}
