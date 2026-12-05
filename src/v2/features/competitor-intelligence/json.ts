/**
 * @file Safe narrowing helpers for the CI analysis columns, which are all typed
 *   `Json | null` by the generated schema. They convert loose JSON into the
 *   shapes the panels render, without ever using `any`.
 * @layer feature:competitor-intelligence (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Every helper is total (never throws) and returns a sensible empty default so
 * callers can render unconditionally.
 */
import type { Json } from "@/shared/supabase";

/** A rendered field with a human label and an optional secondary type. */
export interface LabeledItem {
  /** The primary display string. */
  readonly label: string;
  /** An optional secondary descriptor (e.g. field type). */
  readonly type: string | null;
}

/** A price point extracted from a funnel page. */
export interface PricePoint {
  /** The formatted price string. */
  readonly price: string;
  /** Whether the price is recurring (adds "/mo"). */
  readonly recurring: boolean;
}

/** Returns a non-empty trimmed string, or null. */
export function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/** Coerces a JSON value into an array of display strings. */
export function asStringArray(value: Json | null | undefined): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry === "string" && entry.trim() !== "") {
      out.push(entry);
    } else if (typeof entry === "number") {
      out.push(String(entry));
    }
  }
  return out;
}

function readString(record: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const found = optionalString(record[key]);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

/**
 * Coerces a JSON array into {@link LabeledItem}s. Accepts plain strings or
 * objects carrying label/text/type-ish fields.
 */
export function labeledItems(value: Json | null | undefined): LabeledItem[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: LabeledItem[] = [];
  for (const entry of value) {
    if (typeof entry === "string" && entry.trim() !== "") {
      out.push({ label: entry, type: null });
      continue;
    }
    if (typeof entry === "object" && entry !== null && !Array.isArray(entry)) {
      const record = entry as Record<string, unknown>;
      const label = readString(record, "label", "text", "name", "value");
      const type = readString(record, "type");
      if (label !== null) {
        out.push({ label, type });
      } else if (type !== null) {
        out.push({ label: type, type: null });
      }
    }
  }
  return out;
}

/** Coerces a JSON array into {@link PricePoint}s. */
export function pricePoints(value: Json | null | undefined): PricePoint[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const out: PricePoint[] = [];
  for (const entry of value) {
    if (typeof entry === "object" && entry !== null && !Array.isArray(entry)) {
      const record = entry as Record<string, unknown>;
      const price = readString(record, "price");
      if (price !== null) {
        out.push({
          price,
          recurring: record["payment_type"] === "recurring",
        });
      }
    }
  }
  return out;
}

/** Reads a `main_offer` string out of a JSON offer-details object. */
export function mainOffer(value: Json | null | undefined): string | null {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return optionalString((value as Record<string, unknown>)["main_offer"]);
  }
  return null;
}
