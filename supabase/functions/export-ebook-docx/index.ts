import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { strToU8, zipSync } from "npm:fflate@0.8.2";
import { imageUrlCandidates } from "../_shared/image-url.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ZipEntry = Uint8Array | [Uint8Array, { level?: number }];
type ZippableLike = Record<string, ZipEntry | Record<string, ZipEntry | Record<string, ZipEntry>>>;

function escapeXML(text: string): string {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeURL(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmedUrl = url.trim();
  if (!trimmedUrl) return null;
  const dangerousProtocols = ["javascript:", "data:", "vbscript:", "file:", "about:"];
  const lowerUrl = trimmedUrl.toLowerCase();
  for (const protocol of dangerousProtocols) {
    if (lowerUrl.startsWith(protocol)) return null;
  }
  try {
    let urlToValidate = trimmedUrl;
    if (!/^[a-z]+:\/\//i.test(trimmedUrl)) urlToValidate = `https://${trimmedUrl}`;
    const urlObj = new URL(urlToValidate);
    if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") return null;
    return urlObj.href;
  } catch {
    if (trimmedUrl.startsWith("/")) return trimmedUrl;
    return null;
  }
}

function u8FromString(xml: string): Uint8Array {
  return strToU8(xml);
}

// Extract image references from markdown content
function extractImages(content: string): Array<{ alt: string; url: string }> {
  const images: Array<{ alt: string; url: string }> = [];
  const regex = /!\[(.*?)\]\((.*?)\)/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    images.push({ alt: match[1], url: match[2] });
  }
  return images;
}

async function fetchImage(url: string): Promise<{ data: Uint8Array; ext: string } | null> {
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
      const ext = (bytes[0] === 0x89 && bytes[1] === 0x50) ? "png" : "jpg";
      return { data: bytes, ext };
    } catch (e) {
      console.warn(`Image fetch failed for ${candidate}: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.warn(`⚠️ Skipped image (all variants failed): ${url}`);
  return null;
}


// Fetch many URLs in parallel with a concurrency cap and a total-bytes cap.
// This prevents the Edge worker from blowing past CPU/memory limits (status 546)
// on books that embed dozens of images.
async function fetchImagesBounded(
  urls: string[],
  concurrency = 8,
  maxTotalBytes = 25 * 1024 * 1024,
): Promise<Map<string, { data: Uint8Array; ext: string }>> {
  const out = new Map<string, { data: Uint8Array; ext: string }>();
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
      .select("id,title,author_name,cta_enabled,cta_text,cta_url,table_of_contents,chapters")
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
    const toc = (ebook.table_of_contents ?? []) as Array<{ chapterNumber: number; title: string; description?: string }>;

    // Optional cover
    let hasBookCover = false;
    let coverImageU8: Uint8Array | null = null;
    let coverImageExt = "jpg";

    if (bookCoverUrl) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const coverResponse = await fetch(bookCoverUrl, { signal: controller.signal });
        clearTimeout(timeout);
        if (coverResponse.ok) {
          const coverImageData = await coverResponse.arrayBuffer();
          coverImageU8 = new Uint8Array(coverImageData);
          if (coverImageU8[0] === 0x89 && coverImageU8[1] === 0x50) {
            coverImageExt = "png";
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
    const allImages: Map<string, { data: Uint8Array; ext: string; rId: string; filename: string }> = new Map();
    let imageCounter = 0;
    for (const [url, info] of fetched) {
      imageCounter++;
      allImages.set(url, {
        data: info.data,
        ext: info.ext,
        rId: `rIdImg${imageCounter}`,
        filename: `image${imageCounter}.${info.ext}`,
      });
    }
    console.log(`DOCX export: ${uniqueUrls.length} unique image URLs, ${allImages.size} fetched`);

    const now = new Date().toISOString();

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

    const relsDotRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

    const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXML(ebook.title)}</dc:title>
  <dc:creator>${escapeXML(ebook.author_name)}</dc:creator>
  <cp:lastModifiedBy>${escapeXML(ebook.author_name)}</cp:lastModifiedBy>
  <cp:revision>1</cp:revision>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;

    const appXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Lovable Ebook Generator</Application>
  <DocSecurity>0</DocSecurity>
  <ScaleCrop>false</ScaleCrop>
  <Company></Company>
  <LinksUpToDate>false</LinksUpToDate>
  <SharedDoc>false</SharedDoc>
  <HyperlinksChanged>false</HyperlinksChanged>
  <AppVersion>1.0</AppVersion>
</Properties>`;

    // Build document.xml.rels with cover + chapter images
    let relsContent = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>`;
    
    if (hasBookCover) {
      relsContent += `
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.${coverImageExt}"/>`;
    }
    
    for (const [, imgInfo] of allImages) {
      relsContent += `
  <Relationship Id="${imgInfo.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${imgInfo.filename}"/>`;
    }
    
    relsContent += `
</Relationships>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="Heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:spacing w:before="240" w:after="120"/>
    </w:pPr>
    <w:rPr>
      <w:b/>
      <w:sz w:val="32"/>
    </w:rPr>
  </w:style>
</w:styles>`;

    const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:zoom w:percent="100"/>
  <w:doNotTrackMoves/>
  <w:doNotTrackFormatting/>
  <w:documentProtection w:edit="none" w:enforcement="0"/>
</w:settings>`;

    const fontTableXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:font w:name="Calibri">
    <w:panose1 w:val="020F0502020204030204"/>
    <w:charset w:val="00"/>
    <w:family w:val="swiss"/>
    <w:pitch w:val="variable"/>
  </w:font>
</w:fonts>`;

    // Helper to create inline image XML for DOCX
    let docPrCounter = 2; // 1 is reserved for cover
    function makeImageXml(rId: string, cx: number, cy: number, name: string): string {
      const id = docPrCounter++;
      return `<w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0">
            <wp:extent cx="${cx}" cy="${cy}"/>
            <wp:effectExtent l="0" t="0" r="0" b="0"/>
            <wp:docPr id="${id}" name="${escapeXML(name)}"/>
            <wp:cNvGraphicFramePr>
              <a:graphicFrameLocks noChangeAspect="1"/>
            </wp:cNvGraphicFramePr>
            <a:graphic>
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic>
                  <pic:nvPicPr>
                    <pic:cNvPr id="0" name="${escapeXML(name)}"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="${rId}"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm>
                      <a:off x="0" y="0"/>
                      <a:ext cx="${cx}" cy="${cy}"/>
                    </a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>`;
    }

    // Build document.xml
    let documentContent = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>`;

    if (hasBookCover) {
      documentContent += `
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        ${makeImageXml("rId4", 3048000, 4572000, "Book Cover")}
      </w:r>
    </w:p>
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
      docPrCounter++; // account for cover
    }

    documentContent += `
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:rPr><w:sz w:val="56"/><w:b/></w:rPr>
        <w:t xml:space="preserve">${escapeXML(ebook.title)}</w:t>
      </w:r>
    </w:p>
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:rPr><w:sz w:val="32"/></w:rPr>
        <w:t xml:space="preserve">by ${escapeXML(ebook.author_name)}</w:t>
      </w:r>
    </w:p>
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>`;

    if (toc.length) {
      documentContent += `
    <w:p>
      <w:pPr><w:jc w:val="left"/></w:pPr>
      <w:r>
        <w:rPr><w:sz w:val="40"/><w:b/></w:rPr>
        <w:t xml:space="preserve">Table of Contents</w:t>
      </w:r>
    </w:p>`;

      for (const item of toc) {
        documentContent += `
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="24"/></w:rPr>
        <w:t xml:space="preserve">Chapter ${item.chapterNumber}: ${escapeXML(item.title)}</w:t>
      </w:r>
    </w:p>`;
      }

      documentContent += `
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
    }

    chapters.forEach((chapter, index) => {
      documentContent += `
    <w:p>
      <w:pPr><w:jc w:val="left"/></w:pPr>
      <w:r>
        <w:rPr><w:sz w:val="36"/><w:b/></w:rPr>
        <w:t xml:space="preserve">Chapter ${chapter.chapterNumber}: ${escapeXML(chapter.title)}</w:t>
      </w:r>
    </w:p>`;

      // Process content with image support
      const contentParts = (chapter.content ?? "").split(/(!\[.*?\]\(.*?\))/g);
      
      for (const part of contentParts) {
        const imgMatch = part.match(/!\[(.*?)\]\((.*?)\)/);
        
        if (imgMatch && allImages.has(imgMatch[2])) {
          const imgInfo = allImages.get(imgMatch[2])!;
          // Insert image centered, 4 inches wide (3657600 EMU), proportional height
          documentContent += `
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        ${makeImageXml(imgInfo.rId, 3657600, 2743200, imgMatch[1] || "Image")}
      </w:r>
    </w:p>`;
          // Caption
          if (imgMatch[1]) {
            documentContent += `
    <w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:rPr><w:sz w:val="18"/><w:i/><w:color w:val="666666"/></w:rPr>
        <w:t xml:space="preserve">${escapeXML(imgMatch[1])}</w:t>
      </w:r>
    </w:p>`;
          }
          continue;
        }

        if (!part.trim() || part.match(/!\[.*?\]\(.*?\)/)) continue;

        // Clean markdown formatting
        const cleanContent = part
          .replace(/\*\*(.*?)\*\*/g, "$1")
          .replace(/\*(.*?)\*/g, "$1")
          .replace(/^#{1,6}\s+/gm, "")
          .replace(/^[-*+]\s+/gm, "• ")
          .replace(/^\d+\.\s+/gm, (m) => m);

        const paragraphs = cleanContent.split("\n\n");
        paragraphs.forEach((p) => {
          if (!p.trim()) return;
          const lines = p.trim().split("\n");
          let runs = "";
          lines.forEach((line, lineIdx) => {
            if (!line.trim()) return;
            const escaped = escapeXML(line.trim());
            runs += `<w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${escaped}</w:t></w:r>`;
            if (lineIdx < lines.length - 1) {
              runs += `<w:r><w:br/></w:r>`;
            }
          });
          documentContent += `
    <w:p>
      <w:pPr>
        <w:spacing w:after="200" w:line="276" w:lineRule="auto"/>
        <w:jc w:val="both"/>
      </w:pPr>
      ${runs}
    </w:p>`;
        });
      }

      if (index < chapters.length - 1) {
        documentContent += `
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
      }
    });

    if (ebook.cta_enabled && ebook.cta_text) {
      documentContent += `
    <w:p><w:r><w:br w:type="page"/></w:r></w:p>
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="28"/></w:rPr>
        <w:t xml:space="preserve">${escapeXML(ebook.cta_text)}</w:t>
      </w:r>
    </w:p>`;

      const sanitizedCtaUrl = sanitizeURL(ebook.cta_url);
      if (sanitizedCtaUrl) {
        documentContent += `
    <w:p>
      <w:r>
        <w:rPr><w:sz w:val="24"/><w:color w:val="0000FF"/><w:u w:val="single"/></w:rPr>
        <w:t xml:space="preserve">${escapeXML(sanitizedCtaUrl)}</w:t>
      </w:r>
    </w:p>`;
      } else if (ebook.cta_url) {
        console.warn(`⚠️ SECURITY: Blocked invalid CTA URL in DOCX export: ${ebook.cta_url}`);
      }
    }

    documentContent += `
  </w:body>
</w:document>`;

    const files: any = {
      "[Content_Types].xml": [u8FromString(contentTypes), { level: 6 }],
      "_rels": {
        ".rels": [u8FromString(relsDotRels), { level: 6 }],
      },
      "docProps": {
        "core.xml": [u8FromString(coreXml), { level: 6 }],
        "app.xml": [u8FromString(appXml), { level: 6 }],
      },
      "word": {
        "_rels": {
          "document.xml.rels": [u8FromString(relsContent), { level: 6 }],
        },
        "styles.xml": [u8FromString(stylesXml), { level: 6 }],
        "settings.xml": [u8FromString(settingsXml), { level: 6 }],
        "fontTable.xml": [u8FromString(fontTableXml), { level: 6 }],
        "document.xml": [u8FromString(documentContent), { level: 6 }],
      },
    };

    // Add media files
    const mediaFiles: any = {};
    if (hasBookCover && coverImageU8) {
      mediaFiles[`image1.${coverImageExt}`] = [coverImageU8, { level: 0 }];
    }
    for (const [, imgInfo] of allImages) {
      mediaFiles[imgInfo.filename] = [imgInfo.data, { level: 0 }];
    }
    if (Object.keys(mediaFiles).length > 0) {
      files["word"]["media"] = mediaFiles;
    }

    const docxBytes = zipSync(files);

    return new Response(docxBytes, {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${ebook.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}.docx"`,
      },
    });
  } catch (error: any) {
    console.error("Error in export-ebook-docx:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
