import { Link } from "react-router";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import V2Layout from "@/components/v2/V2Layout";
import { ToolsGrid } from "@/components/v2/ToolsGrid";

/**
 * v2 Tools catalog — the icon-tile grid (see ToolsGrid).
 *
 * Restored as the /v2/tools experience (the pre-merge v2 design). Every card
 * links to its in-v2 page so users stay in the v2 UI instead of being bounced
 * to a v1 /tools/... screen. Rendered inside V2Layout so the shared v2
 * sidebar/header and the admin/access-code gate still apply.
 */

export default function V2Tools() {
  return (
    <V2Layout>
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">AI Tools</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Powerful AI-powered tools to enhance your workflow.
            </p>
          </div>
          <Button asChild variant="outline" className="gap-2">
            <Link to="/v2/tools-helper">
              <Sparkles className="h-4 w-4" aria-hidden />
              Tools Guide
            </Link>
          </Button>
        </div>
        <ToolsGrid />
      </main>
    </V2Layout>
  );
}
