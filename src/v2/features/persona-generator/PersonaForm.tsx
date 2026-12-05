/**
 * @file Persona Generator brief form — presentational; owns only local input state.
 * @layer feature:persona-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief and hands a complete {@link PersonaInput}
 * to the page via `onGenerate`. It never fetches or mutates — the page owns the
 * request lifecycle and passes `isPending` back down to disable submit. Industry
 * and product/service are required; everything else is optional context.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { PersonaInput } from "./api";
import { DEFAULT_PRICE_POINT, PRICE_POINTS } from "./constants";

/** Props for {@link PersonaForm}. */
export interface PersonaFormProps {
  /** True while a generation run is in flight (disables submit). */
  isPending: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onGenerate: (input: PersonaInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Controlled brief form; required industry + product/service gate submit. */
export function PersonaForm({ isPending, onGenerate }: PersonaFormProps): ReactElement {
  const [industry, setIndustry] = useState("");
  const [productService, setProductService] = useState("");
  const [pricePoint, setPricePoint] = useState(DEFAULT_PRICE_POINT);
  const [targetMarket, setTargetMarket] = useState("");
  const [currentInsights, setCurrentInsights] = useState("");
  const [geoFocus, setGeoFocus] = useState("");

  const canSubmit = industry.trim() !== "" && productService.trim() !== "" && !isPending;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onGenerate({
      industry: industry.trim(),
      productService: productService.trim(),
      pricePoint,
      targetMarket: targetMarket.trim(),
      currentInsights: currentInsights.trim(),
      geoFocus: geoFocus.trim(),
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Persona brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="pg-industry" className={LABEL_CLASS}>
          Industry <span className="text-destructive">*</span>
        </label>
        <input
          id="pg-industry"
          name="industry"
          type="text"
          value={industry}
          onChange={(event) => {
            setIndustry(event.target.value);
          }}
          placeholder="e.g. B2B SaaS, Real Estate"
          disabled={isPending}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="pg-product-service" className={LABEL_CLASS}>
          Product / Service <span className="text-destructive">*</span>
        </label>
        <textarea
          id="pg-product-service"
          name="productService"
          rows={3}
          value={productService}
          onChange={(event) => {
            setProductService(event.target.value);
          }}
          placeholder="What do you sell and what are the main benefits?"
          disabled={isPending}
          className={FIELD_CLASS}
        />
      </div>

      <fieldset className="flex flex-col gap-2" disabled={isPending}>
        <legend className={LABEL_CLASS}>
          Price point <span className="text-destructive">*</span>
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {PRICE_POINTS.map((tier) => (
            <label
              key={tier}
              className={`flex cursor-pointer items-center justify-center rounded-md border px-2 py-2 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-ring ${
                pricePoint === tier
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-input bg-background text-foreground hover:bg-muted"
              }`}
            >
              <input
                type="radio"
                name="pricePoint"
                value={tier}
                checked={pricePoint === tier}
                onChange={() => {
                  setPricePoint(tier);
                }}
                className="sr-only"
              />
              {tier}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="pg-target-market" className={LABEL_CLASS}>
          Target market <span className="text-muted-foreground">(optional)</span>
        </label>
        <input
          id="pg-target-market"
          name="targetMarket"
          type="text"
          value={targetMarket}
          onChange={(event) => {
            setTargetMarket(event.target.value);
          }}
          placeholder="e.g. Enterprise CMOs"
          disabled={isPending}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="pg-current-insights" className={LABEL_CLASS}>
          Customer insights <span className="text-muted-foreground">(optional)</span>
        </label>
        <textarea
          id="pg-current-insights"
          name="currentInsights"
          rows={2}
          value={currentInsights}
          onChange={(event) => {
            setCurrentInsights(event.target.value);
          }}
          placeholder="Demographics, pain points, or feedback…"
          disabled={isPending}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="pg-geo-focus" className={LABEL_CLASS}>
          Geographic focus <span className="text-muted-foreground">(optional)</span>
        </label>
        <input
          id="pg-geo-focus"
          name="geoFocus"
          type="text"
          value={geoFocus}
          onChange={(event) => {
            setGeoFocus(event.target.value);
          }}
          placeholder="e.g. North America, Urban"
          disabled={isPending}
          className={FIELD_CLASS}
        />
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Generating personas…" : "Generate Personas"}
      </button>
    </form>
  );
}
