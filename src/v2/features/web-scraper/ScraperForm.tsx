/**
 * @file Web Scraper brief form — presentational; owns only local input state.
 * @layer feature:web-scraper (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief and hands a complete {@link ScrapeInput}
 * to the page via `onScrape`. It never fetches or mutates — the page owns the
 * request lifecycle and passes `isPending` back down to disable submit.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import { notify } from "@/v2/components/notifications/notify";
import type { ScrapeFormat, ScrapeInput } from "./api";
import { DEFAULT_FORMAT, FORMAT_OPTIONS, WAIT_OPTIONS, isValidHttpUrl } from "./constants";

/** Props for {@link ScraperForm}. */
export interface ScraperFormProps {
  /** True while a scrape request is in flight (disables submit). */
  isPending: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onScrape: (input: ScrapeInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";
const CHECK_LABEL_CLASS =
  "flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm text-card-foreground";
const CHECK_CLASS = "h-4 w-4 cursor-pointer accent-primary";

/** Controlled brief form; a valid http(s) URL gates the submit button. */
export function ScraperForm({ isPending, onScrape }: ScraperFormProps): ReactElement {
  const [url, setUrl] = useState("");
  const [format, setFormat] = useState<ScrapeFormat>(DEFAULT_FORMAT);
  const [mainContentOnly, setMainContentOnly] = useState(true);
  const [includeScreenshots, setIncludeScreenshots] = useState(false);
  const [textOnly, setTextOnly] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(0);

  const canSubmit = url.trim().length > 0 && !isPending;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    if (!isValidHttpUrl(url)) {
      notify.danger("Invalid URL", { description: "URL must start with http:// or https://." });
      return;
    }
    onScrape({
      url,
      format,
      mainContentOnly,
      includeScreenshots,
      textOnly,
      waitSeconds,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Scrape brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="ws-url" className={LABEL_CLASS}>
          Website URL <span className="text-destructive">*</span>
        </label>
        <input
          id="ws-url"
          name="url"
          type="text"
          inputMode="url"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
          }}
          placeholder="https://example.com"
          disabled={isPending}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="ws-format" className={LABEL_CLASS}>
          Format
        </label>
        <select
          id="ws-format"
          name="format"
          value={format}
          onChange={(event) => {
            setFormat(event.target.value as ScrapeFormat);
          }}
          disabled={isPending}
          className={FIELD_CLASS}
        >
          {FORMAT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className={LABEL_CLASS}>Options</legend>
        <label htmlFor="ws-main-content" className={CHECK_LABEL_CLASS}>
          <input
            id="ws-main-content"
            type="checkbox"
            checked={mainContentOnly}
            onChange={(event) => {
              setMainContentOnly(event.target.checked);
            }}
            disabled={isPending}
            className={CHECK_CLASS}
          />
          Main content only
        </label>
        <label htmlFor="ws-screenshots" className={CHECK_LABEL_CLASS}>
          <input
            id="ws-screenshots"
            type="checkbox"
            checked={includeScreenshots}
            onChange={(event) => {
              setIncludeScreenshots(event.target.checked);
            }}
            disabled={isPending}
            className={CHECK_CLASS}
          />
          Include screenshot
        </label>
        <label htmlFor="ws-text-only" className={CHECK_LABEL_CLASS}>
          <input
            id="ws-text-only"
            type="checkbox"
            checked={textOnly}
            onChange={(event) => {
              setTextOnly(event.target.checked);
            }}
            disabled={isPending}
            className={CHECK_CLASS}
          />
          Text only
        </label>
      </fieldset>

      <div>
        <label htmlFor="ws-wait" className={LABEL_CLASS}>
          Wait before scraping
        </label>
        <select
          id="ws-wait"
          name="wait"
          value={waitSeconds.toString()}
          onChange={(event) => {
            setWaitSeconds(Number(event.target.value));
          }}
          disabled={isPending}
          className={FIELD_CLASS}
        >
          {WAIT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value.toString()}>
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
        {isPending ? "Scraping page…" : "Scrape page"}
      </button>

      <p className="text-center text-xs text-muted-foreground">Powered by Firecrawl.</p>
    </form>
  );
}
