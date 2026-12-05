/**
 * @file Morph Me static limits + file→data-URL helper.
 * @layer feature:morph-me (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants and converters shared by the form and the
 * page (single source of truth, easy to unit test).
 */

/** Maximum accepted upload size in bytes (10MB, matches the old tool). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Human-readable form of {@link MAX_UPLOAD_BYTES} for messages. */
export const MAX_UPLOAD_LABEL = "10MB";

/**
 * Reads a {@link File} into a base64 data URL (the shape the edge function
 * expects for `imageData`). Rejects if the file cannot be read.
 */
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => {
      reject(new Error("Failed to read the selected file."));
    };
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === "string") {
        resolve(result);
      } else {
        reject(new Error("Failed to read the selected file."));
      }
    };
    reader.readAsDataURL(file);
  });
}
