import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function safeFilename(base: string, ext: string) {
  const cleaned = (base || "ebook")
    .replace(/[^a-z0-9]/gi, "_")
    .replace(/_+/g, "_")
    .toLowerCase()
    .slice(0, 80);
  return `${cleaned || "ebook"}.${ext}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const body = await req.json().catch(() => ({} as any));
    const bookId = body?.bookId as string | undefined;
    const format = (body?.format as string | undefined) ?? "text";

    if (!bookId) {
      return new Response(JSON.stringify({ error: "Missing bookId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // This function now only handles TXT exports. Other formats are served by
    // export-ebook-pdf / export-ebook-docx / export-ebook-epub.
    if (format !== "text" && format !== "txt") {
      return new Response(
        JSON.stringify({
          error:
            "Unsupported format for export-ebook. Use export-ebook-pdf/export-ebook-docx/export-ebook-epub.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { data: ebook, error: fetchError } = await supabase
      .from("ebook_projects")
      .select("id,title,author_name,table_of_contents,chapters")
      .eq("id", bookId)
      .single();

    if (fetchError || !ebook) {
      return new Response(JSON.stringify({ error: "Ebook not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const chapters = (ebook.chapters ?? []) as Array<{
      chapterNumber: number;
      title: string;
      content: string;
    }>;

    const toc = (ebook.table_of_contents ?? []) as Array<{
      chapterNumber: number;
      title: string;
      description?: string;
    }>;

    let documentContent = "";
    documentContent += `${ebook.title}\n\n`;
    documentContent += `By ${ebook.author_name}\n\n`;
    documentContent += `---\n\n`;

    if (toc.length) {
      documentContent += `Table of Contents\n\n`;
      for (const item of toc) {
        documentContent += `Chapter ${item.chapterNumber}: ${item.title}\n`;
      }
      documentContent += `\n---\n\n`;
    }

    for (const ch of chapters) {
      documentContent += `Chapter ${ch.chapterNumber}\n`;
      documentContent += `${ch.title}\n\n`;
      // Strip image markdown for TXT export
      const textContent = ch.content.replace(/!\[.*?\]\(.*?\)/g, '[Image]');
      documentContent += `${textContent}\n\n`;
      documentContent += `---\n\n`;
    }

    const fileName = safeFilename(ebook.title, "txt");
    const bytes = new TextEncoder().encode(documentContent);

    return new Response(bytes, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (error: any) {
    console.error("Error in export-ebook:", error);
    return new Response(JSON.stringify({ error: error?.message ?? "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});