import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { markdownComponents } from "@/components/v2/chat/V2ChatMessage";

/**
 * Markdown renderer for Revven Agent messages — reuses the v2 chat pipeline
 * (same components/styling), minus rehypeRaw: agent content from FSAOS is
 * rendered without raw-HTML passthrough as a sanitization measure.
 */
export const RevsMarkdown = memo(({ content }: { content: string }) => (
  <div className="text-sm [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} components={markdownComponents}>
      {content}
    </ReactMarkdown>
  </div>
));
RevsMarkdown.displayName = "RevsMarkdown";
