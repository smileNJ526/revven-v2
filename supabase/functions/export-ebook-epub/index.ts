import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { strToU8, zipSync } from "npm:fflate@0.8.2";
import { imageUrlCandidates } from "../_shared/image-url.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function escapeXML(text: string): string {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function u8(text: string) {
  return strToU8(text);
}

function cleanMarkdown(content: string): string {
  return content
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/^#{1,6}\s+(.+)$/gm, "<strong>$1</strong>")
    .replace(/^[-*+]\s+(.+)$/gm, "• $1");
}

// Extract image references from markdown
function extractImages(content: string): Array<{ alt: string; url: string }> {
  const images: Array<{ alt: string; url: string }> = [];
  const regex = /!\[(.*?)\]\((.*?)\)/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    images.push({ alt: match[1], url: match[2] });
  }
  return images;
}

async function fetchImage(url: string): Promise<{ data: Uint8Array; ext: string; mime: string } | null> {
  for (const candidate of imageUrlCandidates(url)) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(candidate, { signal: controller.signal });
      clearTimeout(timeout);
      if (!response.ok) {
        console.warn(`Image fetch ${response.status} for ${candidate}`);
        continue;
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength > 5 * 1024 * 1024) {
        console.warn(`Image too large (${bytes.byteLength} bytes): ${candidate}`);
        continue;
      }
      const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
      return { data: bytes, ext: isPng ? "png" : "jpg", mime: isPng ? "image/png" : "image/jpeg" };
    } catch (e) {
      console.warn(`Image fetch failed for ${candidate}: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.warn(`⚠️ Skipped image (all variants failed): ${url}`);
  return null;
}


// Fetch many URLs in parallel with a concurrency cap and a total-bytes cap.
// Prevents Edge worker CPU/memory exhaustion (status 546) on image-heavy books.
async function fetchImagesBounded(
  urls: string[],
  concurrency = 8,
  maxTotalBytes = 25 * 1024 * 1024,
): Promise<Map<string, { data: Uint8Array; ext: string; mime: string }>> {
  const out = new Map<string, { data: Uint8Array; ext: string; mime: string }>();
  let totalBytes = 0;
  let i = 0;
  const worker = async () => {
    while (i < urls.length) {
      const idx = i++;
      const url = urls[idx];
      if (totalBytes >= maxTotalBytes) continue;
      const fetched = await fetchImage(url);
      if (!fetched) continue;
      if (totalBytes + fetched.data.byteLength > maxTotalBytes) continue;
      totalBytes += fetched.data.byteLength;
      out.set(url, fetched);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  return out;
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

    const { bookId } = await req.json();
    if (!bookId) {
      return new Response(JSON.stringify({ error: "Missing bookId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: ebook, error: fetchError } = await supabase
      .from("ebook_projects")
      .select("id,title,author_name,chapters")
      .eq("id", bookId)
      .single();

    if (fetchError || !ebook) {
      return new Response(JSON.stringify({ error: "Ebook not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: coverRow } = await supabase
      .from("ebook_projects")
      .select("book_cover_url")
      .eq("id", bookId)
      .not("book_cover_url", "like", "data:%")
      .maybeSingle();
    const bookCoverUrl = coverRow?.book_cover_url || null;

    const chapters = (ebook.chapters ?? []) as Array<{ chapterNumber: number; title: string; content: string }>;

    // Optional cover with timeout
    let hasBookCover = false;
    let coverImageU8: Uint8Array | null = null;
    let coverExt = "jpg";
    let coverMime = "image/jpeg";

    if (bookCoverUrl) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const coverResponse = await fetch(bookCoverUrl, { signal: controller.signal });
        clearTimeout(timeout);
        if (coverResponse.ok) {
          coverImageU8 = new Uint8Array(await coverResponse.arrayBuffer());
          if (coverImageU8[0] === 0x89 && coverImageU8[1] === 0x50) {
            coverExt = "png";
            coverMime = "image/png";
          }
          hasBookCover = true;
        }
      } catch (error) {
        console.error("Failed to fetch book cover:", error);
      }
    }

    // Collect all chapter images (deduped) then fetch in parallel with caps
    const uniqueUrls: string[] = [];
    const seen = new Set<string>();
    for (const chapter of chapters) {
      for (const img of extractImages(chapter.content)) {
        if (!seen.has(img.url)) {
          seen.add(img.url);
          uniqueUrls.push(img.url);
        }
      }
    }

    const fetched = await fetchImagesBounded(uniqueUrls);
    const allImages: Map<string, { data: Uint8Array; ext: string; mime: string; filename: string }> = new Map();
    let imageCounter = 0;
    for (const [url, info] of fetched) {
      imageCounter++;
      allImages.set(url, { ...info, filename: `img${imageCounter}.${info.ext}` });
    }
    console.log(`EPUB export: ${uniqueUrls.length} unique image URLs, ${allImages.size} fetched`);

    const bookUuid = crypto.randomUUID();

    // Build manifest items for images
    let imageManifest = "";
    for (const [, imgInfo] of allImages) {
      imageManifest += `    <item id="${imgInfo.filename.replace('.', '-')}" href="${imgInfo.filename}" media-type="${imgInfo.mime}"/>\n`;
    }

    const coverManifest = hasBookCover
      ? `    <item id="cover-image" href="cover.${coverExt}" media-type="${coverMime}"/>
    <item id="coverpage" href="cover.xhtml" media-type="application/xhtml+xml"/>`
      : "";

    const coverSpine = hasBookCover ? `    <itemref idref="coverpage"/>` : "";

    const manifestItems = chapters
      .map((ch) => `    <item id="chapter${ch.chapterNumber}" href="chapter${ch.chapterNumber}.xhtml" media-type="application/xhtml+xml"/>`)
      .join("\n");

    const spineItems = chapters.map((ch) => `    <itemref idref="chapter${ch.chapterNumber}"/>`).join("\n");

    const navPoints = chapters
      .map((ch, i) => `
    <navPoint id="navPoint-${i + 1}" playOrder="${i + 1}">
      <navLabel><text>Chapter ${ch.chapterNumber}: ${escapeXML(ch.title)}</text></navLabel>
      <content src="chapter${ch.chapterNumber}.xhtml"/>
    </navPoint>`)
      .join("");

    const oebpsFiles: any = {
      "content.opf": [u8(`<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXML(ebook.title)}</dc:title>
    <dc:creator>${escapeXML(ebook.author_name)}</dc:creator>
    <dc:language>en</dc:language>
    <dc:identifier id="bookid">urn:uuid:${bookUuid}</dc:identifier>
    ${hasBookCover ? '<meta name="cover" content="cover-image"/>' : ""}
  </metadata>
  <manifest>
    <item id="toc" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
${coverManifest}
    <item id="titlepage" href="titlepage.xhtml" media-type="application/xhtml+xml"/>
${manifestItems}
${imageManifest}
  </manifest>
  <spine toc="toc">
${coverSpine}
    <itemref idref="titlepage"/>
${spineItems}
  </spine>
</package>`), { level: 6 }],

      "toc.ncx": [u8(`<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${bookUuid}"/>
  </head>
  <docTitle><text>${escapeXML(ebook.title)}</text></docTitle>
  <navMap>${navPoints}
  </navMap>
</ncx>`), { level: 6 }],

      "titlepage.xhtml": [u8(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${escapeXML(ebook.title)}</title></head>
<body>
  <h1>${escapeXML(ebook.title)}</h1>
  <h2>By ${escapeXML(ebook.author_name)}</h2>
</body>
</html>`), { level: 6 }],
    };

    if (hasBookCover && coverImageU8) {
      oebpsFiles[`cover.${coverExt}`] = [coverImageU8, { level: 0 }];
      oebpsFiles["cover.xhtml"] = [u8(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>Cover</title>
  <style>body { margin: 0; padding: 0; text-align: center; } img { max-width: 100%; height: auto; }</style>
</head>
<body>
  <img src="cover.${coverExt}" alt="Book Cover"/>
</body>
</html>`), { level: 6 }];
    }

    // Add chapter image files to OEBPS
    for (const [, imgInfo] of allImages) {
      oebpsFiles[imgInfo.filename] = [imgInfo.data, { level: 0 }];
    }

    chapters.forEach((chapter) => {
      // Process content with image support
      const contentParts = (chapter.content ?? "").split(/(!\[.*?\]\(.*?\))/g);
      let htmlContent = "";
      
      for (const part of contentParts) {
        const imgMatch = part.match(/!\[(.*?)\]\((.*?)\)/);
        
        if (imgMatch && allImages.has(imgMatch[2])) {
          const imgInfo = allImages.get(imgMatch[2])!;
          htmlContent += `  <div style="text-align: center; margin: 1em 0;">
    <img src="${imgInfo.filename}" alt="${escapeXML(imgMatch[1] || 'Image')}" style="max-width: 100%; height: auto;"/>`;
          if (imgMatch[1]) {
            htmlContent += `\n    <p style="font-size: 0.9em; font-style: italic; color: #666;">${escapeXML(imgMatch[1])}</p>`;
          }
          htmlContent += `\n  </div>\n`;
          continue;
        }
        
        if (!part.trim() || part.match(/!\[.*?\]\(.*?\)/)) continue;
        
        const cleaned = cleanMarkdown(part);
        htmlContent += cleaned
          .split("\n\n")
          .filter((p) => p.trim())
          .map((para) => {
            const escaped = para
              .replace(/<(\/?(strong|em|br\s*\/?))\s*>/g, "___TAG_$1___")
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/___TAG_(.*?)___/g, "<$1>");
            return `  <p>${escaped.replace(/\n/g, "<br/>")}</p>`;
          })
          .join("\n");
      }

      oebpsFiles[`chapter${chapter.chapterNumber}.xhtml`] = [u8(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${escapeXML(chapter.title)}</title></head>
<body>
  <h1>Chapter ${chapter.chapterNumber}</h1>
  <h2>${escapeXML(chapter.title)}</h2>
${htmlContent}
</body>
</html>`), { level: 6 }];
    });

    const zipData: any = {
      "mimetype": [u8("application/epub+zip"), { level: 0 }],
      "META-INF": {
        "container.xml": [u8(`<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`), { level: 6 }],
      },
      "OEBPS": oebpsFiles,
    };

    const epubBytes = zipSync(zipData);

    return new Response(epubBytes, {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/epub+zip",
        "Content-Disposition": `attachment; filename="${ebook.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.epub"`,
      },
    });
  } catch (error: any) {
    console.error("Error in export-ebook-epub:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
