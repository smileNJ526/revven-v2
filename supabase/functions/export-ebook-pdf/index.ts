import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { PDFDocument, rgb, StandardFonts, PDFFont, PDFPage } from "npm:pdf-lib@1.17.1";
import fontkit from "npm:@pdf-lib/fontkit@1.1.1";
import { imageUrlCandidates } from "../_shared/image-url.ts";
import { resolveJpegUrls } from "../_shared/jpeg-cache.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Broad-Unicode TTF fonts (Open Sans) so bullets, dashes, smart quotes,
// arrows, and other glyphs render correctly instead of being stripped.
const FONT_REGULAR_URL = 'https://cdn.jsdelivr.net/gh/googlefonts/opensans@main/fonts/ttf/OpenSans-Regular.ttf';
const FONT_BOLD_URL = 'https://cdn.jsdelivr.net/gh/googlefonts/opensans@main/fonts/ttf/OpenSans-Bold.ttf';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const LINE_HEIGHT = 16;
const PARA_GAP = 8;

// Strip markdown inline emphasis (**bold**, *italic*, `code`) and normalize
// whitespace/line endings — but PRESERVE Unicode glyphs.
function cleanInline(text: string): string {
  if (!text) return '';
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '$1')
    .replace(/(?<!_)_([^_\n]+)_(?!_)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\u00A0/g, ' ');
}

