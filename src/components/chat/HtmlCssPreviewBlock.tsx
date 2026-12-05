import { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Eye, Copy, Check, X, Code2 } from "lucide-react";
import { toast } from "sonner";

interface HtmlCssPreviewBlockProps {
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

export const HtmlCssPreviewBlock = ({ language, code }: HtmlCssPreviewBlockProps) => {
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
      toast.success("Code copied");
      if (which === "modal") {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } else {
        setInlineCopied(true);
        setTimeout(() => setInlineCopied(false), 1500);
      }
    } catch {
      toast.error("Copy failed");
    }
  };

  const modal = open
    ? createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-background border border-border rounded-xl shadow-2xl w-full h-full max-w-[1400px] max-h-[95vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border gap-3 flex-wrap">
              <span className="text-sm font-mono uppercase tracking-wide text-muted-foreground">
                {language} preview
              </span>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-md bg-muted p-0.5 border border-border">
                  <button
                    type="button"
                    onClick={() => setTab("preview")}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1 text-xs rounded-sm transition-colors",
                      tab === "preview"
                        ? "bg-background shadow-sm text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("code")}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1 text-xs rounded-sm transition-colors",
                      tab === "code"
                        ? "bg-background shadow-sm text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Code
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => copyCode("modal")}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-border bg-background hover:bg-muted transition-colors"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-border bg-background hover:bg-muted transition-colors"
                  aria-label="Close"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden bg-white">
              {tab === "preview" ? (
                <iframe
                  title={`${language}-fullscreen-preview`}
                  srcDoc={srcDoc}
                  sandbox=""
                  className="w-full h-full bg-white"
                  style={{ border: 0 }}
                />
              ) : (
                <pre className="w-full h-full overflow-auto p-4 bg-muted text-sm m-0">
                  <code className={`language-${language}`}>{code}</code>
                </pre>
              )}
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <div className="my-5 rounded-lg border border-border overflow-hidden bg-muted/30">
        <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/60 gap-2">
          <span className="text-xs font-mono uppercase tracking-wide text-muted-foreground">
            {language}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab("preview");
                setOpen(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border border-border bg-background/60 text-muted-foreground hover:text-foreground hover:bg-background transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => copyCode("inline")}
              className="flex items-center gap-1.5 px-2 py-1 text-xs rounded-md border border-border bg-background/60 text-muted-foreground hover:text-foreground transition-colors"
              title="Copy code"
            >
              {inlineCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {inlineCopied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
        <pre className="p-4 bg-muted overflow-x-auto text-sm m-0">
          <code className={`language-${language}`}>{code}</code>
        </pre>
      </div>
      {modal}
    </>
  );
};
