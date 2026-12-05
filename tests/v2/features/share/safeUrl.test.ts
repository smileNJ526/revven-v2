/**
 * @file Tests (share): the affiliate-URL safety guard that keeps
 *   `javascript:`/`data:` links out of public anchor hrefs and localStorage.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, @tests/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { describe, expect, it } from "vitest";
import { safeExternalUrl } from "@/v2/features/share/safeUrl";

describe("safeExternalUrl", () => {
  it("accepts http(s) URLs and returns them unchanged", () => {
    expect(safeExternalUrl("https://example.com/ref?a=1")).toBe("https://example.com/ref?a=1");
    expect(safeExternalUrl("http://example.com")).toBe("http://example.com");
  });

  it("rejects dangerous or non-web schemes", () => {
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("JavaScript:alert(1)")).toBeNull();
    expect(safeExternalUrl("java\nscript:alert(1)")).toBeNull();
    expect(safeExternalUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeExternalUrl("vbscript:msgbox(1)")).toBeNull();
    expect(safeExternalUrl("ftp://example.com/file")).toBeNull();
  });

  it("rejects empty, blank, relative, or unparseable values", () => {
    expect(safeExternalUrl(null)).toBeNull();
    expect(safeExternalUrl(undefined)).toBeNull();
    expect(safeExternalUrl("")).toBeNull();
    expect(safeExternalUrl("   ")).toBeNull();
    expect(safeExternalUrl("/relative/path")).toBeNull();
    expect(safeExternalUrl("just a string")).toBeNull();
  });
});
