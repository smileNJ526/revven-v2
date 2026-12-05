import { useState } from "react";
import { useParams, Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, Palette, Download, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { jsPDF } from "jspdf";
import { useStoreReferrer } from "@/hooks/useStoreReferrer";

type Chapter = {
  chapterNumber: number;
  title: string;
  content: string;
};

type ColoringPage = {
  pageNumber: number;
  prompt: string;
  imageUrl: string;
};

export default function SharedEbook() {
  const { slug } = useParams<{ slug: string }>();

  const { data: book, isLoading } = useQuery({
    queryKey: ["shared-ebook", slug],
    queryFn: async () => {
      const { data: ebook } = await supabase
        .from("ebook_projects")
        .select("*")
        .eq("share_slug", slug)
        .maybeSingle();

      if (ebook) return { ...ebook, type: "ebook" as const };

      const { data: coloring } = await supabase
        .from("coloring_book_projects")
        .select("*")
        .eq("share_slug", slug)
        .maybeSingle();

      if (coloring) return { ...coloring, type: "coloring" as const };

      return null;
    },
    enabled: !!slug,
  });

  useStoreReferrer((book as any)?.user_id);

  const chapters = (book?.type === "ebook" ? (book.chapters as Chapter[] ?? []) : []);
  const pages = (book?.type === "coloring" ? (book.pages as ColoringPage[] ?? []) : []);

  const handleDownloadTxt = () => {
    if (!book || book.type !== "ebook") return;
    let content = `${book.title}\nBy ${book.author_name}\n\n---\n\n`;
    for (const ch of chapters) {
      content += `Chapter ${ch.chapterNumber}: ${ch.title}\n\n${ch.content}\n\n---\n\n`;
    }
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${book.title.replace(/[^a-z0-9]/gi, "_")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "✓ Downloaded!" });
  };

  const [exporting, setExporting] = useState(false);

  const handleExportPdf = async () => {
    if (!book) return;
    setExporting(true);
    try {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 20;
      const contentWidth = pageWidth - margin * 2;

      // Helper to load image as data URL
      const loadImage = async (url: string): Promise<string | null> => {
        try {
          const response = await fetch(url);
          const blob = await response.blob();
          return await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
        } catch {
          return null;
        }
      };

      // Cover page with cover image
      if (book.book_cover_url) {
        const coverData = await loadImage(book.book_cover_url);
        if (coverData) {
          const coverMaxW = contentWidth;
          const coverMaxH = pageHeight - margin * 2 - 30;
          // Load image to get aspect ratio
          const img = new Image();
          await new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = coverData;
          });
          const aspect = img.width / img.height;
          let w = coverMaxW;
          let h = w / aspect;
          if (h > coverMaxH) {
            h = coverMaxH;
            w = h * aspect;
          }
          const x = (pageWidth - w) / 2;
          doc.addImage(coverData, "PNG", x, margin, w, h);
          // Title below cover
          doc.setFontSize(20);
          doc.text(book.title, pageWidth / 2, margin + h + 15, { align: "center" });
          doc.setFontSize(12);
          doc.text(`By ${book.author_name}`, pageWidth / 2, margin + h + 25, { align: "center" });
        } else {
          // Fallback text-only title page
          doc.setFontSize(28);
          doc.text(book.title, pageWidth / 2, 80, { align: "center" });
          doc.setFontSize(16);
          doc.text(`By ${book.author_name}`, pageWidth / 2, 100, { align: "center" });
        }
      } else {
        // No cover image — text title page
        doc.setFontSize(28);
        doc.text(book.title, pageWidth / 2, 80, { align: "center" });
        doc.setFontSize(16);
        doc.text(`By ${book.author_name}`, pageWidth / 2, 100, { align: "center" });
      }

      if (book.type === "ebook") {
        for (const ch of chapters) {
          doc.addPage();
          doc.setFontSize(18);
          doc.text(`Chapter ${ch.chapterNumber}: ${ch.title}`, margin, 30);
          doc.setFontSize(11);
          const lines = doc.splitTextToSize(ch.content, contentWidth);
          let y = 45;
          for (const line of lines) {
            if (y > pageHeight - margin) {
              doc.addPage();
              y = margin;
            }
            doc.text(line, margin, y);
            y += 6;
          }
        }
      } else {
        for (let i = 0; i < pages.length; i++) {
          doc.addPage();
          const page = pages[i];
          if (page.imageUrl) {
            const dataUrl = await loadImage(page.imageUrl);
            if (dataUrl) {
              const imgSize = Math.min(contentWidth, pageHeight - margin * 2);
              const x = (pageWidth - imgSize) / 2;
              const y = (pageHeight - imgSize) / 2;
              doc.addImage(dataUrl, "PNG", x, y, imgSize, imgSize);
            } else {
              doc.setFontSize(14);
              doc.text(`Page ${page.pageNumber} - Image unavailable`, pageWidth / 2, pageHeight / 2, { align: "center" });
            }
          }
        }
      }

      doc.save(`${book.title.replace(/[^a-z0-9]/gi, "_")}.pdf`);
      toast({ title: "✓ PDF downloaded!" });
    } catch (err) {
      console.error("PDF export error:", err);
      toast({ title: "Error exporting PDF", variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <h1 className="text-4xl font-bold mb-4">Book Not Found</h1>
        <p className="text-muted-foreground mb-8">
          This book may have been removed or the link is invalid.
        </p>
        <Button asChild>
          <Link to="/">Go to Home</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {book.type === "coloring" ? (
                  <Palette className="h-6 w-6 text-primary" />
                ) : (
                  <BookOpen className="h-6 w-6 text-primary" />
                )}
                <CardTitle className="text-3xl">{book.title}</CardTitle>
              </div>
              {book.allow_download !== false && (chapters.length > 0 || pages.length > 0) && (
                <Button variant="outline" size="sm" onClick={handleExportPdf} disabled={exporting}>
                  {exporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                  {exporting ? "Exporting..." : "Download Book"}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {book.book_cover_url && (
              <div className="flex justify-center">
                <img
                  src={book.book_cover_url}
                  alt={`${book.title} cover`}
                  className="max-h-[60vh] w-auto rounded-lg shadow-lg"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Author</p>
                <p className="font-medium">{book.author_name}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Type</p>
                <p className="font-medium">
                  {book.type === "coloring" ? "Coloring Book" : "Ebook"}
                </p>
              </div>
              {"topic" in book && book.topic && (
                <div>
                  <p className="text-muted-foreground">Topic</p>
                  <p className="font-medium">{book.topic}</p>
                </div>
              )}
              {"theme" in book && book.theme && (
                <div>
                  <p className="text-muted-foreground">Theme</p>
                  <p className="font-medium">{book.theme}</p>
                </div>
              )}
            </div>

            {/* Ebook chapters */}
            {book.type === "ebook" && chapters.length > 0 && (
              <div className="space-y-6 pt-4 border-t">
                <h2 className="text-xl font-semibold">Chapters</h2>
                {chapters.map((ch) => (
                  <div key={ch.chapterNumber} className="space-y-2">
                    <h3 className="text-lg font-semibold text-primary">
                      Chapter {ch.chapterNumber}: {ch.title}
                    </h3>
                    <div className="prose prose-sm max-w-none text-foreground whitespace-pre-wrap">
                      {ch.content}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Coloring book pages */}
            {book.type === "coloring" && pages.length > 0 && (
              <div className="space-y-6 pt-4 border-t">
                <h2 className="text-xl font-semibold">Pages</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pages.map((page) => (
                    <div key={page.pageNumber} className="space-y-2">
                      {page.imageUrl && (
                        <img
                          src={page.imageUrl}
                          alt={`Page ${page.pageNumber}`}
                          className="w-full rounded-lg shadow-md"
                        />
                      )}
                      <p className="text-xs text-muted-foreground text-center">
                        Page {page.pageNumber}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}