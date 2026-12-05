/**
 * @file Theme selector: light / dark / system (app-wide via next-themes).
 * @layer components
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Lives on the Settings page (the navbar deliberately has no theme control).
 * next-themes' provider is mounted by v1's App.tsx, so the choice applies to
 * both worlds and persists in localStorage.
 */
import { ComputerDesktopIcon, MoonIcon, SunIcon } from "@heroicons/react/24/outline";
import { useTheme } from "next-themes";
import type { ComponentType, ReactElement, SVGProps } from "react";
import { cn } from "@/shared/utils";

interface ThemeOption {
  value: "light" | "dark" | "system";
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const THEME_OPTIONS: readonly ThemeOption[] = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: ComputerDesktopIcon },
];

/** Radio-style segmented control bound to the shared next-themes state. */
export function ThemeSelector(): ReactElement {
  const { theme, setTheme } = useTheme();

  return (
    <div role="radiogroup" aria-label="Theme" className="flex flex-wrap gap-2">
      {THEME_OPTIONS.map((option) => {
        const Icon = option.icon;
        const selected = theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => {
              setTheme(option.value);
            }}
            className={cn(
              "flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-primary bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
            )}
          >
            <Icon aria-hidden="true" className="h-5 w-5" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
