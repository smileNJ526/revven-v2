import { isSafeFetchUrl } from "../_shared/safe-url.ts";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";
import { PDFDocument, degrees } from "npm:pdf-lib@1.17.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Fetch with timeout
async function fetchWithTimeout(url: string, timeoutMs: number = 15000): Promise<Response> {
  if (!isSafeFetchUrl(url)) {
    throw new Error('Refusing to fetch untrusted URL');
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Image fetch timed out after ${timeoutMs}ms`);
    }
    throw error;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const { project, format } = await req.json();
    
    // Deduplicate pages by pageNumber to prevent triplicated pages in PDF
    if (project.pages && Array.isArray(project.pages)) {
      const seenPageNumbers = new Set<number>();
      const uniquePages: typeof project.pages = [];
      for (const page of project.pages) {
        const pageNum = page.pageNumber;
        if (!seenPageNumbers.has(pageNum)) {
          seenPageNumbers.add(pageNum);
          uniquePages.push(page);
        } else {
          console.log(`⚠️ Removed duplicate pageNumber: ${pageNum}`);
        }
      }
      if (uniquePages.length !== project.pages.length) {
        console.log(`📊 Deduplication: ${project.pages.length} → ${uniquePages.length} pages`);
        project.pages = uniquePages;
      }
    }
    
    console.log('Exporting coloring book with pdf-lib:', { title: project.title, format, pages: project.pages?.length });

    if (format === 'kindle') {
      return new Response(
        JSON.stringify({ 
          error: "Kindle format is not yet supported for coloring books" 
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

    // Page limit: 30 pages is safe with JPEG compression (tested)
    const MAX_PAGES = 30;
    const pageCount = project.pages?.length || 0;
    if (pageCount > MAX_PAGES) {
      console.log(`Page limit exceeded: ${pageCount} pages requested, max is ${MAX_PAGES}`);
      return new Response(
        JSON.stringify({ 
          error: `Too many pages. Maximum ${MAX_PAGES} pages allowed per export. Your request has ${pageCount} pages. Please export in batches of ${MAX_PAGES} pages or fewer.` 
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }
    
    console.log(`📚 Processing ${pageCount} pages (limit: ${MAX_PAGES})`);

    // Create PDF using pdf-lib
    console.log('Creating PDF document...');
    const pdfDoc = await PDFDocument.create();
    
    // Helper function to convert data URL to ArrayBuffer
    const dataUrlToArrayBuffer = (dataUrl: string): Uint8Array => {
      const base64 = dataUrl.split(',')[1];
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return bytes;
    };

    // Helper function to embed image based on actual file format (magic bytes)
    const embedImage = async (imageUrl: string, pageLabel: string = '') => {
      console.log(`\n🖼️ Loading image ${pageLabel}...`);
      let imageBytes: Uint8Array;
      
      // Check if it's a data URL (legacy base64 format)
      if (imageUrl.startsWith('data:')) {
        console.log('  📄 Processing data URL (legacy format)');
        imageBytes = dataUrlToArrayBuffer(imageUrl);
      } else {
        // Fetch external URL (storage URL or other)
        console.log(`  🌐 Fetching: ${imageUrl.substring(0, 80)}...`);
        
        try {
          const response = await fetchWithTimeout(imageUrl, 15000);
          
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }
          
          const arrayBuffer = await response.arrayBuffer();
          imageBytes = new Uint8Array(arrayBuffer);
          console.log(`  ✅ Fetched ${(imageBytes.byteLength / 1024).toFixed(0)} KB`);
        } catch (fetchError) {
          console.error(`  ❌ Failed to fetch image: ${fetchError}`);
          throw new Error(`Failed to load image: ${fetchError instanceof Error ? fetchError.message : 'Network error'}`);
        }
      }
      
      // Detect format using magic bytes
      // JPEG: starts with 0xFF 0xD8
      // PNG: starts with 0x89 0x50
      const isPng = imageBytes[0] === 0x89 && imageBytes[1] === 0x50;
      const isJpeg = imageBytes[0] === 0xFF && imageBytes[1] === 0xD8;
      
      if (!isPng && !isJpeg) {
        console.error('  ❌ Unknown format. First bytes:', imageBytes[0], imageBytes[1]);
        throw new Error('Unsupported image format (not PNG or JPEG)');
      }
      
      console.log(`  📦 Format: ${isPng ? 'PNG' : 'JPEG'}`);
      
      // Embed based on format
      try {
        if (isPng) {
          const embedded = await pdfDoc.embedPng(imageBytes);
          console.log(`  ✅ Embedded PNG: ${embedded.width}x${embedded.height}`);
          return embedded;
        } else {
          const embedded = await pdfDoc.embedJpg(imageBytes);
          console.log(`  ✅ Embedded JPEG: ${embedded.width}x${embedded.height}`);
          return embedded;
        }
      } catch (error) {
        console.error('  ❌ Embed failed:', error);
        throw error;
      }
    };

    // Add cover if available
    if (project.bookCoverUrl) {
      try {
        console.log('Embedding cover image...');
        const coverImage = await embedImage(project.bookCoverUrl, 'cover');
        
        const coverPage = pdfDoc.addPage([coverImage.width, coverImage.height]);
        coverPage.drawImage(coverImage, {
          x: 0,
          y: 0,
          width: coverImage.width,
          height: coverImage.height,
        });
        
        console.log('Cover embedded successfully');
      } catch (error) {
        console.error('Failed to embed cover:', error);
        // Continue without cover - it's optional
      }
    }
    
    // Add coloring pages one at a time
    if (project.pages && project.pages.length > 0) {
      console.log(`\n📚 Starting to embed ${project.pages.length} coloring pages...`);
      let successCount = 0;
      const failedPages: number[] = [];
      
      for (let i = 0; i < project.pages.length; i++) {
        const page = project.pages[i];
        console.log(`\n📄 === Page ${i + 1}/${project.pages.length} ===`);
        
        try {
          // Load and embed image
          const image = await embedImage(page.imageUrl, `${i + 1}/${project.pages.length}`);
          
          // Calculate dimensions based on rotation
          const rotation = page.rotation || 0;
          let pageWidth = image.width;
          let pageHeight = image.height;
          
          // Swap dimensions for 90/270 degree rotations
          if (rotation === 90 || rotation === 270) {
            pageWidth = image.height;
            pageHeight = image.width;
          }
          
          console.log(`  🎨 Creating PDF page: ${pageWidth}x${pageHeight}${rotation ? ` (rotated ${rotation}°)` : ''}`);
          const pdfPage = pdfDoc.addPage([pageWidth, pageHeight]);
          
          // Apply rotation if specified
          if (rotation === 90) {
            pdfPage.drawImage(image, {
              x: 0,
              y: 0,
              width: image.height,
              height: image.width,
              rotate: degrees(90),
            });
          } else if (rotation === 180) {
            pdfPage.drawImage(image, {
              x: image.width,
              y: image.height,
              width: image.width,
              height: image.height,
              rotate: degrees(180),
            });
          } else if (rotation === 270) {
            pdfPage.drawImage(image, {
              x: image.width,
              y: 0,
              width: image.height,
              height: image.width,
              rotate: degrees(270),
            });
          } else {
            pdfPage.drawImage(image, {
              x: 0,
              y: 0,
              width: image.width,
              height: image.height,
            });
          }
          
          successCount++;
          console.log(`  ✅ Page ${i + 1} complete!`);
          
        } catch (error) {
          console.error(`  ❌ Error on page ${i + 1}:`, error);
          console.error(`     URL: ${page.imageUrl?.substring(0, 100)}`);
          failedPages.push(i + 1);
        }
      }
      
      console.log(`\n📊 Successfully embedded ${successCount}/${project.pages.length} pages`);
      
      if (failedPages.length > 0) {
        console.warn(`⚠️ Failed pages: ${failedPages.join(', ')}`);
      }
      
      if (successCount === 0) {
        throw new Error('Failed to embed any pages. Please try regenerating your coloring book or contact support.');
      }
    }
    
    // Generate PDF bytes
    console.log('Generating PDF bytes...');
    const startTime = Date.now();
    const pdfBytes = await pdfDoc.save();
    const endTime = Date.now();
    const fileName = `${project.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`;

    console.log(`PDF generated successfully in ${endTime - startTime}ms, size: ${(pdfBytes.length / 1024).toFixed(0)}KB`);

    // Convert to standard Uint8Array for Response
    const standardBytes = new Uint8Array(pdfBytes);

    return new Response(standardBytes, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });

  } catch (error) {
    console.error('Error in export-coloring-book-pdf-v2 function:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "An unexpected error occurred" 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
