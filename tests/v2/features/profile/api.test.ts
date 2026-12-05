/**
 * @file Tests (T3): profile service — the typed supabase read path.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. No chainable
 * catch-all mock — only the exact query path the service is allowed to take.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { fetchProfileSummary, type ProfileSummary } from "@/v2/features/profile/api";

interface MaybeSingleResult {
  data: ProfileSummary | null;
  error: { message: string; code: string } | null;
}

const mocks = vi.hoisted(() => {
  const maybeSingle = vi.fn<() => Promise<MaybeSingleResult>>();
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  return { from, select, eq, maybeSingle };
});

vi.mock("@/shared/supabase", () => ({
  supabase: { from: mocks.from },
}));

const profile: ProfileSummary = {
  id: "user-1",
  email: "ada@example.com",
  display_name: "Ada",
  avatar_url: null,
  created_at: "2026-01-01T00:00:00.000Z",
};

describe("fetchProfileSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("queries the profiles table by user id and returns the row", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: profile, error: null });

    await expect(fetchProfileSummary("user-1")).resolves.toEqual(profile);
    expect(mocks.from).toHaveBeenCalledWith("profiles");
    expect(mocks.select).toHaveBeenCalledWith("id, email, display_name, avatar_url, created_at");
    expect(mocks.eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("returns null when no profile row exists", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(fetchProfileSummary("user-1")).resolves.toBeNull();
  });

  it("throws a normalized ApiError with the PostgREST code on failure", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: null,
      error: { message: "permission denied", code: "42501" },
    });

    const attempt = fetchProfileSummary("user-1");
    await expect(attempt).rejects.toBeInstanceOf(ApiError);
    await expect(fetchProfileSummary("user-1")).rejects.toMatchObject({ code: "42501" });
  });
});
