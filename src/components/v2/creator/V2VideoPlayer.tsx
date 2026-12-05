import { useRef, useState } from "react";
import { Download, Maximize, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/VideoPlayer.tsx. Strict behavior parity with v1
 * (autoplay, full fullscreen fallback chain, download via the shared
 * mobile-download helper, error/loaded handlers). Only difference: toasts go
 * through v2Toast so they render inside the /v2 shell, and styling uses v2
 * tokens.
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
      // Standard Fullscreen API
      if (video.requestFullscreen) {
        video.requestFullscreen();
      }
      // iOS Safari - webkitEnterFullscreen for video elements
      else if ((video as any).webkitEnterFullscreen) {
        (video as any).webkitEnterFullscreen();
      }
      // Webkit desktop/older Safari
      else if ((video as any).webkitRequestFullscreen) {
        (video as any).webkitRequestFullscreen();
      }
      // Firefox older versions
      else if ((video as any).mozRequestFullScreen) {
        (video as any).mozRequestFullScreen();
      }
      // IE/Edge older versions
      else if ((video as any).msRequestFullscreen) {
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
    console.log("Video loaded successfully:", src);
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
        className={`w-full max-h-[70vh] rounded-lg border border-border object-contain bg-black ${className}`}
        style={{ aspectRatio: "auto" }}
        onError={handleVideoError}
        onLoadStart={() => console.log("Video started loading:", src)}
        onLoadedData={handleVideoLoaded}
      />
      <div className="flex gap-2">
        <Button
          onClick={handleDownload}
          disabled={isDownloading}
          variant="outline"
          className="flex-1 min-h-[44px] touch-manipulation transition-transform active:scale-[0.98]"
        >
          {isDownloading ? (
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          ) : (
            <Download className="mr-2 h-5 w-5" />
          )}
          Download Video
        </Button>
        <Button
          onClick={handleFullscreen}
          variant="outline"
          className="flex-1 min-h-[44px] touch-manipulation transition-transform active:scale-[0.98]"
        >
          <Maximize className="mr-2 h-5 w-5" />
          View Fullscreen
        </Button>
      </div>
    </div>
  );
}
