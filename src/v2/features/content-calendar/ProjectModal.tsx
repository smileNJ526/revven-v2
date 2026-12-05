/**
 * @file Create/edit content-project dialog — presentational, inline overlay.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: collects the business context and hands a complete
 * {@link ProjectInput} to the page. Rendered as a token-themed inline overlay
 * (not a body portal) so v2 theme tokens apply.
 */
import { XMarkIcon } from "@heroicons/react/24/outline";
import { useEffect, useState, type SubmitEvent, type ReactElement } from "react";
import type {
  BrandVoiceOption,
  BusinessProject,
  ProjectInput,
} from "@/v2/features/content-calendar/types";

/** Props for {@link ProjectModal}. */
export interface ProjectModalProps {
  /** Whether the dialog is open. */
  isOpen: boolean;
  /** Closes the dialog without saving. */
  onClose: () => void;
  /** Called with the assembled input on save. */
  onSave: (input: ProjectInput) => void;
  /** The project being edited, or null when creating. */
  editingProject: BusinessProject | null;
  /** Knowledge bases the project can link to. */
  brandVoices: readonly BrandVoiceOption[];
  /** Whether the user is signed in (scheduling requires it). */
  canSchedule: boolean;
  /** True while the save request is in flight. */
  isSaving: boolean;
}

const LABEL_CLASS = "block text-sm font-medium text-foreground";
const INPUT_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const BRAND_VOICES = ["Professional", "Casual", "Witty", "Inspirational", "Educational"];
const PRIMARY_GOALS = ["Awareness", "Engagement", "Leads", "Sales"];
const PLATFORMS = ["Instagram", "LinkedIn", "TikTok", "Twitter", "Facebook"];

const EMPTY: ProjectInput = {
  projectName: "",
  businessName: "",
  industry: "",
  targetAudience: "",
  mainOffering: "",
  uniqueValue: "",
  brandVoice: "Professional",
  primaryGoal: "Awareness",
  platform: "Instagram",
  knowledgeBase: "",
  brandVoiceId: "",
  lateEnabled: false,
  lateProfileId: "",
  autoScheduleEnabled: false,
  useQueue: false,
};

function fromProject(project: BusinessProject): ProjectInput {
  return {
    projectName: project.projectName,
    businessName: project.businessName,
    industry: project.industry,
    targetAudience: project.targetAudience,
    mainOffering: project.mainOffering,
    uniqueValue: project.uniqueValue,
    brandVoice: project.brandVoice || "Professional",
    primaryGoal: project.primaryGoal || "Awareness",
    platform: project.platform || "Instagram",
    knowledgeBase: project.knowledgeBase ?? "",
    brandVoiceId: project.brandVoiceId ?? "",
    lateEnabled: project.lateProfileId !== undefined && project.lateProfileId !== "",
    lateProfileId: project.lateProfileId ?? "",
    autoScheduleEnabled: project.autoScheduleEnabled ?? false,
    useQueue: project.useQueue ?? false,
  };
}

