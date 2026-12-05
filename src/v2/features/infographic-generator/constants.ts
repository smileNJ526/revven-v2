/**
 * @file Infographic Generator static options: style templates and size presets.
 * @layer feature:infographic-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form. Style thumbnails live in
 * the public Supabase storage bucket; each file name matches the style id.
 */

/** A single selectable visual style. */
export interface StyleTemplate {
  /** Style id sent to the edge function. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** One-line description. */
  readonly description: string;
  /** Thumbnail URL. */
  readonly thumbnail: string;
}

/** The categories the style templates are grouped under. */
export type StyleCategory = "classic" | "tech" | "retro" | "artistic" | "themed";

/** A selectable category tab option. */
export interface StyleCategoryOption {
  /** Category value used as the tab key. */
  readonly value: StyleCategory;
  /** Display label. */
  readonly label: string;
}

/** A selectable output size preset. */
export interface SizePreset {
  /** Size id sent to the edge function. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** One-line description of where it fits. */
  readonly description: string;
}

/** Builds a public storage URL for a style thumbnail. */
function thumb(id: string): string {
  const rawBase: unknown = import.meta.env.VITE_SUPABASE_URL;
  const base = typeof rawBase === "string" ? rawBase : "";
  return `${base}/storage/v1/object/public/style-thumbnails/${id}.png`;
}

/** Style templates grouped by category, in display order. */
export const STYLE_TEMPLATES: Readonly<Record<StyleCategory, readonly StyleTemplate[]>> = {
  classic: [
    { id: "whiteboard", name: "Whiteboard", description: "Hand-drawn marker sketches", thumbnail: thumb("whiteboard") },
    { id: "chalkboard", name: "Chalkboard", description: "Chalk on green board", thumbnail: thumb("chalkboard") },
    { id: "stickyNotes", name: "Sticky Notes", description: "Colorful notes on corkboard", thumbnail: thumb("stickyNotes") },
    { id: "notebook", name: "Notebook Paper", description: "College ruled paper", thumbnail: thumb("notebook") },
    { id: "lockerRoom", name: "Locker Room", description: "Sports whiteboard", thumbnail: thumb("lockerRoom") },
  ],
  tech: [
    { id: "blueprint", name: "Blueprint", description: "Technical drawing style", thumbnail: thumb("blueprint") },
    { id: "neonCyberpunk", name: "Neon Cyberpunk", description: "Glowing futuristic tech", thumbnail: thumb("neonCyberpunk") },
    { id: "isometric3D", name: "Isometric 3D", description: "Modern tech startup", thumbnail: thumb("isometric3D") },
    { id: "minimalist", name: "Minimalist", description: "Ultra-clean design", thumbnail: thumb("minimalist") },
    { id: "subwayMap", name: "Subway Map", description: "Transit wayfinding", thumbnail: thumb("subwayMap") },
    { id: "spaceMission", name: "Space Mission", description: "NASA mission control", thumbnail: thumb("spaceMission") },
  ],
  retro: [
    { id: "retroPoster", name: "Retro Poster", description: "Mid-century advertising", thumbnail: thumb("retroPoster") },
    { id: "newspaper", name: "Newspaper", description: "Vintage editorial", thumbnail: thumb("newspaper") },
    { id: "vintagePostcard", name: "Vintage Postcard", description: "Travel postcard", thumbnail: thumb("vintagePostcard") },
    { id: "dinerMenu", name: "Diner Menu", description: "1950s American diner", thumbnail: thumb("dinerMenu") },
    { id: "neonDinerSign", name: "Neon Diner Sign", description: "Roadside neon", thumbnail: thumb("neonDinerSign") },
    { id: "recipeCard", name: "Recipe Card", description: "Vintage kitchen card", thumbnail: thumb("recipeCard") },
  ],
  artistic: [
    { id: "comicBook", name: "Comic Book", description: "Pop art style", thumbnail: thumb("comicBook") },
    { id: "polaroidWall", name: "Polaroid Wall", description: "Pinned photos", thumbnail: thumb("polaroidWall") },
    { id: "tornPaperCollage", name: "Torn Paper Collage", description: "Mixed media art", thumbnail: thumb("tornPaperCollage") },
    { id: "blacklightPoster", name: "Blacklight Poster", description: "Psychedelic 70s", thumbnail: thumb("blacklightPoster") },
    { id: "stainedGlass", name: "Stained Glass", description: "Medieval cathedral", thumbnail: thumb("stainedGlass") },
    { id: "jungleExplorer", name: "Jungle Explorer", description: "Field journal", thumbnail: thumb("jungleExplorer") },
  ],
  themed: [
    { id: "videoGameUI", name: "Video Game UI", description: "Retro 8-bit arcade", thumbnail: thumb("videoGameUI") },
    { id: "labReport", name: "Lab Report", description: "Scientific research", thumbnail: thumb("labReport") },
  ],
};

/** The category tabs, in display order. */
export const STYLE_CATEGORIES: readonly StyleCategoryOption[] = [
  { value: "classic", label: "Classic" },
  { value: "tech", label: "Tech" },
  { value: "retro", label: "Retro" },
  { value: "artistic", label: "Artistic" },
  { value: "themed", label: "Themed" },
];

/** The output size presets, in display order. */
export const SIZE_PRESETS: readonly SizePreset[] = [
  { id: "square", name: "Square (1:1)", description: "Instagram feed, Facebook" },
  { id: "portrait", name: "Portrait (9:16)", description: "Stories, TikTok, Pinterest" },
  { id: "landscape", name: "Landscape (16:9)", description: "YouTube, LinkedIn, Twitter" },
  { id: "instagram", name: "Instagram Portrait (4:5)", description: "Instagram feed (vertical)" },
  { id: "printable", name: "Printable (3:2)", description: "PDF downloads, lead magnets" },
];

/** Default output size (matches the edge function's fallback). */
export const DEFAULT_SIZE = "square";

/** Every download format the preview offers. */
export type DownloadFormat = "png" | "jpg";
