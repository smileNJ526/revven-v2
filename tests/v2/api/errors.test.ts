/**
 * @file Tests (T2): ApiError normalization contract.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { describe, expect, it } from "vitest";
import { ApiError, toApiError } from "@/v2/api/errors";

describe("toApiError", () => {
  it("preserves the code from PostgrestError-shaped failures", () => {
    const err = toApiError({ message: "row not found", code: "PGRST116" });
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe("row not found");
    expect(err.code).toBe("PGRST116");
  });

  it("wraps plain Errors with the fallback code", () => {
    const err = toApiError(new Error("network down"));
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe("network down");
    expect(err.code).toBe("unknown");
  });

  it("falls back to a generic message for non-object failures", () => {
    const err = toApiError("boom");
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe("Unexpected error");
    expect(err.code).toBe("unknown");
  });

  it("returns ApiError instances unchanged", () => {
    const original = new ApiError("already normalized", "custom-code");
    expect(toApiError(original)).toBe(original);
  });
});
