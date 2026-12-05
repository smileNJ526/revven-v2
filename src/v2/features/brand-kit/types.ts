/**
 * @file Brand Kit domain types (assets, contact details, generation state).
 * @layer feature:brand-kit (types)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Leaf module: pure type declarations shared across the feature (constants,
 * service, hook, components). No runtime values live here.
 */

/** A brand asset spec: display size, pixel size, and its section. */
export interface BrandAsset {
  /** Display name (also the download filename base). */
  readonly name: string;
  /** Nominal width in `unit`. */
  readonly width: number;
  /** Nominal height in `unit`. */
  readonly height: number;
  /** Unit for `width`/`height` ("inches", "mm", "px"). */
  readonly unit: string;
  /** Render/generation width in pixels. */
  readonly pixelWidth: number;
  /** Render/generation height in pixels. */
  readonly pixelHeight: number;
  /** Section this asset belongs to (drives the results layout). */
  readonly category: string;
}

/** Lifecycle of a single asset during batch generation. */
export type AssetStatus = "pending" | "generating" | "complete" | "error";

/** A brand asset plus its live generation state (the results view model). */
export interface GeneratedAsset {
  /** Display name. */
  readonly name: string;
  /** Generated image URL once complete; null otherwise. */
  readonly url: string | null;
  /** Current generation status. */
  readonly status: AssetStatus;
  /** Section this asset belongs to. */
  readonly category: string;
  /** Generation width in pixels. */
  readonly pixelWidth: number;
  /** Generation height in pixels. */
  readonly pixelHeight: number;
}

/** Contact details printed onto business cards and letterhead. */
export interface ContactDetails {
  /** Full name (required). */
  readonly name: string;
  /** Email address (required, validated). */
  readonly email: string;
  /** Website (optional). */
  readonly website: string;
  /** Business address (optional). */
  readonly address: string;
  /** Phone number (optional). */
  readonly phone: string;
}

/** Download formats offered per completed asset. */
export type DownloadFormat = "png" | "jpg";
