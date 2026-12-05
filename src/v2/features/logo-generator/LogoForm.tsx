/**
 * @file Logo Generator brief form — presentational; owns only local input state.
 * @layer feature:logo-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief and hands a complete {@link LogoInput}
 * to the page via `onGenerate`. It never fetches or mutates — the page owns the
 * request lifecycle and passes `isPending` back down to disable submit.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { LogoInput } from "./api";
import {
  ASPECT_RATIOS,
  DEFAULT_LOGO_INPUT,
  ICON_STYLES,
  INDUSTRIES,
  STYLES,
  VARIATION_OPTIONS,
} from "./constants";

/** Props for {@link LogoForm}. */
export interface LogoFormProps {
  /** True while a generation request is in flight (disables submit). */
  isPending: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onGenerate: (input: LogoInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";
const SWATCH_CLASS =
  "h-10 w-14 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1";

const MAX_COMPANY_LENGTH = 50;

/** Controlled brief form; company/industry/style gate the submit button. */
export function LogoForm({ isPending, onGenerate }: LogoFormProps): ReactElement {
  const [companyName, setCompanyName] = useState(DEFAULT_LOGO_INPUT.companyName);
  const [industry, setIndustry] = useState(DEFAULT_LOGO_INPUT.industry);
  const [tagline, setTagline] = useState(DEFAULT_LOGO_INPUT.tagline);
  const [style, setStyle] = useState(DEFAULT_LOGO_INPUT.style);
  const [iconStyle, setIconStyle] = useState(DEFAULT_LOGO_INPUT.iconStyle);
  const [aiPickColors, setAiPickColors] = useState(DEFAULT_LOGO_INPUT.aiPickColors);
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_LOGO_INPUT.primaryColor ?? "#000000");
  const [secondaryColor, setSecondaryColor] = useState(DEFAULT_LOGO_INPUT.secondaryColor ?? "");
  const [additionalDetails, setAdditionalDetails] = useState(
    DEFAULT_LOGO_INPUT.additionalDetails,
  );
  const [aspectRatio, setAspectRatio] = useState(DEFAULT_LOGO_INPUT.aspectRatio);
  const [variationCount, setVariationCount] = useState(DEFAULT_LOGO_INPUT.variationCount);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const canSubmit =
    companyName.trim() !== "" && industry !== "" && style !== "" && !isPending;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onGenerate({
      companyName,
      industry,
      tagline,
      style,
      primaryColor: aiPickColors ? null : primaryColor,
      secondaryColor: aiPickColors ? null : secondaryColor,
      aiPickColors,
      iconStyle,
      additionalDetails,
      aspectRatio,
      variationCount,
      useAIEnhancement: true,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Logo brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="lg-company" className={LABEL_CLASS}>
          Company name <span className="text-destructive">*</span>
        </label>
        <input
          id="lg-company"
          name="companyName"
          type="text"
          value={companyName}
          maxLength={MAX_COMPANY_LENGTH}
          onChange={(event) => {
            setCompanyName(event.target.value);
          }}
          placeholder="e.g. Northwind Coffee"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="lg-industry" className={LABEL_CLASS}>
          Industry <span className="text-destructive">*</span>
        </label>
        <select
          id="lg-industry"
          name="industry"
          value={industry}
          onChange={(event) => {
            setIndustry(event.target.value);
          }}
          className={FIELD_CLASS}
        >
          <option value="">Select your industry</option>
          {INDUSTRIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="lg-tagline" className={LABEL_CLASS}>
          Tagline (optional)
        </label>
        <input
          id="lg-tagline"
          name="tagline"
          type="text"
          value={tagline}
          onChange={(event) => {
            setTagline(event.target.value);
          }}
          placeholder="Your brand's tagline"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="lg-style" className={LABEL_CLASS}>
          Visual style <span className="text-destructive">*</span>
        </label>
        <select
          id="lg-style"
          name="style"
          value={style}
          onChange={(event) => {
            setStyle(event.target.value);
          }}
          className={FIELD_CLASS}
        >
          <option value="">Select a style</option>
          {STYLES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label} — {item.description}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="lg-icon-style" className={LABEL_CLASS}>
          Logo type
        </label>
        <select
          id="lg-icon-style"
          name="iconStyle"
          value={iconStyle}
          onChange={(event) => {
            setIconStyle(event.target.value);
          }}
          className={FIELD_CLASS}
        >
          {ICON_STYLES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label} — {item.description}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border p-4">
        <label htmlFor="lg-ai-colors" className="flex items-center justify-between gap-4">
          <span className={LABEL_CLASS}>Let AI choose colors</span>
          <input
            id="lg-ai-colors"
            type="checkbox"
            checked={aiPickColors}
            onChange={(event) => {
              setAiPickColors(event.target.checked);
            }}
            className="h-4 w-4 cursor-pointer accent-primary"
          />
        </label>
        {aiPickColors ? (
          <p className="text-xs text-muted-foreground">
            Turn this off to pick your own primary and secondary colors.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className={LABEL_CLASS}>Primary color</span>
              <div className="mt-1 flex gap-2">
                <input
                  type="color"
                  aria-label="Pick a primary color"
                  value={primaryColor}
                  onChange={(event) => {
                    setPrimaryColor(event.target.value);
                  }}
                  className={SWATCH_CLASS}
                />
                <input
                  type="text"
                  aria-label="Primary hex color"
                  value={primaryColor}
                  onChange={(event) => {
                    setPrimaryColor(event.target.value);
                  }}
                  placeholder="#000000"
                  className={`${FIELD_CLASS} mt-0 flex-1`}
                />
              </div>
            </div>
            <div>
              <span className={LABEL_CLASS}>Secondary (optional)</span>
              <div className="mt-1 flex gap-2">
                <input
                  type="color"
                  aria-label="Pick a secondary color"
                  value={secondaryColor === "" ? "#ffffff" : secondaryColor}
                  onChange={(event) => {
                    setSecondaryColor(event.target.value);
                  }}
                  className={SWATCH_CLASS}
                />
                <input
                  type="text"
                  aria-label="Secondary hex color"
                  value={secondaryColor}
                  onChange={(event) => {
                    setSecondaryColor(event.target.value);
                  }}
                  placeholder="#FFFFFF"
                  className={`${FIELD_CLASS} mt-0 flex-1`}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-lg border p-4">
        <button
          type="button"
          onClick={() => {
            setShowAdvanced((current) => !current);
          }}
          aria-expanded={showAdvanced}
          className="flex items-center justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex flex-col gap-0.5">
            <span className={LABEL_CLASS}>Advanced options</span>
            <span className="text-xs text-muted-foreground">
              Fine-tune output size, variations, and extra details.
            </span>
          </span>
          <span aria-hidden="true" className="text-muted-foreground">
            {showAdvanced ? "−" : "+"}
          </span>
        </button>
        {showAdvanced && (
          <div className="flex flex-col gap-4">
            <div>
              <label htmlFor="lg-details" className={LABEL_CLASS}>
                Additional requirements
              </label>
              <textarea
                id="lg-details"
                name="additionalDetails"
                rows={3}
                value={additionalDetails}
                onChange={(event) => {
                  setAdditionalDetails(event.target.value);
                }}
                placeholder="Any specific requirements or ideas…"
                className={FIELD_CLASS}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lg-aspect" className={LABEL_CLASS}>
                  Aspect ratio
                </label>
                <select
                  id="lg-aspect"
                  name="aspectRatio"
                  value={aspectRatio}
                  onChange={(event) => {
                    setAspectRatio(event.target.value);
                  }}
                  className={FIELD_CLASS}
                >
                  {ASPECT_RATIOS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="lg-variations" className={LABEL_CLASS}>
                  Variations
                </label>
                <select
                  id="lg-variations"
                  name="variationCount"
                  value={variationCount.toString()}
                  onChange={(event) => {
                    setVariationCount(Number(event.target.value));
                  }}
                  className={FIELD_CLASS}
                >
                  {VARIATION_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Generating…" : "Generate Logo"}
      </button>
    </form>
  );
}
