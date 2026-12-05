/**
 * @file Coloring Book Generator setup form — collects the project brief.
 * @layer feature:coloring-book-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: owns only local input state and hands a complete
 * {@link SetupValues} plus any uploaded reference photos to the page via
 * `onSubmit`. Title and author are required; everything else has a sensible
 * default so the first-time path is never a dead end.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import {
  DEFAULT_THEME,
  GENERATION_MODE_OPTIONS,
  MAX_PAGES,
  MIN_PAGES,
  SIZE_OPTIONS,
  THEME_OPTIONS,
} from "./constants";
import { LoraSelector } from "./LoraSelector";
import { CARD_CLASS, FIELD_CLASS, LABEL_CLASS, PRIMARY_BUTTON } from "./styles";
import type { BookSize, GenerationMode, TrainedLora } from "./types";

/** The complete brief produced by the setup step. */
export interface SetupValues {
  title: string;
  authorName: string;
  theme: string;
  size: BookSize;
  numPages: number;
  generationMode: GenerationMode;
  loraUrl?: string;
  loraTriggerPhrase?: string;
}

/** Props for {@link SetupStep}. */
export interface SetupStepProps {
  /** Initial values (from a fresh draft or a resumed project). */
  initial: SetupValues;
  /** The user's completed custom-style models (for the optional LoRA picker). */
  loras: readonly TrainedLora[];
  /** True while those models are still loading. */
  lorasLoading: boolean;
  /** True while the project is being created/saved. */
  isBusy: boolean;
  /** Called with the brief and any reference photos when the form is submitted. */
  onSubmit: (values: SetupValues, uploadedImages: File[]) => void;
}

const THEME_VALUES = new Set(THEME_OPTIONS.map((option) => option.value));

