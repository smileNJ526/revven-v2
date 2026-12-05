/**
 * @file Test fixtures for the Competitor Intelligence feature.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * A single builder for a complete {@link Competitor} row so page/component tests
 * can override just the fields they exercise.
 */
import type { Competitor } from "@/v2/features/competitor-intelligence/api";

/** Builds a complete {@link Competitor} row for tests. */
export function makeCompetitor(overrides: Partial<Competitor> = {}): Competitor {
  const base: Competitor = {
    id: "comp-1",
    name: "Acme Co",
    industry: "SaaS",
    website: "https://acme.example",
    notes: "",
    monitoring_email: "acme-abc123@kareorkers.resend.app",
    is_active: true,
    total_emails: 12,
    avg_emails_per_week: 3,
    most_common_send_day: "Tuesday",
    most_common_send_time: "9:00 AM",
    first_email_date: "2026-01-01T00:00:00.000Z",
    last_email_date: "2026-02-01T00:00:00.000Z",
    voice_prompt: null,
    voice_confidence_score: null,
    voice_last_updated: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  return { ...base, ...overrides };
}
