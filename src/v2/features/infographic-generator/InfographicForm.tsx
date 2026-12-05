/**
 * @file Infographic Generator brief form — presentational; owns only local input state.
 * @layer feature:infographic-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief (content + style + size) and hands a
 * complete {@link InfographicInput} to the page via `onGenerate`. It never
 * fetches or mutates — the page owns the request lifecycle and passes
 * `isProcessing`/`isGenerating` back down to disable submit and label progress.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { InfographicInput } from "./api";
import {
  DEFAULT_SIZE,
  SIZE_PRESETS,
  STYLE_CATEGORIES,
  STYLE_TEMPLATES,
  type StyleCategory,
} from "./constants";

/** Props for {@link InfographicForm}. */
export interface InfographicFormProps {
  /** True while the content-extraction step is in flight. */
  isProcessing: boolean;
  /** True while the image-render step is in flight. */
  isGenerating: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onGenerate: (input: InfographicInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function StepBadge({ children }: { children: string }): ReactElement {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {children}
    </span>
  );
}

/** Controlled brief form; content + style gate the submit button. */
export function InfographicForm({
  isProcessing,
  isGenerating,
  onGenerate,
}: InfographicFormProps): ReactElement {
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<StyleCategory>("classic");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState(DEFAULT_SIZE);

  const busy = isProcessing || isGenerating;
  const canGenerate = content.trim().length > 0 && selectedStyle !== null && !busy;

  const nextStepHint =
    content.trim().length === 0
      ? "Add your content to continue."
      : selectedStyle === null
        ? "Choose a style to continue."
        : null;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy || selectedStyle === null || content.trim().length === 0) {
      return;
    }
    onGenerate({ content, styleId: selectedStyle, sizeId: selectedSize });
  }

  function submitLabel(): string {
    if (isProcessing) {
      return "Extracting content…";
    }
    if (isGenerating) {
      return "Generating infographic…";
    }
    return "Generate infographic";
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Infographic brief"
      className="flex flex-col gap-6"
    >
      {/* Step 1: Content */}
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-6 text-card-foreground">
        <div className="flex items-center gap-2">
          <StepBadge>1</StepBadge>
          <h2 className="text-base font-semibold">Add your content</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Paste an article, bullet points, or stats. AI pulls out the key points for you.
        </p>
        <div>
          <label htmlFor="ig-content" className="sr-only">
            Content
          </label>
          <textarea
            id="ig-content"
            name="content"
            rows={8}
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
            }}
            placeholder="Paste your content here. The AI will extract the key points and turn them into an infographic."
            className={`${FIELD_CLASS} resize-none`}
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">
            {content.length.toLocaleString()} characters
          </p>
        </div>
      </div>

      {/* Step 2: Visual style */}
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-6 text-card-foreground">
        <div className="flex items-center gap-2">
          <StepBadge>2</StepBadge>
          <h2 className="text-base font-semibold">Choose a style</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Pick the visual style for your infographic.
        </p>

        <div role="tablist" aria-label="Style categories" className="grid grid-cols-5 gap-1">
          {STYLE_CATEGORIES.map((cat) => {
            const isActive = category === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setCategory(cat.value);
                }}
                className={`rounded-md px-1 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="mt-2 grid grid-cols-2 gap-3">
          {STYLE_TEMPLATES[category].map((style) => {
            const isSelected = selectedStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => {
                  setSelectedStyle(style.id);
                }}
                aria-pressed={isSelected}
                className={`relative flex flex-col items-stretch gap-0 rounded-lg border-2 p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/60"
                }`}
              >
                {isSelected && (
                  <span className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <span aria-hidden="true" className="text-xs">
                      ✓
                    </span>
                  </span>
                )}
                <span className="mb-2 flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted">
                  <img
                    src={style.thumbnail}
                    alt={style.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </span>
                <span className="mb-1 text-sm font-medium text-foreground">{style.name}</span>
                <span className="line-clamp-2 text-xs font-normal text-muted-foreground">
                  {style.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Output size */}
      <fieldset className="flex flex-col gap-3 rounded-lg border bg-card p-6 text-card-foreground">
        <legend className="flex items-center gap-2">
          <StepBadge>3</StepBadge>
          <span className="text-base font-semibold">Set the size</span>
        </legend>
        <p className="text-sm text-muted-foreground">
          Choose the dimensions that fit where you&apos;ll share it.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {SIZE_PRESETS.map((size) => {
            const isSelected = selectedSize === size.id;
            return (
              <label
                key={size.id}
                htmlFor={`ig-size-${size.id}`}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:border-primary/50 ${
                  isSelected ? "border-primary bg-primary/5" : "border-border"
                }`}
              >
                <input
                  type="radio"
                  id={`ig-size-${size.id}`}
                  name="ig-size"
                  value={size.id}
                  checked={isSelected}
                  onChange={() => {
                    setSelectedSize(size.id);
                  }}
                  className="mt-0.5 h-4 w-4 cursor-pointer accent-primary"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-foreground">{size.name}</span>
                  <span className="text-xs text-muted-foreground">{size.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Generate */}
      <div className="flex flex-col gap-2">
        <button
          type="submit"
          disabled={!canGenerate}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitLabel()}
        </button>
        {!busy && nextStepHint !== null && (
          <p className="text-center text-xs text-muted-foreground">{nextStepHint}</p>
        )}
      </div>
    </form>
  );
}