// Remove control chars that PDF can't render but keep all printable Unicode.
function sanitizeText(text: string): string {
  if (!text) return '';
  return text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

function extractImages(content: string) {
  const images: Array<{ alt: string; url: string }> = [];
  const regex = /!\[(.*?)\]\((.*?)\)/g;
  let m;
  while ((m = regex.exec(content)) !== null) {
    images.push({ alt: m[1], url: m[2] });
  }
  return images;
}

async function fetchAndEmbedImage(
  pdfDoc: any,
  url: string,
  maxBytes = 5 * 1024 * 1024,
  jpegUrl?: string,
): Promise<any | null> {
  // Prefer the pre-converted JPEG: embedding it is a byte copy, whereas a PNG
  // costs a full inflate + deflate and can blow the edge CPU budget.
  const candidates = jpegUrl ? [jpegUrl, ...imageUrlCandidates(url)] : imageUrlCandidates(url);
  for (const candidate of candidates) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      const response = await fetch(candidate, { signal: controller.signal });
      clearTimeout(timeout);
      if (!response.ok) {
        console.warn(`Image fetch ${response.status} for ${candidate}`);
        continue;
      }
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > maxBytes) {
        console.warn(`Image too large (${bytes.byteLength} bytes), trying smaller variant: ${candidate}`);
        continue;
      }
      const u8 = new Uint8Array(bytes);
      if (u8[0] === 0xFF && u8[1] === 0xD8) return await pdfDoc.embedJpg(bytes);
      if (u8[0] === 0x89 && u8[1] === 0x50) return await pdfDoc.embedPng(bytes);
      console.warn(`Unsupported image format for ${candidate}`);
    } catch (e) {
      console.warn(`Image fetch failed for ${candidate}: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.warn(`⚠️ Skipped image (all variants failed): ${url}`);
  return null;
}


async function fetchFont(url: string): Promise<ArrayBuffer | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

// Word-wrap a string to fit width.
// Performance-critical: measure each word ONCE and accumulate widths,
// rather than re-measuring the whole cumulative line on every word
// (which is O(n²) per paragraph and blows past the edge function CPU budget
// on long chapters with subset Unicode fonts).
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');
  let spaceWidth: number;
  try { spaceWidth = font.widthOfTextAtSize(' ', size); } catch { spaceWidth = size * 0.25; }
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) { lines.push(''); continue; }
    let current = '';
    let currentWidth = 0;
    for (const word of words) {
      let wordWidth: number;
      try { wordWidth = font.widthOfTextAtSize(word, size); } catch { wordWidth = word.length * size * 0.5; }
      if (!current) {
        current = word;
        currentWidth = wordWidth;
        continue;
      }
      const testWidth = currentWidth + spaceWidth + wordWidth;
      if (testWidth > maxWidth) {
        lines.push(current);
        current = word;
        currentWidth = wordWidth;
      } else {
        current = current + ' ' + word;
        currentWidth = testWidth;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

interface RenderCtx {
  pdfDoc: any;
  page: PDFPage;
  yPos: number;
  font: PDFFont;
  bold: PDFFont;
}

function newPage(ctx: RenderCtx): RenderCtx {
  ctx.page = ctx.pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  ctx.yPos = PAGE_HEIGHT - MARGIN;
  return ctx;
}

function ensureSpace(ctx: RenderCtx, needed: number) {
  if (ctx.yPos - needed < MARGIN) newPage(ctx);
}

function drawLines(ctx: RenderCtx, lines: string[], opts: { font?: PDFFont; size?: number; indent?: number; color?: any }) {
  const font = opts.font ?? ctx.font;
  const size = opts.size ?? 11;
  const indent = opts.indent ?? 0;
  const color = opts.color ?? rgb(0, 0, 0);
  const lh = size + 4;
  for (const line of lines) {
    ensureSpace(ctx, lh);
    try {
      ctx.page.drawText(sanitizeText(line), {
        x: MARGIN + indent, y: ctx.yPos - size, size, font, color,
      });
    } catch (e) {
      // skip lines that the font cannot encode rather than failing the whole export
      console.warn('drawText skipped:', (e as Error).message);
    }
    ctx.yPos -= lh;
  }
}

// Parse a markdown table block (array of "| a | b |" lines) into rows
function parseTable(block: string[]): string[][] {
  const rows: string[][] = [];
  for (const raw of block) {
    const line = raw.trim();
    if (!line.startsWith('|')) continue;
    // Skip the separator row like |---|---|
    if (/^\|[\s:|-]+\|$/.test(line)) continue;
    const cells = line.slice(1, line.endsWith('|') ? -1 : undefined)
      .split('|')
      .map(c => cleanInline(c.trim()));
    rows.push(cells);
  }
  return rows;
}

function drawTable(ctx: RenderCtx, rows: string[][]) {
  if (rows.length === 0) return;
  const cols = Math.max(...rows.map(r => r.length));
  const colWidth = CONTENT_WIDTH / cols;
  const cellPad = 4;
  const fontSize = 10;
  const cellLh = fontSize + 4;

  for (let r = 0; r < rows.length; r++) {
    const isHeader = r === 0;
    const row = rows[r];
    // Wrap each cell
    const wrappedCells = row.map(cell =>
      wrapText(cell, isHeader ? ctx.bold : ctx.font, fontSize, colWidth - cellPad * 2)
    );
    const rowHeight = Math.max(...wrappedCells.map(c => c.length)) * cellLh + cellPad * 2;
    ensureSpace(ctx, rowHeight);
    const top = ctx.yPos;
    // Header background
    if (isHeader) {
      ctx.page.drawRectangle({
        x: MARGIN, y: top - rowHeight, width: CONTENT_WIDTH, height: rowHeight,
        color: rgb(0.93, 0.93, 0.93),
      });
    }
    // Cell text + vertical borders
    for (let c = 0; c < cols; c++) {
      const cellX = MARGIN + c * colWidth;
      const cellLines = wrappedCells[c] || [];
      for (let i = 0; i < cellLines.length; i++) {
        try {
          ctx.page.drawText(sanitizeText(cellLines[i]), {
            x: cellX + cellPad,
            y: top - cellPad - fontSize - i * cellLh,
            size: fontSize,
            font: isHeader ? ctx.bold : ctx.font,
            color: rgb(0, 0, 0),
          });
        } catch {}
      }
      // vertical border
      ctx.page.drawLine({
        start: { x: cellX, y: top },
        end: { x: cellX, y: top - rowHeight },
        thickness: 0.5, color: rgb(0.6, 0.6, 0.6),
      });
    }
    // right border
    ctx.page.drawLine({
      start: { x: MARGIN + CONTENT_WIDTH, y: top },
      end: { x: MARGIN + CONTENT_WIDTH, y: top - rowHeight },
      thickness: 0.5, color: rgb(0.6, 0.6, 0.6),
    });
    // bottom border
    ctx.page.drawLine({
      start: { x: MARGIN, y: top - rowHeight },
      end: { x: MARGIN + CONTENT_WIDTH, y: top - rowHeight },
      thickness: 0.5, color: rgb(0.6, 0.6, 0.6),
    });
    // top border (first row)
    if (r === 0) {
      ctx.page.drawLine({
        start: { x: MARGIN, y: top },
        end: { x: MARGIN + CONTENT_WIDTH, y: top },
        thickness: 0.5, color: rgb(0.6, 0.6, 0.6),
      });
    }
    ctx.yPos = top - rowHeight;
  }
  ctx.yPos -= PARA_GAP;
}

// Render markdown-ish chapter content with bullets, tables, headings, images
async function renderContent(ctx: RenderCtx, content: string, embeddedImages: Map<string, any>) {
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  let inCodeFence = false;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw ?? '';

    // Image marker on its own line
    const imgMatch = line.match(/^\s*!\[(.*?)\]\((.*?)\)\s*$/);
    if (imgMatch) {
      if (embeddedImages.has(imgMatch[2])) {
        const embedded = embeddedImages.get(imgMatch[2]);
        const { width, height } = embedded.scale(1);
        const maxImgHeight = 300;
        const scale = Math.min(CONTENT_WIDTH / width, maxImgHeight / height, 1);
        const w = width * scale; const h = height * scale;
        ensureSpace(ctx, h + 24);
        const x = MARGIN + (CONTENT_WIDTH - w) / 2;
        ctx.page.drawImage(embedded, { x, y: ctx.yPos - h, width: w, height: h });
        ctx.yPos -= h + 8;
        if (imgMatch[1]) {
          const caption = cleanInline(imgMatch[1]);
          const cw = ctx.font.widthOfTextAtSize(caption, 9);
          try {
            ctx.page.drawText(sanitizeText(caption), {
              x: MARGIN + (CONTENT_WIDTH - cw) / 2,
              y: ctx.yPos - 9, size: 9, font: ctx.font, color: rgb(0.4, 0.4, 0.4),
            });
          } catch {}
          ctx.yPos -= 16;
        }
        ctx.yPos -= PARA_GAP;
      }
      i++; continue;
    }

    // Code fence — skip the fence markers, render contents as monospace-ish lines
    if (/^```/.test(line)) { inCodeFence = !inCodeFence; i++; continue; }
    if (inCodeFence) {
      drawLines(ctx, wrapText(line, ctx.font, 10, CONTENT_WIDTH - 12), {
        size: 10, indent: 12, color: rgb(0.2, 0.2, 0.2),
      });
      i++; continue;
    }

    // Table block
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const block: string[] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        block.push(lines[i]); i++;
      }
      drawTable(ctx, parseTable(block));
      continue;
    }

    // Headings
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      const level = h[1].length;
      const sizes = [18, 15, 13];
      const size = sizes[level - 1];
      ctx.yPos -= 6;
      const wrapped = wrapText(cleanInline(h[2]), ctx.bold, size, CONTENT_WIDTH);
      drawLines(ctx, wrapped, { font: ctx.bold, size });
      ctx.yPos -= 4;
      i++; continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const text = cleanInline(line.replace(/^>\s?/, ''));
      const wrapped = wrapText(text, ctx.font, 11, CONTENT_WIDTH - 18);
      const top = ctx.yPos;
      drawLines(ctx, wrapped, { indent: 18, color: rgb(0.3, 0.3, 0.3) });
      // left bar
      ctx.page.drawLine({
        start: { x: MARGIN + 4, y: top },
        end: { x: MARGIN + 4, y: ctx.yPos + 4 },
        thickness: 2, color: rgb(0.7, 0.7, 0.7),
      });
      i++; continue;
    }

    // Bullet list item
    const bulletMatch = line.match(/^\s*[-*+•]\s+(.+)$/);
    if (bulletMatch) {
      const text = cleanInline(bulletMatch[1]);
      const wrapped = wrapText(text, ctx.font, 11, CONTENT_WIDTH - 20);
      ensureSpace(ctx, 15);
      try {
        ctx.page.drawText('•', {
          x: MARGIN + 4, y: ctx.yPos - 11, size: 11, font: ctx.font, color: rgb(0, 0, 0),
        });
      } catch {}
      drawLines(ctx, wrapped, { indent: 18 });
      i++; continue;
    }

    // Numbered list item
    const numMatch = line.match(/^\s*(\d+)[.)]\s+(.+)$/);
    if (numMatch) {
      const num = numMatch[1] + '.';
      const text = cleanInline(numMatch[2]);
      const wrapped = wrapText(text, ctx.font, 11, CONTENT_WIDTH - 24);
      ensureSpace(ctx, 15);
      try {
        ctx.page.drawText(num, {
          x: MARGIN + 4, y: ctx.yPos - 11, size: 11, font: ctx.font, color: rgb(0, 0, 0),
        });
      } catch {}
      drawLines(ctx, wrapped, { indent: 24 });
      i++; continue;
    }

    // Horizontal rule
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      ensureSpace(ctx, 16);
      ctx.yPos -= 6;
      ctx.page.drawLine({
        start: { x: MARGIN, y: ctx.yPos },
        end: { x: MARGIN + CONTENT_WIDTH, y: ctx.yPos },
        thickness: 0.5, color: rgb(0.7, 0.7, 0.7),
      });
      ctx.yPos -= 10;
      i++; continue;
    }

    // Blank line = paragraph gap
    if (line.trim() === '') {
      ctx.yPos -= PARA_GAP;
      i++; continue;
    }

    // Regular paragraph — gather consecutive non-empty, non-special lines
    const paraLines: string[] = [line];
    let j = i + 1;
    while (j < lines.length) {
      const next = lines[j];
      if (next.trim() === '') break;
      if (/^(#{1,3}\s|>\s?|\s*[-*+•]\s|\s*\d+[.)]\s|\s*\|.*\|\s*$|```)/.test(next)) break;
      if (/^\s*!\[(.*?)\]\((.*?)\)\s*$/.test(next)) break;
      paraLines.push(next); j++;
    }
    const paragraph = cleanInline(paraLines.join(' '));
    const wrapped = wrapText(paragraph, ctx.font, 11, CONTENT_WIDTH);
    drawLines(ctx, wrapped, {});
    ctx.yPos -= PARA_GAP;
    i = j;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { bookId } = await req.json();
    if (!bookId) {
      return new Response(JSON.stringify({ error: 'Missing bookId' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { data: ebook, error: fetchError } = await supabase
      .from('ebook_projects')
      .select('id,title,author_name,cta_enabled,cta_text,cta_url,table_of_contents,chapters')
      .eq('id', bookId)
      .single();
    if (fetchError || !ebook) {
      return new Response(JSON.stringify({ error: 'Ebook not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { data: coverRow } = await supabase
      .from('ebook_projects')
      .select('book_cover_url')
      .eq('id', bookId)
      .not('book_cover_url', 'like', 'data:%')
      .maybeSingle();
    const bookCoverUrl = coverRow?.book_cover_url || null;

    const chapters = ebook.chapters as Array<{ chapterNumber: number; title: string; content: string }>;
    const toc = ebook.table_of_contents as Array<{ chapterNumber: number; title: string; description: string }>;

    console.log('Starting PDF generation...');
    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    // Estimate rendering cost. Subsetting a Unicode TTF and measuring every
    // word against the subset font is CPU/memory-heavy — for large books this
    // trips the edge-runtime WORKER_LIMIT (HTTP 546). For big books, fall back
    // to standard fonts (no network fetch, no glyph subsetting).
    const totalContentBytes = (chapters || []).reduce(
      (acc, ch) => acc + ((ch?.content || '').length),
      0,
    );
    const HEAVY_BOOK_BYTES = 60_000; // ~60KB of markdown across chapters
    const imageRefCount = (chapters || []).reduce(
      (acc, ch) => acc + extractImages(ch?.content || '').length,
      0,
    );
    const useLightweightMode = totalContentBytes > HEAVY_BOOK_BYTES || imageRefCount > 3;

    let regularFont: PDFFont;
    let boldFont: PDFFont;
    if (totalContentBytes <= HEAVY_BOOK_BYTES) {
      const [regBytes, boldBytes] = await Promise.all([
        fetchFont(FONT_REGULAR_URL),
        fetchFont(FONT_BOLD_URL),
      ]);
      if (regBytes && boldBytes) {
        regularFont = await pdfDoc.embedFont(regBytes, { subset: true });
        boldFont = await pdfDoc.embedFont(boldBytes, { subset: true });
        console.log('✅ Embedded Unicode font (Open Sans)');
      } else {
        console.warn('⚠️ Font fetch failed, falling back to standard fonts');
        regularFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
        boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      }
    } else {
      console.log(
        `📦 Large book (${totalContentBytes} bytes) — using standard fonts to stay within edge-runtime limits`,
      );
      regularFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
      boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    }

    // Pre-convert every image (cover + chapters) to a cached JPEG. Each
    // conversion runs in its own edge invocation with its own CPU budget, so
    // this export only ever does cheap JPEG byte-copies.
    const allImageUrls = [
      ...(bookCoverUrl ? [bookCoverUrl] : []),
      ...(chapters || []).flatMap((ch) => extractImages(ch?.content || '').map((i) => i.url)),
    ];
    const jpegMap = await resolveJpegUrls(allImageUrls, { width: 900, concurrency: 4 });
    console.log(`🎞️ Pre-converted ${jpegMap.size}/${new Set(allImageUrls).size} images to JPEG`);

    // Cover — goes through the same transform-aware fetch as chapter images.
    if (bookCoverUrl) {
      try {
        const img = await fetchAndEmbedImage(pdfDoc, bookCoverUrl, 5 * 1024 * 1024, jpegMap.get(bookCoverUrl));
        if (img) {
          const cp = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
          const { width, height } = img.scale(1);
          const s = Math.min((PAGE_WIDTH - 100) / width, (PAGE_HEIGHT - 100) / height);
          const w = width * s; const h = height * s;
          cp.drawImage(img, { x: (PAGE_WIDTH - w) / 2, y: (PAGE_HEIGHT - h) / 2, width: w, height: h });
        }
      } catch (e) { console.error('Cover error:', e); }
    }


    // Title page
    const titlePage = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let ty = PAGE_HEIGHT - 200;
    const title = cleanInline(ebook.title || '');
    const titleLines = wrapText(title, boldFont, 30, CONTENT_WIDTH);
    for (const tl of titleLines) {
      try { titlePage.drawText(sanitizeText(tl), { x: MARGIN, y: ty, size: 30, font: boldFont, color: rgb(0, 0, 0) }); } catch {}
      ty -= 38;
    }
    if (ebook.author_name) {
      ty -= 30;
      try {
        titlePage.drawText(sanitizeText('by ' + cleanInline(ebook.author_name)), {
          x: MARGIN, y: ty, size: 16, font: regularFont, color: rgb(0.2, 0.2, 0.2),
        });
      } catch {}
    }

    // TOC
    if (toc && toc.length > 0) {
      let tocPage = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      let yPos = PAGE_HEIGHT - 100;
      try { tocPage.drawText('Table of Contents', { x: MARGIN, y: yPos, size: 22, font: boldFont, color: rgb(0, 0, 0) }); } catch {}
      yPos -= 40;
      for (const ch of toc) {
        if (yPos < 100) { tocPage = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]); yPos = PAGE_HEIGHT - 100; }
        const txt = `Chapter ${ch.chapterNumber}: ${cleanInline(ch.title || '')}`;
        try { tocPage.drawText(sanitizeText(txt), { x: MARGIN, y: yPos, size: 12, font: boldFont, color: rgb(0, 0, 0) }); } catch {}
        yPos -= 22;
      }
    }

    // Chapters
    const ctx: RenderCtx = {
      pdfDoc,
      page: pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]),
      yPos: PAGE_HEIGHT - MARGIN,
      font: regularFont,
      bold: boldFont,
    };

    // Image budget: cap total embedded images per export to protect edge-runtime CPU/memory.
    // Images are fetched through the storage transform endpoint (downscaled),
    // so the per-image cap only needs to catch genuinely huge files.
    const IMAGE_BUDGET = useLightweightMode ? 20 : 40;
    const PER_IMAGE_MAX_BYTES = 5_000_000;
    
    let imagesEmbedded = 0;
    let imagesSkipped = 0;


    let firstChapter = true;
    for (const chapter of chapters) {
      if (!firstChapter) newPage(ctx);
      firstChapter = false;

      // Chapter header
      try {
        ctx.page.drawText(`Chapter ${chapter.chapterNumber}`, {
          x: MARGIN, y: ctx.yPos - 12, size: 12, font: boldFont, color: rgb(0.4, 0.4, 0.4),
        });
      } catch {}
      ctx.yPos -= 24;
      const chTitle = cleanInline(chapter.title || '');
      const chTitleLines = wrapText(chTitle, boldFont, 20, CONTENT_WIDTH);
      for (const l of chTitleLines) {
        try { ctx.page.drawText(sanitizeText(l), { x: MARGIN, y: ctx.yPos - 20, size: 20, font: boldFont, color: rgb(0, 0, 0) }); } catch {}
        ctx.yPos -= 26;
      }
      ctx.yPos -= 16;

      // Pre-fetch images (respect global budget)
      const imgs = extractImages(chapter.content || '');
      const embedded = new Map<string, any>();
      for (const im of imgs) {
        if (imagesEmbedded >= IMAGE_BUDGET) { imagesSkipped++; continue; }
        const e = await fetchAndEmbedImage(pdfDoc, im.url, PER_IMAGE_MAX_BYTES, jpegMap.get(im.url));
        if (e) {
          embedded.set(im.url, e);
          imagesEmbedded++;
        } else {
          imagesSkipped++;
        }
      }

      await renderContent(ctx, chapter.content || '', embedded);
    }
    console.log(`🖼️ Embedded ${imagesEmbedded} images, skipped ${imagesSkipped} (budget ${IMAGE_BUDGET}, lightweight=${useLightweightMode})`);



    // CTA
    if (ebook.cta_enabled && ebook.cta_text) {
      const cta = cleanInline(ebook.cta_text);
      if (cta.trim()) {
        const ctaPage = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        let cy = PAGE_HEIGHT / 2;
        const ctaLines = wrapText(cta, boldFont, 16, CONTENT_WIDTH);
        for (const l of ctaLines) {
          try { ctaPage.drawText(sanitizeText(l), { x: MARGIN, y: cy, size: 16, font: boldFont, color: rgb(0, 0, 0) }); } catch {}
          cy -= 22;
        }
        if (ebook.cta_url) {
          cy -= 16;
          try { ctaPage.drawText(sanitizeText(cleanInline(ebook.cta_url)), { x: MARGIN, y: cy, size: 12, font: regularFont, color: rgb(0, 0, 0.8) }); } catch {}
        }
      }
    }

    const pdfBytes = await pdfDoc.save();
    console.log('PDF generated, size:', pdfBytes.byteLength);

    return new Response(new Uint8Array(pdfBytes), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${(ebook.title || 'ebook').replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf"`,
        'Access-Control-Expose-Headers': 'x-images-embedded, x-images-skipped',
        'x-images-embedded': String(imagesEmbedded),
        'x-images-skipped': String(imagesSkipped),
      },
    });
  } catch (error: any) {
    console.error('Error in export-ebook-pdf:', error);
    return new Response(JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
