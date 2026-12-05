/**
 * @file Public shared-VSL page (`/vsl/:slug`). Default-export v2 module
 *       lazy-mounted from src/App.tsx. Shows a shared video sales letter script
 *       with a copyable full script and a per-section breakdown, inside the
 *       consistent ShareLayout frame.
 * @layer public page (composition root)
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import type { ReactElement } from "react";
import { useParams } from "react-router";
import { ChevronDown, FileText } from "lucide-react";
import { CopyButton } from "@/v2/features/share/CopyButton";
import { ShareLayout } from "@/v2/features/share/ShareLayout";
import { ShareLoading, ShareNotFound } from "@/v2/features/share/ShareStates";
import { useAffiliateReferrer, useSharedVsl } from "@/v2/features/share/useShare";
import { extractVslSections } from "@/v2/features/share/vslSections";

export default function SharedVSL(): ReactElement {
  const { slug } = useParams<{ slug: string }>();
  const { data: vsl, isLoading } = useSharedVsl(slug);
  const affiliateLink = useAffiliateReferrer(vsl?.user_id);

  if (isLoading) {
    return <ShareLoading />;
  }
  if (!vsl) {
    return (
      <ShareNotFound
        title="VSL script not found"
        description="This VSL script doesn’t exist or is no longer shared publicly."
      />
    );
  }

  const script = vsl.generated_script ?? "";
  const sections = script ? extractVslSections(script) : [];

  return (
    <ShareLayout
      seo={{ title: `${vsl.project_name} — Revven`, description: `A shared VSL script for ${vsl.product_name}.` }}
      hero={{ kicker: "Shared VSL script", icon: FileText, title: vsl.project_name, subtitle: vsl.product_name }}
      cta={{
        title: "Create your own VSL scripts",
        description: "Generate high-converting video sales letter scripts in minutes with Revven.",
        href: affiliateLink ?? "/",
      }}
    >
      {script ? (
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">VSL script</h2>
                {vsl.tone ? <p className="text-xs text-muted-foreground">Tone: {vsl.tone}</p> : null}
              </div>
              <CopyButton value={script} label="Copy script" />
            </div>
            <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-lg bg-muted/40 p-4 font-mono text-sm text-foreground">
              {script}
            </pre>
          </section>

          {sections.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">Section breakdown</h2>
              <div className="space-y-2">
                {sections.map((section) => (
                  <details key={section.name} className="group rounded-lg border border-border bg-card">
                    <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3 text-sm font-medium">
                      {section.name}
                      <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="space-y-3 border-t border-border px-4 py-3">
                      <pre className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 font-mono text-sm">
                        {section.content}
                      </pre>
                      <CopyButton value={section.content} label="Copy section" />
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">No script has been generated for this project yet.</p>
        </div>
      )}
    </ShareLayout>
  );
}
