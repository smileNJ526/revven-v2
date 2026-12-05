/**
 * Table → in-app URL map for records synced to the FSAOS search index.
 * Mirrors the map used by the Supabase triggers; used as a fallback when a
 * record was indexed before the trigger started emitting a `url` field.
 *
 * `col` names the record field that fills the placeholder (default "id").
 */
const RECORD_URL_MAP: Record<string, { url: (v: string) => string; col?: string }> = {
  prompts:                   { url: (v) => `/v2/my-prompts?prompt=${v}` },
  user_images:               { url: (v) => `/v2/my-library?image=${v}` },
  image_tags:                { url: (v) => `/v2/my-library?image=${v}`, col: "image_id" },
  image_packs:               { url: (v) => `/v2/my-library?pack=${v}` },
  user_videos:               { url: (v) => `/v2/library?video=${v}` },
  transcriptions:            { url: (v) => `/v2/tools/transcription?transcription=${v}` },
  conversations:             { url: (v) => `/v2/chat/${v}` },
  messages:                  { url: (v) => `/v2/chat/${v}`, col: "conversation_id" },
  dm_conversations:          { url: (v) => `/v2/messages?conversation=${v}` },
  direct_messages:           { url: (v) => `/v2/messages?conversation=${v}`, col: "conversation_id" },
  community_posts:           { url: (v) => `/v2/feed?post=${v}` },
  post_reactions:            { url: (v) => `/v2/feed?post=${v}`, col: "post_id" },
  forum_threads:             { url: (v) => `/v2/forums/thread/${v}` },
  forum_replies:             { url: (v) => `/v2/forums/thread/${v}`, col: "thread_id" },
  forum_votes:               { url: (v) => `/v2/forums/thread/${v}`, col: "thread_id" },
  suggestions:               { url: (v) => `/v2/suggestions?suggestion=${v}` },
  sent_emails:               { url: (v) => `/v2/my-emails/${v}` },
  my_emails:                 { url: (v) => `/v2/my-emails/${v}` },
  email_projects:            { url: (v) => `/v2/tools/email-generator?project=${v}` },
  vsl_projects:              { url: (v) => `/v2/tools/vsl-generator?project=${v}` },
  newsletter_projects:       { url: (v) => `/v2/tools/newsletter-generator?project=${v}` },
  scraper_projects:          { url: (v) => `/v2/tools/web-scraper?project=${v}` },
  youtube_script_projects:   { url: (v) => `/v2/tools/news-jacking-youtube?project=${v}` },
  persona_projects:          { url: (v) => `/v2/tools/persona-generator?project=${v}` },
  landing_page_projects:     { url: (v) => `/v2/landing-page-studio?project=${v}` },
  form_submissions:          { url: (v) => `/v2/landing-page-studio?submission=${v}` },
  content_calendar_projects: { url: (v) => `/v2/content-calendar?project=${v}` },
  content_calendars:         { url: (v) => `/v2/content-calendar?project=${v}`, col: "project_id" },
  coloring_book_projects:    { url: (v) => `/v2/coloring-book-generator?project=${v}` },
  ebook_projects:            { url: (v) => `/v2/ebook-generator?project=${v}` },
  funnel_blueprint_projects: { url: (v) => `/v2/tools/funnel-blueprint?project=${v}` },
  lead_magnet_projects:      { url: (v) => `/v2/lead?project=${v}` },
  brand_voices:              { url: (v) => `/v2/brand-voice-creator?id=${v}` },
  music_tracks:              { url: (v) => `/v2/suno-studio?track=${v}` },
  trained_loras:             { url: (v) => `/v2/clones?clone=${v}` },
  competitors:               { url: (v) => `/v2/competitor-intelligence/competitors/${v}` },
  competitor_emails:         { url: (v) => `/v2/competitor-intelligence/emails/${v}` },
  competitor_email_analysis: { url: (v) => `/v2/competitor-intelligence/emails/${v}`, col: "email_id" },
  offers:                    { url: (v) => `/v2/competitor-intelligence/competitors/${v}`, col: "competitor_id" },
  knowledge_bases:           { url: (v) => `/v2/knowledge-bases?kb=${v}` },
  knowledge_base_documents:  { url: (v) => `/v2/knowledge-bases?doc=${v}` },
  workspaces:                { url: (v) => `/v2/workspaces?workspace=${v}` },
  profiles:                  { url: (v) => `/v2/members/${v}` },
};

/**
 * Resolve the in-app URL for a synced record: prefer the `url` the trigger
 * emitted (relative paths only); otherwise derive it from the item type and
 * the record's own fields. Returns null when neither works.
 */
export function urlForRecord(
  itemType: string,
  typeData: Record<string, unknown> | undefined | null,
): string | null {
  const emitted = typeData?.url;
  if (typeof emitted === "string" && emitted.startsWith("/")) return emitted;

  const entry = RECORD_URL_MAP[itemType];
  if (!entry) return null;
  const v = typeData?.[entry.col ?? "id"];
  return typeof v === "string" && v ? entry.url(v) : null;
}
