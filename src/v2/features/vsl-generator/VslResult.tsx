/**
 * @file VSL Generator result — presentational script/loading/empty panel.
 * @layer feature:vsl-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * script) and delegates side effects (generate, refine, download) to the page
 * via callbacks. It owns only the local refinement-prompt input. The page owns
 * error presentation and only ever passes a script on success.
 */
import { useState, type ReactElement } from "react";

/** Props for {@link VslResult}. */
export interface VslResultProps {
  /** True while a generation/refinement request is in flight. */
  isPending: boolean;
  /** True once a project is selected (enables the generate button). */
  hasProject: boolean;
  /** The generated script, or null before the first successful run. */
  script: string | null;
  /** Called to (re)generate the script from scratch. */
  onGenerate: () => void;
  /** Called with a refinement instruction to revise the current script. */
  onRefine: (refinement: string) => void;
  /** Called to download the current script. */
  onDownload: () => void;
}

/** Renders the generated VSL script, plus loading and empty placeholders. */
export function VslResult({
  isPending,
  hasProject,
  script,
  onGenerate,
  onRefine,
  onDownload,
}: VslResultProps): ReactElement {
  const [refinement, setRefinement] = useState("");

  function handleRefine(): void {
    const trimmed = refinement.trim();
    if (trimmed === "") {
      return;
    }
    onRefine(trimmed);
    setRefinement("");
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Script</h2>
      <p className="text-sm text-muted-foreground">Your generated VSL script.</p>

      {!hasProject ? (
        <div className="mt-2 flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
          <span className="text-sm">Select or create a project to begin.</span>
        </div>
      ) : isPending ? (
        <div
          className="mt-2 flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 text-muted-foreground"
          data-testid="vsl-loading"
        >
          <span className="text-sm">Drafting your script…</span>
        </div>
      ) : script === null || script === "" ? (
        <div className="mt-2 flex flex-col gap-4">
          <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
            <span className="text-sm">Your script will appear here.</span>
          </div>
          <button
            type="button"
            onClick={onGenerate}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Generate Script
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-4">
          <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap rounded-lg border bg-background p-4 font-mono text-sm text-foreground">
            {script}
          </pre>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onGenerate}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Regenerate
            </button>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Download Script
            </button>
          </div>

          <div className="flex flex-col gap-2 rounded-lg border p-4">
            <label htmlFor="vsl-refinement" className="block text-sm font-medium text-foreground">
              Refine the script
            </label>
            <textarea
              id="vsl-refinement"
              name="refinement"
              rows={2}
              value={refinement}
              onChange={(event) => {
                setRefinement(event.target.value);
              }}
              placeholder="e.g. make the opening punchier"
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="button"
              onClick={handleRefine}
              className="inline-flex w-fit items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Refine
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
