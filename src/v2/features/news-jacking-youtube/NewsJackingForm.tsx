/**
 * @file News-Jacking YouTube brief form — presentational; owns only local input state.
 * @layer feature:news-jacking-youtube (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the project setup (name/niche/brand voice), runs a
 * news search, lets the user pick an article, and assembles a script brief. It
 * never fetches or mutates — the page owns every request lifecycle and passes
 * pending flags back down to disable inputs.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type {
  BrandVoiceOption,
  CreateProjectInput,
  NewsArticle,
  NewsSearchInput,
  ScriptType,
} from "./api";
import {
  DEFAULT_SCRIPT_TYPE,
  DEFAULT_TARGET_DURATION,
  SCRIPT_TYPES,
  SCRIPT_TYPE_LABELS,
  TARGET_DURATIONS,
} from "./constants";

/** A script brief assembled by the form and handed to the page. */
export interface ScriptBrief {
  /** The selected news article to jack. */
  readonly newsArticle: NewsArticle;
  /** Target script format. */
  readonly scriptType: ScriptType;
  /** Optional unique angle. */
  readonly angle: string;
  /** Target duration (only used for long-form). */
  readonly targetDuration: string;
}

/** Props for {@link NewsJackingForm}. */
export interface NewsJackingFormProps {
  /** Signed-in user id; when null the create action is disabled. */
  userId: string | null;
  /** Brand voices available to attach to a new project. */
  brandVoices: readonly BrandVoiceOption[];
  /** Articles found by the most recent search (empty before searching). */
  articles: readonly NewsArticle[];
  /** True while a project is being created. */
  isCreating: boolean;
  /** True while a news search is in flight. */
  isSearching: boolean;
  /** True while a script is being generated. */
  isGenerating: boolean;
  /** Niche of the currently selected project (empty when none is selected). */
  niche: string;
  /** Whether a project is selected (gates news + generation controls). */
  hasProject: boolean;
  /** Called with a complete brief when a new project should be created. */
  onCreateProject: (input: Omit<CreateProjectInput, "userId">) => void;
  /** Called with the search brief when the user runs a news search. */
  onSearch: (input: NewsSearchInput) => void;
  /** Called with the assembled brief when the user generates a script. */
  onGenerate: (brief: ScriptBrief) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";
const PRIMARY_BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
const SUBTLE_BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

const DATE_RANGES: readonly { readonly value: string; readonly label: string; readonly days: number }[] = [
  { value: "today", label: "Today", days: 0 },
  { value: "3days", label: "Last 3 days", days: 3 },
  { value: "week", label: "Last week", days: 7 },
];

/** Formats a "days ago" offset as a YYYY-MM-DD lower bound. */
function fromDate(days: number): string {
  const now = new Date();
  now.setDate(now.getDate() - days);
  return now.toISOString().split("T")[0] ?? "";
}

/** Controlled brief form for the news-jacking workflow. */
export function NewsJackingForm({
  userId,
  brandVoices,
  articles,
  isCreating,
  isSearching,
  isGenerating,
  niche,
  hasProject,
  onCreateProject,
  onSearch,
  onGenerate,
}: NewsJackingFormProps): ReactElement {
  const [projectName, setProjectName] = useState("");
  const [projectNiche, setProjectNiche] = useState("");
  const [brandVoiceId, setBrandVoiceId] = useState("");

  const [keywords, setKeywords] = useState(niche);
  const [dateRange, setDateRange] = useState("3days");

  const [selected, setSelected] = useState<NewsArticle | null>(null);
  const [scriptType, setScriptType] = useState<ScriptType>(DEFAULT_SCRIPT_TYPE);
  const [angle, setAngle] = useState("");
  const [targetDuration, setTargetDuration] = useState(DEFAULT_TARGET_DURATION);

  const canCreate = projectName.trim().length > 0 && projectNiche.trim().length > 0 && userId !== null;

  function handleCreate(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canCreate || isCreating) {
      return;
    }
    onCreateProject({
      projectName: projectName.trim(),
      niche: projectNiche.trim(),
      brandVoiceId: brandVoiceId === "" ? null : brandVoiceId,
    });
    setProjectName("");
    setProjectNiche("");
    setBrandVoiceId("");
  }