/** Controlled brief form; title + author gate the submit button. */
export function SetupStep({
  initial,
  loras,
  lorasLoading,
  isBusy,
  onSubmit,
}: SetupStepProps): ReactElement {
  const [title, setTitle] = useState(initial.title);
  const [authorName, setAuthorName] = useState(initial.authorName);
  const initialIsPreset = THEME_VALUES.has(initial.theme);
  const [themeMode, setThemeMode] = useState<"preset" | "custom">(
    initialIsPreset ? "preset" : "custom",
  );
  const [presetTheme, setPresetTheme] = useState(
    initialIsPreset ? initial.theme : (THEME_OPTIONS[0]?.value ?? DEFAULT_THEME),
  );
  const [customTheme, setCustomTheme] = useState(initialIsPreset ? "" : initial.theme);
  const [size, setSize] = useState<BookSize>(initial.size);
  const [numPages, setNumPages] = useState(initial.numPages);
  const [generationMode, setGenerationMode] = useState<GenerationMode>(
    initial.generationMode,
  );
  const [loraUrl, setLoraUrl] = useState<string | undefined>(initial.loraUrl);
  const [loraTriggerPhrase, setLoraTriggerPhrase] = useState<string | undefined>(
    initial.loraTriggerPhrase,
  );
  const [files, setFiles] = useState<File[]>([]);

  const resolvedTheme = themeMode === "preset" ? presetTheme : customTheme.trim();
  const canContinue =
    title.trim() !== "" && authorName.trim() !== "" && resolvedTheme !== "" && !isBusy;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canContinue) {
      return;
    }
    onSubmit(
      {
        title: title.trim(),
        authorName: authorName.trim(),
        theme: resolvedTheme,
        size,
        numPages,
        generationMode,
        ...(loraUrl !== undefined ? { loraUrl } : {}),
        ...(loraTriggerPhrase !== undefined ? { loraTriggerPhrase } : {}),
      },
      files,
    );
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Coloring book setup" className="flex flex-col gap-6">
      <section className={`${CARD_CLASS} flex flex-col gap-5`}>
        <div>
          <h2 className="text-base font-semibold">Book details</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Give your coloring book a title and author to get started.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cb-title" className={LABEL_CLASS}>
              Book title <span className="text-destructive">*</span>
            </label>
            <input
              id="cb-title"
              type="text"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
              }}
              placeholder="My Amazing Coloring Book"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="cb-author" className={LABEL_CLASS}>
              Author name <span className="text-destructive">*</span>
            </label>
            <input
              id="cb-author"
              type="text"
              value={authorName}
              onChange={(event) => {
                setAuthorName(event.target.value);
              }}
              placeholder="Your name"
              className={FIELD_CLASS}
            />
          </div>
        </div>
      </section>

      <section className={`${CARD_CLASS} flex flex-col gap-5`}>
        <div>
          <h2 className="text-base font-semibold">Theme &amp; format</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick a theme (or describe your own) and choose the page format.
          </p>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className={LABEL_CLASS}>Theme</legend>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="radio"
                name="themeMode"
                checked={themeMode === "preset"}
                onChange={() => {
                  setThemeMode("preset");
                }}
                className="accent-primary"
              />
              Choose a preset
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="radio"
                name="themeMode"
                checked={themeMode === "custom"}
                onChange={() => {
                  setThemeMode("custom");
                }}
                className="accent-primary"
              />
              Describe my own
            </label>
          </div>
          {themeMode === "preset" ? (
            <select
              aria-label="Preset theme"
              value={presetTheme}
              onChange={(event) => {
                setPresetTheme(event.target.value);
              }}
              className={FIELD_CLASS}
            >
              {THEME_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <textarea
              aria-label="Custom theme"
              rows={3}
              value={customTheme}
              onChange={(event) => {
                setCustomTheme(event.target.value);
              }}
              placeholder="e.g. Cozy cottages in an enchanted forest, with woodland creatures"
              className={`${FIELD_CLASS} resize-none`}
            />
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cb-size" className={LABEL_CLASS}>
              Page size
            </label>
            <select
              id="cb-size"
              value={size}
              onChange={(event) => {
                setSize(event.target.value as BookSize);
              }}
              className={FIELD_CLASS}
            >
              {SIZE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cb-pages" className={LABEL_CLASS}>
              Number of pages: <span className="font-semibold text-foreground">{numPages}</span>
            </label>
            <input
              id="cb-pages"
              type="range"
              min={MIN_PAGES}
              max={MAX_PAGES}
              step={1}
              value={numPages}
              onChange={(event) => {
                setNumPages(Number(event.target.value));
              }}
              className="mt-3 block w-full accent-primary"
            />
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>{MIN_PAGES}</span>
              <span>{MAX_PAGES}</span>
            </div>
          </div>
        </div>
      </section>

      <section className={`${CARD_CLASS} flex flex-col gap-5`}>
        <div>
          <h2 className="text-base font-semibold">How to build the pages</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate everything at once, or craft each page yourself.
          </p>
        </div>

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Generation mode</legend>
          {GENERATION_MODE_OPTIONS.map((option) => {
            const selected = generationMode === option.value;
            return (
              <label
                key={option.value}
                className={`flex cursor-pointer flex-col gap-1 rounded-lg border p-4 transition-colors ${
                  selected
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-input hover:bg-muted"
                }`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="generationMode"
                    value={option.value}
                    checked={selected}
                    onChange={() => {
                      setGenerationMode(option.value);
                    }}
                    className="accent-primary"
                  />
                  <span className="text-sm font-semibold text-foreground">{option.label}</span>
                </span>
                <span className="pl-6 text-xs text-muted-foreground">{option.description}</span>
              </label>
            );
          })}
        </fieldset>

        <div>
          <label htmlFor="cb-photos" className={LABEL_CLASS}>
            Reference photos <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="cb-photos"
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => {
              setFiles(Array.from(event.target.files ?? []));
            }}
            className="mt-1 block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Uploaded photos become the first pages, converted to clean line art.
          </p>
          {files.length > 0 ? (
            <p className="mt-2 flex items-center gap-2 text-xs text-foreground">
              {files.length} photo{files.length === 1 ? "" : "s"} selected
              <button
                type="button"
                onClick={() => {
                  setFiles([]);
                }}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                Clear
              </button>
            </p>
          ) : null}
        </div>

        <LoraSelector
          loras={loras}
          isLoading={lorasLoading}
          selectedLoraUrl={loraUrl}
          onSelect={(lora) => {
            if (lora === null) {
              setLoraUrl(undefined);
              setLoraTriggerPhrase(undefined);
              return;
            }
            setLoraUrl(lora.loraUrl);
            setLoraTriggerPhrase(lora.triggerPhrase ?? undefined);
          }}
        />
      </section>

      <div className="flex flex-col gap-2">
        <button type="submit" disabled={!canContinue} className={PRIMARY_BUTTON}>
          {isBusy ? "Saving…" : "Continue to cover"}
        </button>
        {title.trim() === "" || authorName.trim() === "" ? (
          <p className="text-center text-xs text-muted-foreground">
            Add a title and author to continue.
          </p>
        ) : null}
      </div>
    </form>
  );
}
