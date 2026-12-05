/**
 * @file Landing Page Studio brand customization controls — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: fully controlled by the page via `value`/`onChange`. When
 * `useTemplateColors` is on, the color pickers are disabled because colors come
 * from the selected template; the page owns that toggle. A live button preview
 * reflects the current secondary color and CTA shape.
 */
import { type ReactElement } from "react";
import type { BrandSettings } from "./api";
import { BUTTON_STYLES, FONT_STYLES, LAYOUT_DENSITIES, radiusClassFor } from "./constants";

/** Props for {@link BrandCustomization}. */
export interface BrandCustomizationProps {
  /** Current brand settings (controlled). */
  value: BrandSettings;
  /** Called with the next brand settings on any change. */
  onChange: (value: BrandSettings) => void;
  /** Whether template default colors are auto-applied. */
  useTemplateColors: boolean;
  /** Toggles auto-applied template colors. */
  onToggleTemplateColors: (next: boolean) => void;
}

const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Color, font, density, and CTA-shape controls with a live preview. */
export function BrandCustomization({
  value,
  onChange,
  useTemplateColors,
  onToggleTemplateColors,
}: BrandCustomizationProps): ReactElement {
  function update<K extends keyof BrandSettings>(key: K, next: BrandSettings[K]): void {
    onChange({ ...value, [key]: next });
  }

  const densityIndex = Math.max(0, LAYOUT_DENSITIES.indexOf(value.layoutDensity));

  return (
    <div className="flex flex-col gap-6 rounded-lg border bg-card p-6 text-card-foreground">
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className={LABEL_CLASS}>Use template colors</span>
          <span className="block text-xs text-muted-foreground">
            Apply the selected template&apos;s palette automatically.
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={useTemplateColors}
          onChange={(event) => {
            onToggleTemplateColors(event.target.checked);
          }}
          className="h-5 w-9 cursor-pointer appearance-none rounded-full bg-muted transition-colors checked:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lps-primary-color" className={LABEL_CLASS}>
            Primary color
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id="lps-primary-color"
              type="color"
              value={value.primaryColor}
              disabled={useTemplateColors}
              onChange={(event) => {
                update("primaryColor", event.target.value);
              }}
              className="h-9 w-12 cursor-pointer rounded border border-input bg-background disabled:cursor-not-allowed disabled:opacity-50"
            />
            <input
              type="text"
              aria-label="Primary color hex"
              value={value.primaryColor}
              disabled={useTemplateColors}
              onChange={(event) => {
                update("primaryColor", event.target.value);
              }}
              className="w-28 rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        </div>
        <div>
          <label htmlFor="lps-secondary-color" className={LABEL_CLASS}>
            Accent color
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id="lps-secondary-color"
              type="color"
              value={value.secondaryColor}
              disabled={useTemplateColors}
              onChange={(event) => {
                update("secondaryColor", event.target.value);
              }}
              className="h-9 w-12 cursor-pointer rounded border border-input bg-background disabled:cursor-not-allowed disabled:opacity-50"
            />
            <input
              type="text"
              aria-label="Accent color hex"
              value={value.secondaryColor}
              disabled={useTemplateColors}
              onChange={(event) => {
                update("secondaryColor", event.target.value);
              }}
              className="w-28 rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="lps-font-style" className={LABEL_CLASS}>
          Font style
        </label>
        <select
          id="lps-font-style"
          value={value.fontStyle}
          onChange={(event) => {
            update("fontStyle", event.target.value);
          }}
          className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-64"
        >
          {FONT_STYLES.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="lps-density" className={LABEL_CLASS}>
          Layout density: <span className="font-normal text-muted-foreground">{value.layoutDensity}</span>
        </label>
        <input
          id="lps-density"
          type="range"
          min={0}
          max={LAYOUT_DENSITIES.length - 1}
          step={1}
          value={densityIndex}
          onChange={(event) => {
            const next = LAYOUT_DENSITIES[Number(event.target.value)];
            if (next !== undefined) {
              update("layoutDensity", next);
            }
          }}
          className="mt-2 w-full max-w-xs cursor-pointer accent-primary"
        />
        <div className="mt-1 flex max-w-xs justify-between text-xs text-muted-foreground">
          {LAYOUT_DENSITIES.map((density) => (
            <span key={density}>{density}</span>
          ))}
        </div>
      </div>

      <fieldset>
        <legend className={LABEL_CLASS}>CTA button style</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {BUTTON_STYLES.map((style) => {
            const active = value.ctaButtonStyle === style.value;
            return (
              <button
                key={style.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  update("ctaButtonStyle", style.value);
                }}
                className={
                  active
                    ? "rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    : "rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                }
              >
                {style.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <span className="block text-xs font-medium text-muted-foreground">Button preview</span>
        <span
          className={`mt-2 inline-flex items-center px-5 py-2.5 text-sm font-semibold text-white ${radiusClassFor(
            value.ctaButtonStyle,
          )}`}
          style={{ backgroundColor: value.secondaryColor }}
        >
          Get Started
        </span>
      </div>
    </div>
  );
}
