/**
 * @file Landing Page Studio leads (form submissions) table — self-contained export.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mostly presentational: the page owns the resend mutation (progress via
 * `resendingId`). The one exception is CSV export, a self-contained client-side
 * download (Blob + object URL) that notifies directly — the same latitude the
 * ExportPanel takes for its download/copy actions.
 */
import { ArrowDownTrayIcon, PaperAirplaneIcon } from "@heroicons/react/24/outline";
import { type ReactElement } from "react";
import { notify } from "@/v2/components/notifications/notify";
import type { FormSubmission } from "./api";

/** Props for {@link LeadsSubmissionsTable}. */
export interface LeadsSubmissionsTableProps {
  /** Leads to display, newest first. */
  submissions: readonly FormSubmission[];
  /** Re-sends the lead magnet email to a submitter. */
  onResend: (submission: FormSubmission) => void;
  /** Id of the row whose resend is in flight, or null. */
  resendingId: string | null;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function formatDate(iso: string): string {
  if (iso === "") return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

function fullName(submission: FormSubmission): string {
  const name = [submission.firstName, submission.lastName].filter((part) => part !== null && part !== "");
  return name.length > 0 ? name.join(" ") : "—";
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function buildCsv(submissions: readonly FormSubmission[]): string {
  const header = ["Email", "First name", "Last name", "Phone", "Company", "Landing page", "Sent", "Date"];
  const rows = submissions.map((submission) =>
    [
      submission.email,
      submission.firstName ?? "",
      submission.lastName ?? "",
      submission.phone ?? "",
      submission.company ?? "",
      submission.landingPageName ?? "",
      submission.leadMagnetSent ? "Yes" : "No",
      submission.createdAt,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.map(csvCell).join(","), ...rows].join("\n");
}

/** Stat cards, CSV export, and a table of captured leads. */
export function LeadsSubmissionsTable({
  submissions,
  onResend,
  resendingId,
}: LeadsSubmissionsTableProps): ReactElement {
  const total = submissions.length;
  const sent = submissions.filter((submission) => submission.leadMagnetSent).length;
  const cutoff = Date.now() - WEEK_MS;
  const thisWeek = submissions.filter((submission) => {
    const time = new Date(submission.createdAt).getTime();
    return !Number.isNaN(time) && time >= cutoff;
  }).length;

  const stats: readonly { readonly label: string; readonly value: number }[] = [
    { label: "Total leads", value: total },
    { label: "Emails sent", value: sent },
    { label: "This week", value: thisWeek },
  ];

  function handleExport(): void {
    const csv = buildCsv(submissions);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "landing-page-leads.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify.success("Leads exported", {
      description: `${String(total)} ${total === 1 ? "lead" : "leads"} saved to CSV.`,
    });
  }

  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <h2 className="text-lg font-medium">No leads yet</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          When visitors submit a form on your published landing pages, their details show up here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <dl className="grid flex-1 grid-cols-3 gap-3">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-lg border bg-card p-4 text-card-foreground">
              <dt className="text-xs font-medium text-muted-foreground">{stat.label}</dt>
              <dd className="mt-1 text-2xl font-semibold">{stat.value}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowDownTrayIcon className="h-5 w-5" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Email
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Name
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Company
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Landing page
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Sent
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Date
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {submissions.map((submission) => {
              const isResending = resendingId === submission.id;
              return (
                <tr key={submission.id} className="text-card-foreground">
                  <td className="px-4 py-3 font-medium">{submission.email}</td>
                  <td className="px-4 py-3">{fullName(submission)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{submission.company ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{submission.landingPageName ?? "—"}</td>
                  <td className="px-4 py-3">
                    {submission.leadMagnetSent ? (
                      <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        Sent
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        Pending
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(submission.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          onResend(submission);
                        }}
                        disabled={isResending}
                        className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <PaperAirplaneIcon className="h-4 w-4" aria-hidden="true" />
                        {isResending ? "Sending…" : "Resend"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
