/**
 * @file Book Cover Generator brief form — presentational; owns only local input state.
 * @layer feature:book-cover-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the book details and hands a complete
 * {@link BookCoverInput} to the page via `onGenerate`. It never fetches or
 * mutates — the page owns the request lifecycle and passes `isGenerating` back
 * down to disable submit and label progress. Only the title is required; genre
 * and style start on sensible defaults so nothing is a dead end.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { BookCoverInput } from "./api";
import { DEFAULT_GENRE, DEFAULT_STYLE, GENRE_OPTIONS, STYLE_OPTIONS } from "./constants";

/** Props for {@link BookCoverForm}. */
export interface BookCoverFormProps {
  /** True while a cover is being generated. */
  isGenerating: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onGenerate: (input: BookCoverInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Controlled details form; a non-empty title gates the submit button. */
export function BookCoverForm({ isGenerating, onGenerate }: BookCoverFormProps): ReactElement {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState(DEFAULT_GENRE);
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const [additionalDetails, setAdditionalDetails] = useState("");

  const hasTitle = title.trim().length > 0;
  const canGenerate = hasTitle && !isGenerating;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canGenerate) {
      return;
    }
    onGenerate({
      title: title.trim(),
      author: author.trim(),
      genre,
      style,
      additionalDetails: additionalDetails.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Book details" className="flex flex-col gap-6">
      <div className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground">
        <div>
          <h2 className="text-base font-semibold">Book details</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Only a title is required — the rest fine-tunes the artwork.
          </p>
        </div>

        <div>
          <label htmlFor="bc-title" className={LABEL_CLASS}>
            Book title <span className="text-destructive">*</span>
          </label>
          <input
            id="bc-title"
            name="title"
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
            placeholder="e.g. The Midnight Library"
            className={FIELD_CLASS}
          />
        </div>

        <div>
          <label htmlFor="bc-author" className={LABEL_CLASS}>
            Author name
          </label>
          <input
            id="bc-author"
            name="author"
            type="text"
            value={author}
            onChange={(event) => {
              setAuthor(event.target.value);
            }}
            placeholder="Your name or pen name"
            className={FIELD_CLASS}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bc-genre" className={LABEL_CLASS}>
              Genre
            </label>
            <select
              id="bc-genre"
              name="genre"
              value={genre}
              onChange={(event) => {
                setGenre(event.target.value);
              }}
              className={FIELD_CLASS}
            >
              {GENRE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bc-style" className={LABEL_CLASS}>
              Cover style
            </label>
            <select
              id="bc-style"
              name="style"
              value={style}
              onChange={(event) => {
                setStyle(event.target.value);
              }}
              className={FIELD_CLASS}
            >
              {STYLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="bc-details" className={LABEL_CLASS}>
            Additional details <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="bc-details"
            name="additionalDetails"
            rows={4}
            value={additionalDetails}
            onChange={(event) => {
              setAdditionalDetails(event.target.value);
            }}
            placeholder="Describe colors, mood, imagery, or specific elements you want on the cover."
            className={`${FIELD_CLASS} resize-none`}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="submit"
          disabled={!canGenerate}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating ? "Generating cover…" : "Generate book cover"}
        </button>
        {!isGenerating && !hasTitle && (
          <p className="text-center text-xs text-muted-foreground">
            Add a book title to continue.
          </p>
        )}
      </div>
    </form>
  );
}