  function handleSearch(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSearching) {
      return;
    }
    const days = DATE_RANGES.find((range) => range.value === dateRange)?.days ?? 3;
    onSearch({ query: keywords.trim() === "" ? niche : keywords.trim(), fromDate: fromDate(days) });
  }

  function handleGenerate(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (selected === null || isGenerating) {
      return;
    }
    onGenerate({ newsArticle: selected, scriptType, angle: angle.trim(), targetDuration });
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={handleCreate}
        aria-label="Create project"
        className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground"
      >
        <h2 className="text-base font-semibold">New project</h2>
        <div>
          <label htmlFor="nj-name" className={LABEL_CLASS}>
            Project name <span className="text-destructive">*</span>
          </label>
          <input
            id="nj-name"
            name="projectName"
            value={projectName}
            onChange={(event) => {
              setProjectName(event.target.value);
            }}
            placeholder="e.g. Tech News Commentary"
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <label htmlFor="nj-niche" className={LABEL_CLASS}>
            Your niche or topic <span className="text-destructive">*</span>
          </label>
          <input
            id="nj-niche"
            name="niche"
            value={projectNiche}
            onChange={(event) => {
              setProjectNiche(event.target.value);
            }}
            placeholder="e.g. AI and technology, personal finance"
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <label htmlFor="nj-brand-voice" className={LABEL_CLASS}>
            Brand voice (optional)
          </label>
          <select
            id="nj-brand-voice"
            name="brandVoice"
            value={brandVoiceId}
            onChange={(event) => {
              setBrandVoiceId(event.target.value);
            }}
            className={FIELD_CLASS}
          >
            <option value="">No brand voice</option>
            {brandVoices.map((voice) => (
              <option key={voice.id} value={voice.id}>
                {voice.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={!canCreate || isCreating} className={PRIMARY_BUTTON_CLASS}>
          {isCreating ? "Creating project…" : "Create project"}
        </button>
      </form>

      {hasProject && (
        <>
          <form
            onSubmit={handleSearch}
            aria-label="Find news"
            className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground"
          >
            <h2 className="text-base font-semibold">Find trending news</h2>
            <div>
              <label htmlFor="nj-keywords" className={LABEL_CLASS}>
                Search keywords
              </label>
              <input
                id="nj-keywords"
                name="keywords"
                value={keywords}
                onChange={(event) => {
                  setKeywords(event.target.value);
                }}
                placeholder="e.g. AI technology, crypto news"
                className={FIELD_CLASS}
              />
            </div>
            <div>
              <label htmlFor="nj-date-range" className={LABEL_CLASS}>
                Date range
              </label>
              <select
                id="nj-date-range"
                name="dateRange"
                value={dateRange}
                onChange={(event) => {
                  setDateRange(event.target.value);
                }}
                className={FIELD_CLASS}
              >
                {DATE_RANGES.map((range) => (
                  <option key={range.value} value={range.value}>
                    {range.label}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={isSearching} className={SUBTLE_BUTTON_CLASS}>
              {isSearching ? "Searching…" : "Find news"}
            </button>
          </form>

          {articles.length > 0 && (
            <div className="flex flex-col gap-3 rounded-lg border bg-card p-6 text-card-foreground">
              <h2 className="text-base font-semibold">Select an article to news-jack</h2>
              <ul className="flex flex-col gap-2" aria-label="News articles">
                {articles.map((article) => {
                  const isChosen = selected?.url === article.url;
                  return (
                    <li key={article.url}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(article);
                        }}
                        aria-pressed={isChosen}
                        className={`flex w-full flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          isChosen ? "border-primary bg-primary/5" : "hover:bg-muted"
                        }`}
                      >
                        <span className="text-xs text-muted-foreground">{article.source}</span>
                        <span className="text-sm font-medium text-foreground">{article.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {selected !== null && (
            <form
              onSubmit={handleGenerate}
              aria-label="Script configuration"
              className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground"
            >
              <h2 className="text-base font-semibold">Script configuration</h2>
              <fieldset className="flex flex-col gap-2">
                <legend className={LABEL_CLASS}>Script type</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {SCRIPT_TYPES.map((type) => {
                    const isActive = scriptType === type.value;
                    return (
                      <button
                        key={type.value}
                        type="button"
                        onClick={() => {
                          setScriptType(type.value);
                        }}
                        aria-pressed={isActive}
                        className={`flex flex-col items-start gap-0.5 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          isActive ? "border-primary bg-primary/5" : "hover:bg-muted"
                        }`}
                      >
                        <span className="text-sm font-medium text-foreground">{type.label}</span>
                        <span className="text-xs text-muted-foreground">{type.description}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {scriptType === "long_form" && (
                <div>
                  <label htmlFor="nj-duration" className={LABEL_CLASS}>
                    Target duration
                  </label>
                  <select
                    id="nj-duration"
                    name="targetDuration"
                    value={targetDuration}
                    onChange={(event) => {
                      setTargetDuration(event.target.value);
                    }}
                    className={FIELD_CLASS}
                  >
                    {TARGET_DURATIONS.map((duration) => (
                      <option key={duration} value={duration}>
                        {duration}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="nj-angle" className={LABEL_CLASS}>
                  Your unique angle (optional)
                </label>
                <textarea
                  id="nj-angle"
                  name="angle"
                  rows={3}
                  value={angle}
                  onChange={(event) => {
                    setAngle(event.target.value);
                  }}
                  placeholder="e.g. contrarian take, beginner-friendly explainer"
                  className={FIELD_CLASS}
                />
              </div>

              <button type="submit" disabled={isGenerating} className={PRIMARY_BUTTON_CLASS}>
                {isGenerating
                  ? "Generating script…"
                  : `Generate ${SCRIPT_TYPE_LABELS[scriptType]} script`}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
