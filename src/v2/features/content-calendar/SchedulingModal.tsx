/**
 * @file Post-scheduling dialog — presentational, inline overlay.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: picks target accounts, caption, and time, then hands a
 * {@link SchedulePostInput} to the page. Rendered as a token-themed inline
 * overlay so the v2 theme applies.
 */
import { XMarkIcon } from "@heroicons/react/24/outline";
import { useEffect, useState, type ReactElement } from "react";
import { SCHEDULE_TIMEZONES } from "@/v2/features/content-calendar/constants";
import type {
  ConnectedAccount,
  SchedulePostInput,
} from "@/v2/features/content-calendar/types";

/** The day content being scheduled. */
export interface SchedulingModalDay {
  /** The caption to schedule. */
  readonly caption: string;
  /** The image to attach, if any. */
  readonly imageUrl: string | undefined;
}

/** Props for {@link SchedulingModal}. */
export interface SchedulingModalProps {
  /** Whether the dialog is open. */
  isOpen: boolean;
  /** The day being scheduled, or null. */
  day: SchedulingModalDay | null;
  /** The accounts available to post to. */
  accounts: readonly ConnectedAccount[];
  /** True while a schedule request is in flight. */
  isScheduling: boolean;
  /** The default scheduled time (ISO), e.g. the next queue slot. */
  defaultTime: string;
  /**
   * Whether the project prefers queue scheduling. When true the dialog defaults
   * to the next queue slot ({@link SchedulingModalProps.defaultTime}) and offers
   * an override to pick a custom time instead.
   */
  useQueue: boolean;
  /** Closes the dialog. */
  onClose: () => void;
  /** Submits the assembled schedule request. */
  onSchedule: (input: SchedulePostInput) => void;
}

const LABEL_CLASS = "block text-sm font-medium text-foreground";
const INPUT_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The scheduling overlay: choose accounts, edit caption, set the time. */
export function SchedulingModal({
  isOpen,
  day,
  accounts,
  isScheduling,
  defaultTime,
  useQueue,
  onClose,
  onSchedule,
}: SchedulingModalProps): ReactElement | null {
  const [caption, setCaption] = useState("");
  const [selectedAccounts, setSelectedAccounts] = useState<ReadonlySet<string>>(new Set());
  const [scheduledTime, setScheduledTime] = useState("");
  const [timezone, setTimezone] = useState<string>(SCHEDULE_TIMEZONES[0]);
  const [publishNow, setPublishNow] = useState(false);
  const [useCustomTime, setUseCustomTime] = useState(!useQueue);

  useEffect(() => {
    if (isOpen) {
      setCaption(day?.caption ?? "");
      setSelectedAccounts(new Set());
      setScheduledTime(toLocalInput(defaultTime));
      setPublishNow(false);
      setUseCustomTime(!useQueue);
    }
  }, [isOpen, day, defaultTime, useQueue]);

  if (!isOpen || day === null) {
    return null;
  }

  function toggleAccount(accountId: string): void {
    setSelectedAccounts((current) => {
      const next = new Set(current);
      if (next.has(accountId)) {
        next.delete(accountId);
      } else {
        next.add(accountId);
      }
      return next;
    });
  }

  function handleSchedule(): void {
    const platforms = accounts
      .filter((account) => selectedAccounts.has(account.accountId))
      .map((account) => ({ platform: account.platform, accountId: account.accountId }));
    // Queue mode (useQueue && !useCustomTime) posts at the next queue slot
    // (defaultTime); custom mode uses the picked time. publishNow overrides both.
    const resolvedTime =
      useCustomTime && scheduledTime !== "" ? new Date(scheduledTime).toISOString() : defaultTime;
    onSchedule({
      caption,
      scheduledTime: resolvedTime,
      timezone,
      platforms,
      mediaUrls: day?.imageUrl !== undefined && day.imageUrl !== "" ? [day.imageUrl] : [],
      publishNow,
    });
  }

  const canSchedule = selectedAccounts.size > 0 && caption.trim() !== "" && !isScheduling;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Schedule post"
    >
      <div className="my-8 w-full max-w-lg rounded-lg border bg-card p-6 text-card-foreground shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">Schedule post</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <p className={LABEL_CLASS}>Accounts</p>
            {accounts.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Connect a social account first.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {accounts.map((account) => {
                  const selected = selectedAccounts.has(account.accountId);
                  return (
                    <button
                      key={account.accountId}
                      type="button"
                      onClick={() => {
                        toggleAccount(account.accountId);
                      }}
                      aria-pressed={selected}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        selected
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-input bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {account.platform} · @{account.username}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="cc-schedule-caption" className={LABEL_CLASS}>
              Caption
            </label>
            <textarea
              id="cc-schedule-caption"
              rows={5}
              className={INPUT_CLASS}
              value={caption}
              onChange={(event) => {
                setCaption(event.target.value);
              }}
            />
          </div>

          {day.imageUrl !== undefined && day.imageUrl !== "" && (
            <div className="overflow-hidden rounded-lg border">
              <img src={day.imageUrl} alt="Post visual" className="h-auto w-full" />
            </div>
          )}

          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              className="rounded border-input"
              checked={publishNow}
              onChange={(event) => {
                setPublishNow(event.target.checked);
              }}
            />
            Publish immediately
          </label>

          {!publishNow && useQueue && (
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                className="rounded border-input"
                checked={useCustomTime}
                onChange={(event) => {
                  setUseCustomTime(event.target.checked);
                }}
              />
              Use custom time instead of queue
            </label>
          )}

          {!publishNow && !useCustomTime && (
            <p className="text-sm text-muted-foreground">
              This post will go out at the next available queue slot.
            </p>
          )}

          {!publishNow && useCustomTime && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cc-schedule-time" className={LABEL_CLASS}>
                  Date &amp; time
                </label>
                <input
                  id="cc-schedule-time"
                  type="datetime-local"
                  className={INPUT_CLASS}
                  value={scheduledTime}
                  onChange={(event) => {
                    setScheduledTime(event.target.value);
                  }}
                />
              </div>
              <div>
                <label htmlFor="cc-schedule-tz" className={LABEL_CLASS}>
                  Timezone
                </label>
                <select
                  id="cc-schedule-tz"
                  className={INPUT_CLASS}
                  value={timezone}
                  onChange={(event) => {
                    setTimezone(event.target.value);
                  }}
                >
                  {SCHEDULE_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canSchedule}
              onClick={handleSchedule}
              className="flex-1 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {isScheduling ? "Scheduling…" : publishNow ? "Publish now" : "Schedule"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
