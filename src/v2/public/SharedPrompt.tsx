/**
 * @file Public shared-prompt page (`/share/:slug`). Default-export v2 module
 *       lazy-mounted from src/App.tsx — the sanctioned v1→v2 bridge for ungated
 *       pages. Shows a shared prompt (copy actions, technique badges, usage
 *       notes) inside the consistent ShareLayout frame, with rich SEO/JSON-LD.
 * @layer public page (composition root)
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import type { ReactElement } from "react";
import { Helmet } from "react-helmet-async";
import { useParams } from "react-router";
import { Sparkles } from "lucide-react";
import { CopyButton } from "@/v2/features/share/CopyButton";
import { ShareLayout } from "@/v2/features/share/ShareLayout";
import { ShareLoading, ShareNotFound } from "@/v2/features/share/ShareStates";
import { useAffiliateReferrer, useSharedPrompt } from "@/v2/features/share/useShare";

export default function SharedPrompt(): ReactElement {
  const { slug } = useParams<{ slug: string }>();
  const { data: prompt, isLoading } = useSharedPrompt(slug);
  const affiliateLink = useAffiliateReferrer(prompt?.user_id);

  if (isLoading) {
    return <ShareLoading />;
  }
  if (!prompt) {
    return (
      <ShareNotFound
        title="Prompt not found"
        description="This prompt may have been removed, or the link is incorrect."
      />
    );
  }

  const title = prompt.title ?? "Shared prompt";
  const description = (prompt.original_prompt || "A shared prompt on Revven.").slice(0, 155);
  const canonicalUrl = `https://revven.com/share/${slug ?? ""}`;

  return (
    <ShareLayout
      seo={{ title: `${title} — Revven`, description, image: prompt.image_url ?? undefined }}
      hero={{
        kicker: "Shared prompt",
        icon: Sparkles,
        title,
        subtitle: prompt.category ? `A shared prompt for ${prompt.category} use` : "A shared prompt on Revven",
      }}
      cta={{
        title: "Create your own enhanced prompts",
        description:
          "Turn rough ideas into powerful, optimized AI prompts — with complexity analysis and technique recommendations built in.",
        href: affiliateLink ?? "/",
      }}
    >
      <Helmet>
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonicalUrl} />
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: title,
            description,
            url: canonicalUrl,
          })}
        </script>
      </Helmet>

      <div className="space-y-6">
        {prompt.complexity_level ? (
          <div className="flex justify-center">
            <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium capitalize text-muted-foreground">
              {prompt.complexity_level}
            </span>
          </div>
        ) : null}

        {prompt.image_url ? (
          <div className="overflow-hidden rounded-xl border border-border">
            <img src={prompt.image_url} alt="Prompt reference" className="h-auto w-full" />
          </div>
        ) : null}

        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Original prompt</h2>
            <CopyButton value={prompt.original_prompt} />
          </div>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{prompt.original_prompt}</p>
        </section>

        <section className="rounded-xl border border-primary/30 bg-primary/5 p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Enhanced prompt</h2>
            <CopyButton value={prompt.enhanced_prompt} />
          </div>
          <p className="whitespace-pre-wrap text-sm text-foreground">{prompt.enhanced_prompt}</p>
        </section>

        {prompt.techniques_used.length > 0 ? (
          <section>
            <h2 className="mb-2 text-base font-semibold">Techniques used</h2>
            <div className="flex flex-wrap gap-2">
              {prompt.techniques_used.map((technique, index) => (
                <span
                  key={`${String(index)}-${technique}`}
                  className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
                >
                  {technique}
                </span>
              ))}
            </div>
          </section>
        ) : null}

        {prompt.usage_notes ? (
          <section className="rounded-xl border border-border bg-muted/30 p-5">
            <h2 className="mb-2 text-base font-semibold">Usage notes</h2>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{prompt.usage_notes}</p>
          </section>
        ) : null}
      </div>
    </ShareLayout>
  );
}
