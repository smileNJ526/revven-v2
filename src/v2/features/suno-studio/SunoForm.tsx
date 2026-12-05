/**
 * @file Suno Studio brief form — presentational; owns only local input state.
 * @layer feature:suno-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief for the active mode ("music" or
 * "lyrics") and hands a complete input to the page via `onGenerateMusic` /
 * `onGenerateLyrics`. It never fetches or mutates — the page owns the request
 * lifecycle and passes `isPending` back down to disable submit.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { LyricsInput, MusicInput } from "./api";
import {
  MAX_CUSTOM_PROMPT_LENGTH,
  MAX_DEFAULT_PROMPT_LENGTH,
  MAX_LYRICS_PROMPT_LENGTH,
  MAX_STYLE_LENGTH,
  MIN_PROMPT_LENGTH,
} from "./constants";

/** Which sub-tool the form is currently editing. */
export type SunoMode = "music" | "lyrics";

/** Props for {@link SunoForm}. */
export interface SunoFormProps {
  /** The active sub-tool. */
  mode: SunoMode;
  /** Called when the mode tab changes. */
  onModeChange: (mode: SunoMode) => void;
  /** True while a request is in flight (disables submit). */
  isPending: boolean;
  /** Called with the assembled music brief when submitting in music mode. */
  onGenerateMusic: (input: MusicInput) => void;
  /** Called with the assembled lyrics brief when submitting in lyrics mode. */
  onGenerateLyrics: (input: LyricsInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Controlled brief form; a valid prompt gates the submit button. */
export function SunoForm({
  mode,
  onModeChange,
  isPending,
  onGenerateMusic,
  onGenerateLyrics,
}: SunoFormProps): ReactElement {
  const [prompt, setPrompt] = useState("");
  const [customMode, setCustomMode] = useState(false);
  const [instrumental, setInstrumental] = useState(false);
  const [lyrics, setLyrics] = useState("");
  const [style, setStyle] = useState("");
  const [title, setTitle] = useState("");
  const [lyricsPrompt, setLyricsPrompt] = useState("");

  const maxPromptLength = customMode ? MAX_CUSTOM_PROMPT_LENGTH : MAX_DEFAULT_PROMPT_LENGTH;

  const musicValid =
    prompt.trim().length >= MIN_PROMPT_LENGTH &&
    (!customMode || (style.trim() !== "" && lyrics.trim() !== ""));
  const lyricsValid = lyricsPrompt.trim().length >= MIN_PROMPT_LENGTH;
  const canSubmit = (mode === "music" ? musicValid : lyricsValid) && !isPending;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    if (mode === "music") {
      onGenerateMusic({ prompt, customMode, instrumental, lyrics, style, title });
    } else {
      onGenerateLyrics({ prompt: lyricsPrompt });
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Suno brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div
        role="tablist"
        aria-label="Suno mode"
        className="flex gap-1 rounded-lg border bg-muted/30 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "music"}
          onClick={() => {
            onModeChange("music");
          }}
          className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            mode === "music"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Music
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "lyrics"}
          onClick={() => {
            onModeChange("lyrics");
          }}
          className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            mode === "lyrics"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Lyrics
        </button>
      </div>

      {mode === "music" ? (
        <>
          <div>
            <label htmlFor="ss-prompt" className={LABEL_CLASS}>
              Music description <span className="text-destructive">*</span>
            </label>
            <textarea
              id="ss-prompt"
              name="prompt"
              rows={4}
              maxLength={maxPromptLength}
              value={prompt}
              onChange={(event) => {
                setPrompt(event.target.value);
              }}
              placeholder="A calm and relaxing piano track with soft melodies, perfect for studying…"
              className={FIELD_CLASS}
            />
            <p className="mt-1 text-right text-xs text-muted-foreground">
              {prompt.length.toString()}/{maxPromptLength.toString()}
            </p>
          </div>

          <label
            htmlFor="ss-custom"
            className="flex items-center justify-between gap-4 rounded-lg border p-4"
          >
            <span className="flex flex-col gap-0.5">
              <span className={LABEL_CLASS}>Custom mode</span>
              <span className="text-xs text-muted-foreground">
                Provide exact lyrics and a style; the AI sings them verbatim.
              </span>
            </span>
            <input
              id="ss-custom"
              type="checkbox"
              checked={customMode}
              onChange={(event) => {
                setCustomMode(event.target.checked);
              }}
              className="h-4 w-4 cursor-pointer accent-primary"
            />
          </label>

          {customMode && (
            <>
              <div>
                <label htmlFor="ss-lyrics" className={LABEL_CLASS}>
                  Lyrics <span className="text-destructive">*</span>
                </label>
                <textarea
                  id="ss-lyrics"
                  name="lyrics"
                  rows={5}
                  maxLength={MAX_CUSTOM_PROMPT_LENGTH}
                  value={lyrics}
                  onChange={(event) => {
                    setLyrics(event.target.value);
                  }}
                  placeholder="[Verse 1]…"
                  className={FIELD_CLASS}
                />
              </div>
              <div>
                <label htmlFor="ss-style" className={LABEL_CLASS}>
                  Style <span className="text-destructive">*</span>
                </label>
                <input
                  id="ss-style"
                  name="style"
                  type="text"
                  maxLength={MAX_STYLE_LENGTH}
                  value={style}
                  onChange={(event) => {
                    setStyle(event.target.value);
                  }}
                  placeholder="soulful female voice, jazz and blues feel"
                  className={FIELD_CLASS}
                />
              </div>
              <div>
                <label htmlFor="ss-title" className={LABEL_CLASS}>
                  Title
                </label>
                <input
                  id="ss-title"
                  name="title"
                  type="text"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                  }}
                  placeholder="Optional track title"
                  className={FIELD_CLASS}
                />
              </div>
            </>
          )}

          <label
            htmlFor="ss-instrumental"
            className="flex items-center justify-between gap-4 rounded-lg border p-4"
          >
            <span className="flex flex-col gap-0.5">
              <span className={LABEL_CLASS}>Instrumental</span>
              <span className="text-xs text-muted-foreground">
                Generate music without vocals.
              </span>
            </span>
            <input
              id="ss-instrumental"
              type="checkbox"
              checked={instrumental}
              onChange={(event) => {
                setInstrumental(event.target.checked);
              }}
              className="h-4 w-4 cursor-pointer accent-primary"
            />
          </label>
        </>
      ) : (
        <div>
          <label htmlFor="ss-lyrics-prompt" className={LABEL_CLASS}>
            Lyrics description <span className="text-destructive">*</span>
          </label>
          <textarea
            id="ss-lyrics-prompt"
            name="lyricsPrompt"
            rows={5}
            maxLength={MAX_LYRICS_PROMPT_LENGTH}
            value={lyricsPrompt}
            onChange={(event) => {
              setLyricsPrompt(event.target.value);
            }}
            placeholder="Describe the theme, mood, or story you want in your lyrics."
            className={FIELD_CLASS}
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">
            {lyricsPrompt.length.toString()}/{MAX_LYRICS_PROMPT_LENGTH.toString()}
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {mode === "music"
          ? isPending
            ? "Generating music…"
            : "Generate Music"
          : isPending
            ? "Generating lyrics…"
            : "Generate Lyrics"}
      </button>
    </form>
  );
}
