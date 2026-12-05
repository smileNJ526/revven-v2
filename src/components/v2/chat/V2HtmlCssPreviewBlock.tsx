import { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Eye, Copy, Check, X, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 restyle of src/components/chat/HtmlCssPreviewBlock.tsx.
 * Behavior parity: inline preview/copy + fullscreen preview modal (custom
 * portal, since the fullscreen viewer is a bespoke overlay in v1 too).
 *
 * DOCUMENTED EXCEPTION: the rendered iframe/preview surface intentionally uses
 * a literal white background (`bg-[#fff]` via srcDoc + the code panel) because
 * it renders arbitrary user HTML/CSS in a sandboxed document — it must NOT
 * inherit v2 theme tokens, mirroring v1. This is the code-preview equivalent of
 * the syntax-highlight theme exception.
 */
interface V2HtmlCssPreviewBlockProps {
  language: "html" | "css";
  code: string;
}

const buildSrcDoc = (language: "html" | "css", code: string): string => {
  const baseStyle = `html,body{margin:0;padding:12px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#fff;color:#111;line-height:1.5}`;
  if (language === "html") {
    const hasHtmlTag = /<html[\s>]/i.test(code);
    if (hasHtmlTag) return code;
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${baseStyle}</style></head><body>${code}</body></html>`;
  }
  const demo = `
    <h1>Heading 1</h1>
    <h2>Heading 2</h2>
    <p>The quick brown fox jumps over the lazy dog. <a href="#">A link</a>.</p>
    <button>Button</button>
    <ul><li>Item one</li><li>Item two</li></ul>
    <div class="card"><p>Card content</p></div>
  `;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${baseStyle}</style><style>${code}</style></head><body>${demo}</body></html>`;
};

export const V2HtmlCssPreviewBlock = ({ language, code }: V2HtmlCssPreviewBlockProps) => {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);
  const [inlineCopied, setInlineCopied] = useState(false);
  const srcDoc = useMemo(() => buildSrcDoc(language, code), [language, code]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handler);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const copyCode = async (which: "inline" | "modal") => {
    try {
      await navigator.clipboard.writeText(code);
      v2Toast.success({ description: "Code copied" });
      if (which === "modal") {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } else {
        setInlineCopied(true);
        setTimeout(() => setInlineCopied(false), 1500);
      }
    } catch {
      v2Toast.error({ description: "Copy failed" });
    }
  };

  const modal = open
    ? createPortal(
        <div
          className={cn(
            "fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm sm:p-8",
            portalClass,
          )}
          style={{ zoom: scale }}
          onClick={() => setOpen(false)}
        >
          <div
            className="flex h-full max-h-[95vh] w-full max-w-[1400px] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <span className="font-mono text-sm uppercase tracking-wide text-muted-foreground">
                {language} preview
              </span>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-md border border-border bg-muted p-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setTab("preview")}
                    className={cn(
                      "flex h-auto items-center gap-1.5 rounded-sm px-3 py-1 text-xs font-normal transition-colors",
                      tab === "preview"
                        ? "bg-background text-foreground shadow-sm hover:bg-background"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setTab("code")}
                    className={cn(
                      "flex h-auto items-center gap-1.5 rounded-sm px-3 py-1 text-xs font-normal transition-colors",
                      tab === "code"
                        ? "bg-background text-foreground shadow-sm hover:bg-background"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Code
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => copyCode("modal")}
                  className="flex h-auto items-center gap-1.5 rounded-md border-border bg-background px-3 py-1.5 text-xs font-normal transition-colors hover:bg-muted"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  className="flex h-auto items-center gap-1.5 rounded-md border-border bg-background px-3 py-1.5 text-xs font-normal transition-colors hover:bg-muted"
                  aria-label="Close"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </Button>
              </div>
            </div>
            {/* Sandbox surface — literal white (documented exception). */}
            <div className="flex-1 overflow-hidden bg-[#fff]">
              {tab === "preview" ? (
                <iframe
                  title={`${language}-fullscreen-preview`}
                  srcDoc={srcDoc}
                  sandbox=""
                  className="h-full w-full bg-[#fff]"
                  style={{ border: 0 }}
                />
              ) : (
                <pre className="m-0 h-full w-full overflow-auto bg-muted p-4 text-sm text-foreground">
                  <code className={`language-${language}`}>{code}</code>
                </pre>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      <div className="my-5 overflow-hidden rounded-lg border border-border bg-muted/30">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/60 px-3 py-2">
          <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            {language}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setTab("preview");
                setOpen(true);
              }}
              className="flex h-auto items-center gap-1.5 rounded-md border-border bg-background/60 px-2.5 py-1 text-xs font-normal text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => copyCode("inline")}
              className="flex h-auto items-center gap-1.5 rounded-md border-border bg-background/60 px-2 py-1 text-xs font-normal text-muted-foreground transition-colors hover:text-foreground"
              title="Copy code"
            >
              {inlineCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {inlineCopied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
        <pre className="m-0 overflow-x-auto bg-muted p-4 text-sm text-foreground">
          <code className={`language-${language}`}>{code}</code>
        </pre>
      </div>
      {modal}
    </>
  );
};
