import V2Shell from "@/components/v2/V2Shell";
import { ToolsGrid } from "@/components/v2/ToolsGrid";

export default function Tools() {
  return (
    <V2Shell>
      <main className="mx-auto w-full max-w-5xl px-6 py-10">
        <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">Tools</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick a tool to get started.
        </p>
        <div className="mt-8">
          <ToolsGrid />
        </div>
      </main>
    </V2Shell>
  );
}
