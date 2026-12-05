/**
 * Mobile-aware file download utility.
 * Uses Web Share API on iOS for native "Save to Files/Photos" experience.
 * Falls back to blob download on desktop/Android.
 */

const isIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);

/**
 * Try to download via Web Share API (works great on iOS for saving files).
 * Returns true if successful, false if not supported or failed.
 */
const tryWebShareDownload = async (
  blob: Blob,
  filename: string
): Promise<boolean> => {
  if (!navigator.canShare) return false;

  try {
    const file = new File([blob], filename, { type: blob.type });
    const shareData = { files: [file] };

    if (!navigator.canShare(shareData)) return false;

    await navigator.share(shareData);
    return true;
  } catch (error: any) {
    // User cancelled the share sheet — that's fine, not an error
    if (error?.name === "AbortError") return true;
    return false;
  }
};

/**
 * Download a file from a URL. On iOS, uses Web Share API for native save.
 * On desktop/Android, uses fetch + blob + <a download>.
 */
export const mobileDownload = async (
  url: string,
  filename: string,
  options?: { toast?: (msg: string) => void }
): Promise<void> => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Fetch failed: ${response.status}`);
    const blob = await response.blob();

    // iOS: try Web Share API first for native save experience
    if (isIOS()) {
      const shared = await tryWebShareDownload(blob, filename);
      if (shared) return;
      // Fallback: open blob in new tab
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank");
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      options?.toast?.(
        "File opened in new tab — tap the Share button or long-press to save it."
      );
      return;
    }

    // Desktop & Android: standard blob download
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
  } catch {
    // CORS fallback: open in new tab
    window.open(url, "_blank");
    options?.toast?.("File opened in new tab — save it manually.");
  }
};

/**
 * Download a data URL (e.g. from canvas). On iOS, uses Web Share API.
 * On desktop, uses <a download>.
 */
export const mobileDownloadDataUrl = (
  dataUrl: string,
  filename: string,
  options?: { toast?: (msg: string) => void }
): void => {
  // Convert data URL to blob
  const byteString = atob(dataUrl.split(",")[1] ?? "");
  const mimeString = dataUrl.split(",")[0]?.split(":")[1]?.split(";")[0] ?? "";
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  const blob = new Blob([ab], { type: mimeString });

  if (isIOS()) {
    tryWebShareDownload(blob, filename).then((shared) => {
      if (!shared) {
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, "_blank");
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        options?.toast?.(
          "Image opened in new tab — tap the Share button or long-press to save it."
        );
      }
    });
    return;
  }

  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};
