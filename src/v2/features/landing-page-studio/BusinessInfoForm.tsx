/**
 * @file Landing Page Studio step-one form (business info + logo) — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it is fully controlled by the page via `value`/`onChange` and
 * defers the logo upload to `onUploadLogo` (the page owns the mutation and
 * reports progress via `isUploadingLogo`). Required fields gate the Continue
 * button; the form performs no network work of its own.
 */
import { PhotoIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useRef, type ChangeEvent, type ReactElement } from "react";
import type { BusinessInfo } from "./api";
import { INDUSTRIES, LANDING_PAGE_GOALS } from "./constants";

/** Props for {@link BusinessInfoForm}. */
export interface BusinessInfoFormProps {
  /** Current business info (controlled). */
  value: BusinessInfo;
  /** Called with the next business info on any field change. */
  onChange: (value: BusinessInfo) => void;
  /** Called with a selected logo file to upload. */
  onUploadLogo: (file: File) => void;
  /** True while a logo upload is in flight. */
  isUploadingLogo: boolean;
  /** Advances to the next step (enabled only when required fields are set). */
  onNext: () => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Controlled step-one form; required fields gate the Continue button. */
export function BusinessInfoForm({
  value,
  onChange,
  onUploadLogo,
  isUploadingLogo,
  onNext,
}: BusinessInfoFormProps): ReactElement {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function update<K extends keyof BusinessInfo>(key: K, next: BusinessInfo[K]): void {
    onChange({ ...value, [key]: next });
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file !== undefined) {
      onUploadLogo(file);
    }
  }

  const canContinue =
    value.businessName.trim() !== "" &&
    value.industry.trim() !== "" &&
    value.landingPageGoal.trim() !== "" &&
    value.targetAudience.trim() !== "" &&
    value.mainOffer.trim() !== "";

  return (
    <div className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground">
      <div>
        <label htmlFor="lps-business-name" className={LABEL_CLASS}>
          Business name <span className="text-destructive">*</span>
        </label>
        <input
          id="lps-business-name"
          type="text"
          value={value.businessName}
          onChange={(event) => {
            update("businessName", event.target.value);
          }}
          placeholder="e.g. Acme Consulting"
          className={FIELD_CLASS}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lps-industry" className={LABEL_CLASS}>
            Industry <span className="text-destructive">*</span>
          </label>
          <select
            id="lps-industry"
            value={value.industry}
            onChange={(event) => {
              update("industry", event.target.value);
            }}
            className={FIELD_CLASS}
          >
            <option value="">Select an industry…</option>
            {INDUSTRIES.map((industry) => (
              <option key={industry} value={industry}>
                {industry}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="lps-goal" className={LABEL_CLASS}>
            Landing page goal <span className="text-destructive">*</span>
          </label>
          <select
            id="lps-goal"
            value={value.landingPageGoal}
            onChange={(event) => {
              update("landingPageGoal", event.target.value);
            }}
            className={FIELD_CLASS}
          >
            <option value="">Select a goal…</option>
            {LANDING_PAGE_GOALS.map((goal) => (
              <option key={goal} value={goal}>
                {goal}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="lps-audience" className={LABEL_CLASS}>
          Target audience <span className="text-destructive">*</span>
        </label>
        <textarea
          id="lps-audience"
          rows={2}
          value={value.targetAudience}
          onChange={(event) => {
            update("targetAudience", event.target.value);
          }}
          placeholder="Who is this page for?"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="lps-offer" className={LABEL_CLASS}>
          Main offer <span className="text-destructive">*</span>
        </label>
        <textarea
          id="lps-offer"
          rows={2}
          value={value.mainOffer}
          onChange={(event) => {
            update("mainOffer", event.target.value);
          }}
          placeholder="What are you offering visitors?"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="lps-website" className={LABEL_CLASS}>
          Website URL
        </label>
        <input
          id="lps-website"
          type="url"
          value={value.websiteUrl ?? ""}
          onChange={(event) => {
            update("websiteUrl", event.target.value);
          }}
          placeholder="https://example.com"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <span className={LABEL_CLASS}>Logo</span>
        <div className="mt-1 flex items-center gap-3">
          {value.logoUrl !== undefined && value.logoUrl !== "" ? (
            <span className="flex items-center gap-2 rounded-md border bg-background p-2">
              <img
                src={value.logoUrl}
                alt="Logo preview"
                className="h-10 w-10 rounded object-contain"
              />
              <button
                type="button"
                onClick={() => {
                  update("logoUrl", undefined);
                }}
                aria-label="Remove logo"
                className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => {
              fileInputRef.current?.click();
            }}
            disabled={isUploadingLogo}
            className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <PhotoIcon className="h-5 w-5" aria-hidden="true" />
            {isUploadingLogo ? "Uploading…" : "Upload logo"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="hidden"
            aria-label="Logo file"
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">PNG, JPG or SVG up to 2MB.</p>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNext}
          disabled={!canContinue}
          className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
