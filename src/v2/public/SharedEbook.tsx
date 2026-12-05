/**
 * @file Public shared-book page (`/shared-book/:slug`). Default-export v2 module
 *       lazy-mounted from src/App.tsx. Resolves to either an ebook (chapters) or
 *       a coloring book (image grid), with TXT/PDF downloads gated by the
 *       owner's `allow_download` flag, inside the consistent ShareLayout frame.
 * @layer public page (composition root)
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { useState, type ReactElement } from "react";
import { useParams } from "react-router";
import { BookOpen, Download, FileText, Loader2, Palette } from "lucide-react";
import { toast } from "sonner";
import { exportBookPdf } from "@/v2/features/share/exportBookPdf";
import { ShareLayout } from "@/v2/features/share/ShareLayout";
import { ShareLoading, ShareNotFound } from "@/v2/features/share/ShareStates";
import { useAffiliateReferrer, useSharedBook } from "@/v2/features/share/useShare";
import type { SharedBook } from "@/v2/features/share/api";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60";
const outlineButton =
  "inline-flex items-center justify-center gap-2 rounded-full border border-border bg-background px-5 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60";

function sanitizeFileBase(title: string): string {
  return title.replace(/[^a-z0-9]/gi, "_");
}

function BookDownloads({ book }: { book: SharedBook }): ReactElement | null {
  const [exporting, setExporting] = useState(false);
  const hasContent = book.kind === "ebook" ? book.chapters.length > 0 : book.pages.length > 0;
  if (!book.allow_download || !hasContent) {
    return null;
  }

  function handleDownloadTxt(): void {
    if (book.kind !== "ebook") {
      return;
    }
    const parts = [book.title, `By ${book.author_name}`, "", "---", ""];
    for (const chapter of book.chapters) {
      parts.push(`Chapter ${String(chapter.chapterNumber)}: ${chapter.title}`, "", chapter.content, "", "---", "");
    }
    const blob = new Blob([parts.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${sanitizeFileBase(book.title)}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Download started");
  }

  async function handleDownloadPdf(): Promise<void> {
    setExporting(true);
    try {
      await exportBookPdf(book);
      toast.success("PDF downloaded");
    } catch {
      toast.error("Couldn’t export the PDF");
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      {book.kind === "ebook" ? (
        <button type="button" onClick={handleDownloadTxt} className={outlineButton}>
          <FileText className="h-4 w-4" />
          Download .txt
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => {
          void handleDownloadPdf();
        }}
        disabled={exporting}
        className={primaryButton}
      >
        {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        {exporting ? "Exporting…" : "Download book"}
      </button>
    </>
  );
}

export default function SharedEbook(): ReactElement {
  const { slug } = useParams<{ slug: string }>();
  const { data: book, isLoading } = useSharedBook(slug);
  const affiliateLink = useAffiliateReferrer(book?.user_id);

  if (isLoading) {
    return <ShareLoading />;
  }
  if (!book) {
    return (
      <ShareNotFound
        title="Book not found"
        description="This book may have been removed, or the link is incorrect."
      />
    );
  }

  const isColoring = book.kind === "coloring";
  const kindLabel = isColoring ? "coloring book" : "ebook";

  return (
    <ShareLayout
      contentClassName="max-w-4xl"
      seo={{
        title: `${book.title} — Revven`,
        description: `${book.title} — a shared ${kindLabel} by ${book.author_name}, created with Revven.`,
        image: book.book_cover_url ?? undefined,
      }}
      hero={{
        kicker: isColoring ? "Shared coloring book" : "Shared ebook",
        icon: isColoring ? Palette : BookOpen,
        title: book.title,
        subtitle: `By ${book.author_name}`,
        actions: <BookDownloads book={book} />,
      }}
      cta={{
        title: "Create your own books",
        description: "Write full ebooks and coloring books in minutes with Revven's AI book studio.",
        href: affiliateLink ?? "/",
      }}
    >
      <div className="space-y-8">
        {book.book_cover_url ? (
          <div className="flex justify-center">
            <img
              src={book.book_cover_url}
              alt={`${book.title} cover`}
              className="max-h-[60vh] w-auto rounded-xl border border-border shadow-sm"
            />
          </div>
        ) : null}

        <dl className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-card p-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Author</dt>
            <dd className="font-medium">{book.author_name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Type</dt>
            <dd className="font-medium">{isColoring ? "Coloring book" : "Ebook"}</dd>
          </div>
          {book.kind === "ebook" ? (
            <div>
              <dt className="text-muted-foreground">Topic</dt>
              <dd className="font-medium">{book.topic}</dd>
            </div>
          ) : (
            <div>
              <dt className="text-muted-foreground">Theme</dt>
              <dd className="font-medium">{book.theme}</dd>
            </div>
          )}
        </dl>

        {book.kind === "ebook" && book.chapters.length > 0 ? (
          <section className="space-y-6 border-t border-border pt-6">
            <h2 className="text-lg font-semibold">Chapters</h2>
            {book.chapters.map((chapter) => (
              <article key={chapter.chapterNumber} className="space-y-2">
                <h3 className="text-base font-semibold text-primary">
                  Chapter {chapter.chapterNumber}: {chapter.title}
                </h3>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{chapter.content}</p>
              </article>
            ))}
          </section>
        ) : null}

        {book.kind === "coloring" && book.pages.length > 0 ? (
          <section className="space-y-4 border-t border-border pt-6">
            <h2 className="text-lg font-semibold">Pages</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {book.pages.map((page) => (
                <figure key={page.pageNumber} className="space-y-2">
                  {page.imageUrl ? (
                    <img
                      src={page.imageUrl}
                      alt={`Page ${String(page.pageNumber)}`}
                      className="w-full rounded-lg border border-border shadow-sm"
                    />
                  ) : null}
                  <figcaption className="text-center text-xs text-muted-foreground">
                    Page {page.pageNumber}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </ShareLayout>
  );
}
