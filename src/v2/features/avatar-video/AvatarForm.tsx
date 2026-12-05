/**
 * @file Avatar Video brief form — presentational; owns only local input state.
 * @layer feature:avatar-video (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief and hands a complete {@link AvatarInput}
 * to the page via `onGenerate`. It never fetches or mutates — the page owns the
 * upload and request lifecycle and passes state (image/audio URLs, `isPending`,
 * `isUploading`) back down. File selection is delegated to the page via
 * `onSelectImage` / `onSelectAudio` so uploads happen in one place (the page).
 */
import { useState, type ChangeEvent, type SubmitEvent, type ReactElement } from "react";
import type { AvatarInput, AvatarVoice, TalkingStyle } from "./api";
import {
  ASPECT_RATIOS,
  DEFAULT_ASPECT_RATIO,
  DEFAULT_RESOLUTION,
  DEFAULT_TALKING_STYLE,
  RESOLUTIONS,
  TALKING_STYLES,
} from "./constants";

/** Props for {@link AvatarForm}. */
export interface AvatarFormProps {
  /** Public URL of the uploaded portrait, or null before upload. */
  imageUrl: string | null;
  /** Public URL of the uploaded audio clip, or null before upload. */
  audioUrl: string | null;
  /** True while an asset upload is in flight. */
  isUploading: boolean;
  /** True while a generation request is in flight. */
  isPending: boolean;
  /** Called when the user picks a portrait image file. */
  onSelectImage: (file: File) => void;
  /** Called when the user picks an audio clip file. */
  onSelectAudio: (file: File) => void;
  /** Called with the assembled brief when the form is submitted. */
  onGenerate: (input: AvatarInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

const MAX_PROMPT_LENGTH = 2000;

/**
 * A minimal voice choice the form can assemble without a voices catalog. The
 * page may later replace this with a live picker; the shape matches
 * {@link AvatarVoice}.
 */
const DEFAULT_VOICE: AvatarVoice = { name: "Melissa", displayName: "Melissa", voiceId: "" };

/** Controlled brief form; a portrait plus a script (or audio) gates submit. */
export function AvatarForm({
  imageUrl,
  audioUrl,
  isUploading,
  isPending,
  onSelectImage,
  onSelectAudio,
  onGenerate,
}: AvatarFormProps): ReactElement {
  const [useAudio, setUseAudio] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [talkingStyle, setTalkingStyle] = useState<TalkingStyle>(DEFAULT_TALKING_STYLE);
  const [resolution, setResolution] = useState(DEFAULT_RESOLUTION);
  const [aspectRatio, setAspectRatio] = useState(DEFAULT_ASPECT_RATIO);

  const hasScript = useAudio ? audioUrl !== null : prompt.trim().length > 0;
  const canSubmit = imageUrl !== null && hasScript && !isPending && !isUploading;

  function handleImageChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (file !== undefined) {
      onSelectImage(file);
    }
  }

  function handleAudioChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (file !== undefined) {
      onSelectAudio(file);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onGenerate({
      imageUrl,
      useAudio,
      prompt,
      voice: useAudio ? null : DEFAULT_VOICE,
      audioUrl,
      talkingStyle,
      resolution,
      aspectRatio,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Avatar video brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="av-image" className={LABEL_CLASS}>
          Portrait photo <span className="text-destructive">*</span>
        </label>
        <input
          id="av-image"
          name="image"
          type="file"
          accept="image/*"
          onChange={handleImageChange}
          className={FIELD_CLASS}
        />
        {isUploading && (
          <p className="mt-1 text-xs text-muted-foreground" role="status">
            Uploading…
          </p>
        )}
        {imageUrl !== null && !isUploading && (
          <p className="mt-1 text-xs text-muted-foreground">Portrait ready.</p>
        )}
      </div>

      <label
        htmlFor="av-use-audio"
        className="flex items-center justify-between gap-4 rounded-lg border p-4"
      >
        <span className="flex flex-col gap-0.5">
          <span className={LABEL_CLASS}>Use audio clip</span>
          <span className="text-xs text-muted-foreground">
            Speak from an uploaded audio file instead of text.
          </span>
        </span>
        <input
          id="av-use-audio"
          type="checkbox"
          checked={useAudio}
          onChange={(event) => {
            setUseAudio(event.target.checked);
          }}
          className="h-4 w-4 cursor-pointer accent-primary"
        />
      </label>

      {useAudio ? (
        <div>
          <label htmlFor="av-audio" className={LABEL_CLASS}>
            Audio clip <span className="text-destructive">*</span>
          </label>
          <input
            id="av-audio"
            name="audio"
            type="file"
            accept="audio/*"
            onChange={handleAudioChange}
            className={FIELD_CLASS}
          />
          {audioUrl !== null && !isUploading && (
            <p className="mt-1 text-xs text-muted-foreground">Audio ready.</p>
          )}
        </div>
      ) : (
        <div>
          <label htmlFor="av-prompt" className={LABEL_CLASS}>
            Script <span className="text-destructive">*</span>
          </label>
          <textarea
            id="av-prompt"
            name="prompt"
            rows={5}
            maxLength={MAX_PROMPT_LENGTH}
            value={prompt}
            onChange={(event) => {
              setPrompt(event.target.value);
            }}
            placeholder="e.g. Hi there! Welcome to our channel."
            className={FIELD_CLASS}
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">
            {prompt.length.toString()}/{MAX_PROMPT_LENGTH.toString()}
          </p>
        </div>
      )}

      <div>
        <label htmlFor="av-talking-style" className={LABEL_CLASS}>
          Talking style
        </label>
        <select
          id="av-talking-style"
          name="talkingStyle"
          value={talkingStyle}
          onChange={(event) => {
            setTalkingStyle(event.target.value as TalkingStyle);
          }}
          className={FIELD_CLASS}
        >
          {TALKING_STYLES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="av-resolution" className={LABEL_CLASS}>
          Resolution
        </label>
        <select
          id="av-resolution"
          name="resolution"
          value={resolution}
          onChange={(event) => {
            setResolution(event.target.value);
          }}
          className={FIELD_CLASS}
        >
          {RESOLUTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="av-aspect-ratio" className={LABEL_CLASS}>
          Aspect ratio
        </label>
        <select
          id="av-aspect-ratio"
          name="aspectRatio"
          value={aspectRatio}
          onChange={(event) => {
            setAspectRatio(event.target.value);
          }}
          className={FIELD_CLASS}
        >
          {ASPECT_RATIOS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Generating video…" : "Generate Avatar Video"}
      </button>
    </form>
  );
}
