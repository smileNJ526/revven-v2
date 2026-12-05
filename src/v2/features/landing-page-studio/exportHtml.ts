/**
 * @file Landing Page Studio HTML export builder — pure logic.
 * @layer feature:landing-page-studio (logic)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, side-effect-free: turns generated copy + brand settings into a
 * sanitized, standalone HTML document. All dynamic text is HTML-escaped and the
 * whole document is run through DOMPurify before it is returned, so callers can
 * hand the string straight to a download or clipboard action. Extracted from the
 * presentational ExportPanel so it can be unit-tested and shared without pulling
 * a React component into the graph.
 */
import DOMPurify from "dompurify";
import type { BrandSettings, GeneratedCopy } from "./api";
import { cssRadiusFor, fontFamilyFor } from "./constants";

/** Escapes text for safe interpolation into HTML. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Assembles a sanitized, standalone HTML document from the generated copy.
 * The hero includes a lead-capture form whose `action` points at a
 * `YOUR_FORM_HANDLER_URL_HERE` placeholder the user swaps for their form/CRM
 * webhook (see ExportPanel's connection instructions).
 */
export function buildHtml(
  copy: GeneratedCopy,
  brand: BrandSettings,
  businessName: string,
): string {
  const primary = escapeHtml(brand.primaryColor);
  const secondary = escapeHtml(brand.secondaryColor);
  const font = fontFamilyFor(brand.fontStyle);
  const radius = cssRadiusFor(brand.ctaButtonStyle);
  const title = escapeHtml(businessName === "" ? "Landing Page" : businessName);

  const benefits = (copy.benefits?.items ?? [])
    .map(
      (item) =>
        `<div class="card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description)}</p></div>`,
    )
    .join("");
  const testimonials = (copy.socialProof?.testimonials ?? [])
    .map(
      (item) =>
        `<blockquote class="card"><p>"${escapeHtml(item.quote)}"</p><footer>${escapeHtml(item.name)}, ${escapeHtml(item.title)}</footer></blockquote>`,
    )
    .join("");
  const features = (copy.features?.items ?? [])
    .map(
      (item) =>
        `<div class="card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description)}</p></div>`,
    )
    .join("");
  const faqs = (copy.faq?.items ?? [])
    .map(
      (item) =>
        `<div class="faq"><h3>${escapeHtml(item.question)}</h3><p>${escapeHtml(item.answer)}</p></div>`,
    )
    .join("");

  const raw = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  :root { --primary: ${primary}; --secondary: ${secondary}; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ${font}; color: #1a1a1a; line-height: 1.6; }
  .container { max-width: 1100px; margin: 0 auto; padding: 0 24px; }
  section { padding: 72px 0; }
  h1 { font-size: 44px; margin: 0 0 16px; }
  h2 { font-size: 32px; text-align: center; margin: 0 0 40px; }
  .hero { background: var(--primary); color: #fff; text-align: center; }
  .cta { display: inline-block; background: var(--secondary); color: #fff; text-decoration: none;
         padding: 16px 32px; border-radius: ${radius}; font-weight: 700; margin-top: 24px; }
  .lead-form { display: flex; flex-direction: column; gap: 12px; max-width: 420px; margin: 24px auto 0; text-align: left; }
  .lead-form input { width: 100%; padding: 14px 16px; border: 1px solid rgba(0,0,0,0.12); border-radius: 8px; font-size: 16px; }
  .lead-form .cta { width: 100%; margin-top: 4px; border: none; cursor: pointer; text-align: center; }
  .grid { display: grid; gap: 24px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
  .card { background: #f8f8f8; border-radius: 12px; padding: 24px; }
  .card h3 { margin-top: 0; }
  blockquote { margin: 0; }
  blockquote footer { margin-top: 12px; font-weight: 600; color: var(--primary); }
  .faq { border-bottom: 1px solid #e5e5e5; padding: 16px 0; }
  .final { background: var(--primary); color: #fff; text-align: center; }
  .urgent { color: var(--secondary); font-weight: 700; }
  footer.site { text-align: center; padding: 32px 0; color: #888; font-size: 14px; }
</style>
</head>
<body>
  <section class="hero">
    <div class="container">
      <h1>${escapeHtml(copy.hero?.headline ?? title)}</h1>
      <p>${escapeHtml(copy.hero?.subheadline ?? "")}</p>
      <form class="lead-form" action="YOUR_FORM_HANDLER_URL_HERE" method="POST">
        <input type="text" name="first_name" placeholder="First name" required />
        <input type="text" name="last_name" placeholder="Last name" required />
        <input type="email" name="email" placeholder="Email address" required />
        <input type="tel" name="phone" placeholder="Phone number" />
        <button type="submit" class="cta">${escapeHtml(copy.hero?.ctaText ?? "Get Started")}</button>
      </form>
    </div>
  </section>
  ${benefits === "" ? "" : `<section><div class="container"><h2>${escapeHtml(copy.benefits?.headline ?? "Benefits")}</h2><div class="grid">${benefits}</div></div></section>`}
  ${testimonials === "" ? "" : `<section style="background:#fafafa"><div class="container"><h2>${escapeHtml(copy.socialProof?.headline ?? "What people say")}</h2><div class="grid">${testimonials}</div></div></section>`}
  ${features === "" ? "" : `<section><div class="container"><h2>${escapeHtml(copy.features?.headline ?? "Features")}</h2><div class="grid">${features}</div></div></section>`}
  ${faqs === "" ? "" : `<section style="background:#fafafa"><div class="container"><h2>${escapeHtml(copy.faq?.headline ?? "FAQ")}</h2>${faqs}</div></section>`}
  <section class="final" id="cta">
    <div class="container">
      <h2 style="color:#fff">${escapeHtml(copy.finalCta?.headline ?? "Ready to get started?")}</h2>
      <p class="urgent">${escapeHtml(copy.finalCta?.urgencyText ?? "")}</p>
      <a class="cta" href="#">${escapeHtml(copy.finalCta?.ctaText ?? "Get Started")}</a>
    </div>
  </section>
  <footer class="site">© ${title}. All rights reserved.</footer>
</body>
</html>`;

  return DOMPurify.sanitize(raw, {
    WHOLE_DOCUMENT: true,
    ADD_TAGS: ["style"],
    ADD_ATTR: ["style", "action", "method"],
  });
}
