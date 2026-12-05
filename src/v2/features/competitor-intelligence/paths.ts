/**
 * @file Internal link builders for the Competitor Intelligence tool, all derived
 *   from the single {@link V2_BASE} mount constant.
 * @layer feature:competitor-intelligence (data)
 *
 * Allowed imports: @/v2/* (api leaf only), npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Every CI page/component builds internal links through these helpers so the
 * whole tool moves with the mount point (flip {@link V2_BASE} once at cutover).
 */
import { V2_BASE } from "@/v2/api/basePath";

/** The CI tool root under the v2 tools grid. */
const CI_BASE = `${V2_BASE}/tools/competitor-intelligence`;

/** Absolute-URL builders for every Competitor Intelligence route. */
export const competitorIntelligencePaths = {
  /** Dashboard (tool home). */
  dashboard: (): string => CI_BASE,
  /** Competitor management list + leaderboard. */
  competitors: (): string => `${CI_BASE}/competitors`,
  /** A single competitor's profile/deep-dive. */
  competitor: (id: string): string => `${CI_BASE}/competitors/${id}`,
  /** A single competitor email's detail + analysis. */
  email: (id: string): string => `${CI_BASE}/emails/${id}`,
  /** My Emails benchmarking dashboard. */
  myEmails: (): string => `${CI_BASE}/my-emails`,
  /** My Emails three-step setup. */
  myEmailsSetup: (): string => `${CI_BASE}/my-emails/setup`,
};
