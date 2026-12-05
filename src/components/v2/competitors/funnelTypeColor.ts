/**
 * Token-based badge/border classes for funnel page types.
 * v1 used raw green/blue/purple/yellow/orange shades to distinguish types; on
 * v2 we express the same categorical distinction with semantic tokens plus
 * graduated primary opacity so it stays on-token in light and dark themes.
 */
export function getFunnelTypeColor(type: string): string {
  const colors: Record<string, string> = {
    upsell: "bg-primary/15 text-primary border-primary/30",
    downsell: "bg-primary/10 text-foreground border-border",
    order_form: "bg-secondary text-secondary-foreground border-border",
    thank_you: "bg-muted text-muted-foreground border-border",
    bump: "bg-accent text-accent-foreground border-border",
  };
  return colors[type] || "bg-muted text-muted-foreground border-border";
}
