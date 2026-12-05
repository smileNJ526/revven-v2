/**
 * @file Public shared-photo page (`/shared-photo/:slug`). Default-export v2
 *       module lazy-mounted from src/App.tsx. Shows a shared AI image with
 *       metadata and PNG/JPG downloads inside the consistent ShareLayout frame.
 * @layer public page (composition root)
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import type { ReactElement } from "react";
import { useParams } from "react-router";
import { Calendar, Cpu, Download, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { downloadImage } from "@/shared/image-utils";
import { ShareLayout } from "@/v2/features/share/ShareLayout";
import { ShareLoading, ShareNotFound } from "@/v2/features/share/ShareStates";
import { useAffiliateReferrer, useSharedPhoto } from "@/v2/features/share/useShare";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90";
const outlineButton =
  "inline-flex items-center justify-center gap-2 rounded-full border border-border bg-background px-5 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted";

export default function SharedPhoto(): ReactElement {
  const { slug } = useParams<{ slug: string }>();
  const { data: photo, isLoading } = useSharedPhoto(slug);
  const affiliateLink = useAffiliateReferrer(photo?.user_id);

  if (isLoading) {
    return <ShareLoading />;
  }
  if (!photo) {
    return (
      <ShareNotFound
        title="Image not found"
        description="This image may have been removed, or the link is incorrect."
      />
    );
  }

  const image = photo;

  async function handleDownload(format: "png" | "jpg"): Promise<void> {
    try {
      await downloadImage(image.image_url, image.title.replace(/\s+/g, "_"), format);
      toast.success(`Downloaded as ${format.toUpperCase()}`);
    } catch {
      toast.error("Failed to download image");
    }
  }

  return (
    <ShareLayout
      seo={{ title: `${image.title} — Revven`, description: image.description ?? undefined, image: image.image_url }}
      hero={{
        kicker: "Shared image",
        icon: ImageIcon,
        title: image.title,
        subtitle: image.description ?? undefined,
        actions: (
          <>
            <button
              type="button"
              onClick={() => {
                void handleDownload("png");
              }}
              className={primaryButton}
            >
              <Download className="h-4 w-4" />
              PNG
            </button>
            <button
              type="button"
              onClick={() => {
                void handleDownload("jpg");
              }}
              className={outlineButton}
            >
              <Download className="h-4 w-4" />
              JPG
            </button>
          </>
        ),
      }}
      cta={{
        title: "Create your own AI images",
        description: "Generate stunning, original images in seconds with Revven's Creator Studio.",
        href: affiliateLink ?? "/",
      }}
    >
      <div className="space-y-6">
        <div className="overflow-hidden rounded-2xl border border-border bg-muted/30">
          <img src={image.image_url} alt={image.title} className="mx-auto max-h-[75vh] w-full object-contain" />
        </div>

        <dl className="space-y-3 rounded-xl border border-border bg-card p-5 text-sm">
          {image.model_used ? (
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-muted-foreground" />
              <dt className="text-muted-foreground">Model</dt>
              <dd className="font-medium">{image.model_used}</dd>
            </div>
          ) : null}
          {image.created_at ? (
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <dt className="text-muted-foreground">Created</dt>
              <dd className="font-medium">{new Date(image.created_at).toLocaleDateString()}</dd>
            </div>
          ) : null}
          {image.prompt_used ? (
            <div className="border-t border-border pt-3">
              <dt className="mb-1 text-xs text-muted-foreground">Prompt</dt>
              <dd className="rounded-lg bg-muted/50 p-3">{image.prompt_used}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </ShareLayout>
  );
}
