/**
 * @file Coloring Book Generator LoRA picker — optional custom-style selector.
 * @layer feature:coloring-book-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Renders nothing when the user has no completed models, so the setup form stays
 * uncluttered for the common case. When models exist, a compact dropdown lets
 * the user apply one (or fall back to the default style).
 */
import type { ReactElement } from "react";
import { FIELD_CLASS, LABEL_CLASS } from "./styles";
import type { TrainedLora } from "./types";

/** Props for {@link LoraSelector}. */
export interface LoraSelectorProps {
  /** The user's completed custom-style models (owned/fetched by the page). */
  loras: readonly TrainedLora[];
  /** True while those models are still loading. */
  isLoading: boolean;
  /** Currently selected LoRA URL, if any. */
  selectedLoraUrl: string | undefined;
  /** Called with the chosen model, or `null` for the default style. */
  onSelect: (lora: TrainedLora | null) => void;
}

/** Optional dropdown for applying a trained custom-style model. */
export function LoraSelector({
  loras,
  isLoading,
  selectedLoraUrl,
  onSelect,
}: LoraSelectorProps): ReactElement | null {
  if (!isLoading && loras.length === 0) {
    return null;
  }

  return (
    <div>
      <label htmlFor="cb-lora" className={LABEL_CLASS}>
        Custom style <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <select
        id="cb-lora"
        className={FIELD_CLASS}
        value={selectedLoraUrl ?? ""}
        disabled={isLoading}
        onChange={(event) => {
          const url = event.target.value;
          if (url === "") {
            onSelect(null);
            return;
          }
          onSelect(loras.find((lora) => lora.loraUrl === url) ?? null);
        }}
      >
        <option value="">Default style</option>
        {loras.map((lora) => (
          <option key={lora.id} value={lora.loraUrl}>
            {lora.name}
          </option>
        ))}
      </select>
      <p className="mt-1 text-xs text-muted-foreground">
        Apply one of your trained models to every page.
      </p>
    </div>
  );
}
