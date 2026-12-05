import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Maximize, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/VideoPlayer.tsx.
 * Behavior parity EXACT: same mobileDownload path + iOS handling, same
 * fullscreen fallbacks, same error/loaded callbacks. Restyle only:
 *  - v1 used the v1 use-toast; here we use v2Toast so notices render in the
 *    /v2 shell toaster.
 *  - Media chrome tokens: the <video> element sits over generated media, so
 *    its letterbox background is the tokenized `bg-background` (dark under the
 *    v2 dark theme) rather than a raw `bg-black`, and the border uses
 *    `border-primary/20` — documented media-chrome tokens, same as v1 intent.
 */

interface V2VideoPlayerProps {
  src: string;
  filename?: string;
  className?: string;
  onError?: () => void;
  onLoaded?: () => void;
}

export function V2VideoPlayer({
  src,
  filename = "video.mp4",
  className = "",
  onError,
  onLoaded,
}: V2VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (!src) return;

    setIsDownloading(true);

    try {
      const safeBaseName = (filename || "video")
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
        .replace(/\s+/g, " ")
        .trim();
      const finalFilename = /\.(mp4|mov|webm|m4v)$/i.test(safeBaseName)
        ? safeBaseName
        : `${safeBaseName}.mp4`;

      const { mobileDownload } = await import("@/lib/mobile-download");
      await mobileDownload(src, finalFilename, {
        toast: (msg) => v2Toast({ title: "Download", description: msg }),
      });
      if (!/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        v2Toast({ title: "Download started" });
      }
    } catch (error) {
      console.error("Download failed:", error);
      v2Toast.error({
        title: "Download failed",
        description: "Please try right-clicking the video and saving manually",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFullscreen = () => {
    const video = videoRef.current;
    if (!video) {
      v2Toast({
        title: "Video not ready",
        description: "Please wait for the video to load",
      });
      return;
    }

    try {
      if (video.requestFullscreen) {
        video.requestFullscreen();
      } else if ((video as any).webkitEnterFullscreen) {
        (video as any).webkitEnterFullscreen();
      } else if ((video as any).webkitRequestFullscreen) {
        (video as any).webkitRequestFullscreen();
      } else if ((video as any).mozRequestFullScreen) {
        (video as any).mozRequestFullScreen();
      } else if ((video as any).msRequestFullscreen) {
        (video as any).msRequestFullscreen();
      } else {
        v2Toast({
          title: "Fullscreen not supported",
          description: "Try using your browser's native video controls",
        });
      }
    } catch (error) {
      console.error("Fullscreen failed:", error);
      v2Toast({
        title: "Fullscreen failed",
        description: "Try double-tapping the video or using native controls",
      });
    }
  };

  const handleVideoError = () => {
    console.error("Video failed to load:", src);
    v2Toast.error({
      title: "Video failed to load",
      description:
        "The video URL may be invalid or still processing. Try refreshing.",
    });
    onError?.();
  };

  const handleVideoLoaded = () => {
    onLoaded?.();
  };

  return (
    <div className="space-y-4">
      <video
        ref={videoRef}
        src={src}
        controls
        autoPlay
        playsInline
        className={cn(
          "max-h-[70vh] w-full rounded-sm border border-primary/20 bg-background object-contain",
          className,
        )}
        style={{ aspectRatio: "auto" }}
        onError={handleVideoError}
        onLoadedData={handleVideoLoaded}
      />
      <div className="flex gap-2">
        <Button
          onClick={handleDownload}
          disabled={isDownloading}
          variant="outline"
          className="min-h-[44px] flex-1 touch-manipulation transition-transform active:scale-[0.98]"
        >
          {isDownloading ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden />
          ) : (
            <Download className="mr-2 h-5 w-5" aria-hidden />
          )}
          Download Video
        </Button>
        <Button
          onClick={handleFullscreen}
          variant="outline"
          className="min-h-[44px] flex-1 touch-manipulation transition-transform active:scale-[0.98]"
        >
          <Maximize className="mr-2 h-5 w-5" aria-hidden />
          View Fullscreen
        </Button>
      </div>
    </div>
  );
}