/** The create/edit project overlay with validation. */
export function ProjectModal({
  isOpen,
  onClose,
  onSave,
  editingProject,
  brandVoices,
  canSchedule,
  isSaving,
}: ProjectModalProps): ReactElement | null {
  const [form, setForm] = useState<ProjectInput>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setForm(editingProject === null ? EMPTY : fromProject(editingProject));
    setErrors({});
  }, [editingProject, isOpen]);

  if (!isOpen) {
    return null;
  }

  function update(patch: Partial<ProjectInput>): void {
    setForm((current) => ({ ...current, ...patch }));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (form.projectName.trim() === "") next.projectName = "Project name is required";
    if (form.businessName.trim() === "") next.businessName = "Business name is required";
    if (form.industry.trim() === "") next.industry = "Industry is required";
    if (form.targetAudience.trim() === "") next.targetAudience = "Target audience is required";
    if (form.mainOffering.trim() === "") next.mainOffering = "Main offering is required";
    if (form.uniqueValue.trim() === "") next.uniqueValue = "Unique value is required";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (validate()) {
      onSave(form);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingProject === null ? "New project" : "Edit project"}
    >
      <div className="my-8 w-full max-w-2xl rounded-lg border bg-card p-6 text-card-foreground shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">
              {editingProject === null ? "New project" : "Edit project"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {editingProject === null
                ? "Create a business profile to generate content calendars."
                : "Update your business profile details."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="cc-projectName" className={LABEL_CLASS}>
              Project name *
            </label>
            <input
              id="cc-projectName"
              className={INPUT_CLASS}
              value={form.projectName}
              onChange={(event) => {
                update({ projectName: event.target.value });
              }}
            />
            {errors.projectName !== undefined && (
              <p className="mt-1 text-sm text-destructive">{errors.projectName}</p>
            )}
          </div>

          <div>
            <label htmlFor="cc-businessName" className={LABEL_CLASS}>
              Business name *
            </label>
            <input
              id="cc-businessName"
              className={INPUT_CLASS}
              value={form.businessName}
              onChange={(event) => {
                update({ businessName: event.target.value });
              }}
            />
            {errors.businessName !== undefined && (
              <p className="mt-1 text-sm text-destructive">{errors.businessName}</p>
            )}
          </div>

          <div>
            <label htmlFor="cc-industry" className={LABEL_CLASS}>
              Industry *
            </label>
            <input
              id="cc-industry"
              className={INPUT_CLASS}
              value={form.industry}
              onChange={(event) => {
                update({ industry: event.target.value });
              }}
            />
            {errors.industry !== undefined && (
              <p className="mt-1 text-sm text-destructive">{errors.industry}</p>
            )}
          </div>

          <div>
            <label htmlFor="cc-targetAudience" className={LABEL_CLASS}>
              Target audience *
            </label>
            <textarea
              id="cc-targetAudience"
              rows={3}
              className={INPUT_CLASS}
              value={form.targetAudience}
              onChange={(event) => {
                update({ targetAudience: event.target.value });
              }}
            />
            {errors.targetAudience !== undefined && (
              <p className="mt-1 text-sm text-destructive">{errors.targetAudience}</p>
            )}
          </div>

          <div>
            <label htmlFor="cc-mainOffering" className={LABEL_CLASS}>
              Main offering *
            </label>
            <input
              id="cc-mainOffering"
              className={INPUT_CLASS}
              value={form.mainOffering}
              onChange={(event) => {
                update({ mainOffering: event.target.value });
              }}
            />
            {errors.mainOffering !== undefined && (
              <p className="mt-1 text-sm text-destructive">{errors.mainOffering}</p>
            )}
          </div>

          <div>
            <label htmlFor="cc-uniqueValue" className={LABEL_CLASS}>
              Unique value *
            </label>
            <input
              id="cc-uniqueValue"
              className={INPUT_CLASS}
              value={form.uniqueValue}
              onChange={(event) => {
                update({ uniqueValue: event.target.value });
              }}
            />
            {errors.uniqueValue !== undefined && (
              <p className="mt-1 text-sm text-destructive">{errors.uniqueValue}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cc-brandVoice" className={LABEL_CLASS}>
                Brand voice *
              </label>
              <select
                id="cc-brandVoice"
                className={INPUT_CLASS}
                value={form.brandVoice}
                onChange={(event) => {
                  update({ brandVoice: event.target.value });
                }}
              >
                {BRAND_VOICES.map((voice) => (
                  <option key={voice} value={voice}>
                    {voice}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cc-primaryGoal" className={LABEL_CLASS}>
                Primary goal *
              </label>
              <select
                id="cc-primaryGoal"
                className={INPUT_CLASS}
                value={form.primaryGoal}
                onChange={(event) => {
                  update({ primaryGoal: event.target.value });
                }}
              >
                {PRIMARY_GOALS.map((goal) => (
                  <option key={goal} value={goal}>
                    {goal}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="cc-platform" className={LABEL_CLASS}>
              Platform *
            </label>
            <select
              id="cc-platform"
              className={INPUT_CLASS}
              value={form.platform}
              onChange={(event) => {
                update({ platform: event.target.value });
              }}
            >
              {PLATFORMS.map((platform) => (
                <option key={platform} value={platform}>
                  {platform}
                </option>
              ))}
            </select>
          </div>

          <div className="border-t pt-4">
            <label htmlFor="cc-brandVoiceId" className={LABEL_CLASS}>
              Knowledge base / brand voice (optional)
            </label>
            <p className="mb-1 text-sm text-muted-foreground">
              Link a saved brand voice or knowledge base to steer the AI.
            </p>
            {brandVoices.length > 0 ? (
              <select
                id="cc-brandVoiceId"
                className={INPUT_CLASS}
                value={form.brandVoiceId === "" ? "none" : form.brandVoiceId}
                onChange={(event) => {
                  update({ brandVoiceId: event.target.value === "none" ? "" : event.target.value });
                }}
              >
                <option value="none">None (use basic settings)</option>
                {brandVoices.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                No knowledge bases available yet.
              </p>
            )}
          </div>

          <div className="border-t pt-4">
            <label htmlFor="cc-knowledgeBase" className={LABEL_CLASS}>
              Additional training (optional)
            </label>
            <textarea
              id="cc-knowledgeBase"
              rows={4}
              className={`${INPUT_CLASS} font-mono`}
              placeholder="Add brand voice examples, values, or messaging…"
              value={form.knowledgeBase}
              onChange={(event) => {
                update({ knowledgeBase: event.target.value });
              }}
            />
          </div>

          <div className="border-t pt-4">
            <p className={LABEL_CLASS}>Schedule to social media</p>
            {!canSchedule && (
              <p className="mt-1 text-xs text-muted-foreground">
                Sign in to enable social media scheduling.
              </p>
            )}
            <label className="mt-2 flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                className="rounded border-input"
                checked={form.lateEnabled}
                disabled={!canSchedule}
                onChange={(event) => {
                  update({ lateEnabled: event.target.checked });
                }}
              />
              Enable automated scheduling for this project
            </label>
            {form.lateEnabled && (
              <div className="mt-2 flex flex-col gap-2 pl-6">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="rounded border-input"
                    checked={form.autoScheduleEnabled}
                    onChange={(event) => {
                      update({ autoScheduleEnabled: event.target.checked });
                    }}
                  />
                  Auto-schedule generated calendars
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="rounded border-input"
                    checked={form.useQueue}
                    onChange={(event) => {
                      update({ useQueue: event.target.checked });
                    }}
                  />
                  Use smart queue for optimal posting times
                </label>
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {isSaving ? "Saving…" : editingProject === null ? "Create project" : "Update project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
