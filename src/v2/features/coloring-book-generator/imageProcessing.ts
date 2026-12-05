/**
 * @file Client-side image compression for PDF export (browser-only, no network).
 * @layer feature:coloring-book-generator (util)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The export edge function caps request size, so every image is downscaled and
 * re-encoded as JPEG here first. Page rotation is baked into the pixels (the
 * canvas is rotated and the swapped dimensions applied) so the exported PDF
 * needs no rotation metadata — each page ships with `rotation: 0`.
 */
import {
  COVER_MAX_DIMENSION,
  EXPORT_JPEG_QUALITY,
  PAGE_MAX_DIMENSION,
} from "./constants";
import type { ColoringPage, ExportPage, ExportProject } from "./types";

/** Reads a browser `File` into a base64 data URL. */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read the uploaded file."));
      }
    };
    reader.onerror = () => {
      reject(new Error("Could not read the uploaded file."));
    };
    reader.readAsDataURL(file);
  });
}

/** Loads an image element from a URL or data URL. */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      reject(new Error("Failed to load an image while preparing the export."));
    };
    image.src = src;
  });
}

/** Downscales `src` to fit `maxDimension`, bakes in `rotation`, returns a JPEG data URL. */
async function resizeAndCompress(
  src: string,
  maxDimension: number,
  rotation: number,
): Promise<string> {
  const image = await loadImage(src);
  const normalized = (((rotation % 360) + 360) % 360) as 0 | 90 | 180 | 270;
  const swap = normalized === 90 || normalized === 270;

  const longest = Math.max(image.width, image.height) || 1;
  const scale = Math.min(1, maxDimension / longest);
  const drawWidth = Math.round(image.width * scale);
  const drawHeight = Math.round(image.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = swap ? drawHeight : drawWidth;
  canvas.height = swap ? drawWidth : drawHeight;

  const context = canvas.getContext("2d");
  if (context === null) {
    throw new Error("Image compression is not supported in this browser.");
  }

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((normalized * Math.PI) / 180);
  context.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);

  return canvas.toDataURL("image/jpeg", EXPORT_JPEG_QUALITY);
}

/**
 * Builds a compressed {@link ExportProject} from the selected pages: the cover
 * (if any) and every page are downscaled and re-encoded, with rotation baked in.
 */
export async function buildOptimizedProject(params: {
  readonly title: string;
  readonly bookCoverUrl?: string;
  readonly pages: readonly ColoringPage[];
}): Promise<ExportProject> {
  const hasCover = params.bookCoverUrl !== undefined && params.bookCoverUrl !== "";
  const optimizedCover = hasCover
    ? await resizeAndCompress(params.bookCoverUrl, COVER_MAX_DIMENSION, 0)
    : undefined;

  const optimizedPages: ExportPage[] = [];
  for (const page of params.pages) {
    const imageUrl = await resizeAndCompress(
      page.imageUrl,
      PAGE_MAX_DIMENSION,
      page.rotation ?? 0,
    );
    optimizedPages.push({ pageNumber: page.pageNumber, imageUrl, rotation: 0 });
  }

  return {
    title: params.title,
    ...(optimizedCover !== undefined ? { bookCoverUrl: optimizedCover } : {}),
    pages: optimizedPages,
  };
}
