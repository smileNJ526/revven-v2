/**
 * @file Morph Me brief form — presentational; owns only local upload state.
 * @layer feature:morph-me (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects an uploaded selfie and a chosen style, then hands
 * a complete {@link MorphInput} (the selfie's data URL + the style's prompt) to
 * the page via `onGenerate`. It never fetches or mutates — the page owns the
 * request lifecycle, passes `isPending` back down to disable inputs, and passes
 * the loaded `styles` list in. Reading the file to a data URL happens here so
 * the service receives the model's native shape.
 */
import { useState, type ChangeEvent, type ReactElement } from "react";
import { notify } from "@/v2/components/notifications/notify";
import type { MorphInput, MorphStyle } from "./api";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL, readFileAsDataUrl } from "./constants";

/** Props for {@link MorphForm}. */
export interface MorphFormProps {
  /** The active styles to choose from. */
  styles: readonly MorphStyle[];
  /** True while the styles query is loading. */
  stylesLoading: boolean;
  /** True while a transformation request is in flight (disables inputs). */
  isPending: boolean;
  /** The currently-selected style id, or null. */
  selectedStyleId: string | null;
  /** Called with the assembled brief when a style is picked with an image. */
  onGenerate: (input: MorphInput) => void;
}

const CARD_CLASS = "flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground";

/** Controlled upload + style picker; picking a style submits the brief. */
export function MorphForm({
  styles,
  stylesLoading,
  isPending,
  selectedStyleId,
  onGenerate,
}: MorphFormProps): ReactElement {
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);

  function handleUpload(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      notify.danger("File too large", {
        description: `Please upload an image smaller than ${MAX_UPLOAD_LABEL}.`,
      });
      return;
    }
    readFileAsDataUrl(file)
      .then((dataUrl) => {
        setUploadedImage(dataUrl);
      })
      .catch(() => {
        notify.danger("Could not read that file", {
          description: "Please try a different image.",
        });
      });
  }

  function handleReset(): void {
    setUploadedImage(null);
  }

  function handleSelectStyle(style: MorphStyle): void {
    if (uploadedImage === null) {
      notify.danger("No image uploaded", { description: "Please upload a selfie first." });
      return;
    }
    if (isPending) {
      return;
    }
    onGenerate({ imageData: uploadedImage, prompt: style.prompt });
  }

  return (
    <div className="flex flex-col gap-6" aria-label="Morph brief">
      <section className={CARD_CLASS}>
        <div>
          <h2 className="text-base font-semibold">Your selfie</h2>
          <p className="text-sm text-muted-foreground">Upload a clear photo to transform.</p>
        </div>
        {uploadedImage === null ? (
          <label
            htmlFor="morph-upload"
            className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground transition-colors hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring"
          >
            <span className="text-sm font-medium text-foreground">Click to upload a selfie</span>
            <span className="text-xs">PNG or JPG up to {MAX_UPLOAD_LABEL}</span>
            <input
              id="morph-upload"
              name="selfie"
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={isPending}
              onChange={handleUpload}
            />
          </label>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-white">
              <img
                src={uploadedImage}
                alt="Uploaded selfie"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <button
              type="button"
              onClick={handleReset}
              disabled={isPending}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              Upload a different photo
            </button>
          </div>
        )}
      </section>

      <section className={CARD_CLASS}>
        <div>
          <h2 className="text-base font-semibold">Pick a style</h2>
          <p className="text-sm text-muted-foreground">
            Choose a look to transform your selfie into.
          </p>
        </div>
        {stylesLoading ? (
          <div
            className="flex h-24 items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/30 text-sm text-muted-foreground"
            data-testid="morph-styles-loading"
          >
            Loading styles…
          </div>
        ) : styles.length === 0 ? (
          <p className="text-sm text-muted-foreground">No styles are available right now.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Styles">
            {styles.map((style) => {
              const isSelected = style.id === selectedStyleId;
              return (
                <li key={style.id}>
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectStyle(style);
                    }}
                    disabled={isPending || uploadedImage === null}
                    aria-pressed={isSelected}
                    className={`flex w-full flex-col overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${
                      isSelected ? "border-primary ring-2 ring-primary" : "hover:bg-muted"
                    }`}
                  >
                    <span className="flex aspect-square items-center justify-center overflow-hidden bg-muted">
                      <img
                        src={style.thumbnail}
                        alt={style.name}
                        className="h-full w-full object-cover"
                      />
                    </span>
                    <span className="px-2 py-1.5 text-xs font-medium text-foreground">
                      {style.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
