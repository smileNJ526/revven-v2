/**
 * Tool title → v2 route resolution.
 *
 * Lives outside the page components so a component file exports only
 * components (keeps React Fast Refresh working) and so the header search can
 * resolve routes without importing a page module.
 */

/**
 * Tools whose v2 page lives at a bespoke path rather than the conventional
 * `/v2/tools/{id}`. Keyed by tool title.
 */
export const DEDICATED_ROUTES: Record<string, string> = {
  "Book Cover Generator": "/v2/book-cover-generator",
  "App Designer": "/v2/app-designer",
  "Morph Me": "/v2/morph-me",
  "Hooks On Tap": "/v2/tools/hooks-on-tap",
  "Non-Fiction Ebook Generator": "/v2/ebook-generator",
  "Social Media Calendar": "/v2/content-calendar",
  "Newsletter Generator": "/v2/tools/newsletter-generator",
  "Web Scraper": "/v2/tools/web-scraper",
  "VSL Script Generator": "/v2/tools/vsl-generator",
  "Audio Transcription": "/v2/tools/transcription",
  "Perfect Hire Generator": "/v2/tools/perfect-hire",
  "Ultimate Logo Generator": "/v2/tools/logo-generator",
  "Presentation Pal": "/v2/gamma",
  "Revven Music Studio": "/v2/suno-studio",
  "Ultimate Email Generator": "/v2/tools/email-generator",
  "Customer Persona Generator": "/v2/tools/persona-generator",
  "Competitor Intelligence": "/v2/competitor-intelligence",
};

/** Resolves a tool card to its v2 route. */
export function toolRoute(tool: { id: string; title: string }): string {
  return DEDICATED_ROUTES[tool.title] ?? `/v2/tools/${tool.id}`;
}
