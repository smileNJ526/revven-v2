/**
 * @file Vector Generator brief form — presentational; owns only local input state.
 * @layer feature:vector-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief and hands a complete {@link VectorInput}
 * to the page via `onGenerate`. It never fetches or mutates — the page owns the
 * request lifecycle and passes `isPending` back down to disable submit. Palette
 * and background inputs speak hex; conversion to RGB happens here so the service
 * receives the model's native shape.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import { notify } from "@/v2/components/notifications/notify";
import type { RGB, VectorInput } from "./api";
import { DEFAULT_IMAGE_SIZE, IMAGE_SIZES, MAX_COLORS, hexToRgb, rgbToHex } from "./constants";

/** Props for {@link VectorForm}. */
export interface VectorFormProps {
  /** True while a generation request is in flight (disables submit). */
  isPending: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onGenerate: (input: VectorInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";
const SWATCH_CLASS =
  "h-10 w-14 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1";

const MIN_PROMPT_LENGTH = 3;
const MAX_PROMPT_LENGTH = 2000;

/** Controlled brief form; a valid prompt gates the submit button. */
export function VectorForm({ isPending, onGenerate }: VectorFormProps): ReactElement {
  const [prompt, setPrompt] = useState("");
  const [imageSize, setImageSize] = useState(DEFAULT_IMAGE_SIZE);
  const [colors, setColors] = useState<RGB[]>([]);
  const [newColor, setNewColor] = useState("#3b82f6");
  const [useBackground, setUseBackground] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [safety, setSafety] = useState(true);

  const canSubmit = prompt.trim().length >= MIN_PROMPT_LENGTH && !isPending;

  function addColor(): void {
    const rgb = hexToRgb(newColor);
    if (rgb === null) {
      notify.danger("Invalid hex color", { description: "Use a value like #3b82f6." });
      return;
    }
    if (colors.length >= MAX_COLORS) {
      notify.danger(`Maximum ${MAX_COLORS.toString()} preferred colors`);
      return;
    }
    setColors((current) => [...current, rgb]);
  }

  function removeColor(index: number): void {
    setColors((current) => current.filter((_, i) => i !== index));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onGenerate({
      prompt,
      imageSize,
      colors,
      backgroundColor: useBackground ? hexToRgb(backgroundColor) : null,
      safety,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Vector brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="vg-prompt" className={LABEL_CLASS}>
          Prompt <span className="text-destructive">*</span>
        </label>
        <textarea
          id="vg-prompt"
          name="prompt"
          rows={5}
          maxLength={MAX_PROMPT_LENGTH}
          value={prompt}
          onChange={(event) => {
            setPrompt(event.target.value);
          }}
          placeholder="e.g. a cute panda character in cool clothes, 3d flat color, vector design"
          className={FIELD_CLASS}
        />
        <p className="mt-1 text-right text-xs text-muted-foreground">
          {prompt.length.toString()}/{MAX_PROMPT_LENGTH.toString()}
        </p>
      </div>

      <div>
        <label htmlFor="vg-image-size" className={LABEL_CLASS}>
          Image size
        </label>
        <select
          id="vg-image-size"
          name="imageSize"
          value={imageSize}
          onChange={(event) => {
            setImageSize(event.target.value);
          }}
          className={FIELD_CLASS}
        >
          {IMAGE_SIZES.map((size) => (
            <option key={size.value} value={size.value}>
              {size.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={LABEL_CLASS}>Preferred colors (optional)</legend>
        <p className="text-xs text-muted-foreground">
          Guide the palette with up to {MAX_COLORS.toString()} colors.
        </p>
        <div className="flex gap-2">
          <input
            type="color"
            aria-label="Pick a color"
            value={newColor}
            onChange={(event) => {
              setNewColor(event.target.value);
            }}
            className={SWATCH_CLASS}
          />
          <input
            type="text"
            aria-label="Hex color"
            value={newColor}
            onChange={(event) => {
              setNewColor(event.target.value);
            }}
            placeholder="#3b82f6"
            className={`${FIELD_CLASS} mt-0 flex-1`}
          />
          <button
            type="button"
            onClick={addColor}
            className="mt-0 shrink-0 rounded-md border border-input bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Add
          </button>
        </div>
        {colors.length > 0 && (
          <ul className="mt-1 flex flex-wrap gap-2" aria-label="Preferred colors">
            {colors.map((color, index) => {
              const hex = rgbToHex(color);
              return (
                <li
                  key={`${hex}-${index.toString()}`}
                  className="flex items-center gap-2 rounded-md border py-1 pl-2 pr-1"
                >
                  <span
                    aria-hidden="true"
                    className="h-5 w-5 rounded"
                    style={{ backgroundColor: hex }}
                  />
                  <span className="font-mono text-xs text-foreground">{hex}</span>
                  <button
                    type="button"
                    onClick={() => {
                      removeColor(index);
                    }}
                    aria-label={`Remove ${hex}`}
                    className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>

      <div className="flex flex-col gap-3 rounded-lg border p-4">
        <label htmlFor="vg-bg-toggle" className="flex items-center justify-between gap-4">
          <span className={LABEL_CLASS}>Set background color</span>
          <input
            id="vg-bg-toggle"
            type="checkbox"
            checked={useBackground}
            onChange={(event) => {
              setUseBackground(event.target.checked);
            }}
            className="h-4 w-4 cursor-pointer accent-primary"
          />
        </label>
        {useBackground && (
          <div className="flex gap-2">
            <input
              type="color"
              aria-label="Pick a background color"
              value={backgroundColor}
              onChange={(event) => {
                setBackgroundColor(event.target.value);
              }}
              className={SWATCH_CLASS}
            />
            <input
              type="text"
              aria-label="Background hex color"
              value={backgroundColor}
              onChange={(event) => {
                setBackgroundColor(event.target.value);
              }}
              placeholder="#ffffff"
              className={`${FIELD_CLASS} mt-0 flex-1`}
            />
          </div>
        )}
      </div>

      <label
        htmlFor="vg-safety"
        className="flex items-center justify-between gap-4 rounded-lg border p-4"
      >
        <span className="flex flex-col gap-0.5">
          <span className={LABEL_CLASS}>Safety checker</span>
          <span className="text-xs text-muted-foreground">
            Filters potentially unsafe content.
          </span>
        </span>
        <input
          id="vg-safety"
          type="checkbox"
          checked={safety}
          onChange={(event) => {
            setSafety(event.target.checked);
          }}
          className="h-4 w-4 cursor-pointer accent-primary"
        />
      </label>

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Generating vector…" : "Generate Vector"}
      </button>
    </form>
  );
}
