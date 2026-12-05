import { isSafeFetchUrl } from "../_shared/safe-url.ts";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";


const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const escapePDF = (text: string): string => {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[\r\n]+/g, ' ');
};

// FIXED - preserves binary data without corruption
const bytesToBinaryString = (bytes: Uint8Array): string => {
  const chunks = [];
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = Array.from(bytes.slice(i, i + chunkSize));
    chunks.push(String.fromCharCode(...chunk));
  }
  return chunks.join('');
};

// Extract dimensions from JPEG data
const getJpegDimensions = (bytes: Uint8Array): { width: number; height: number } => {
  let i = 0;
  if (bytes[i] === 0xFF && bytes[i + 1] === 0xD8) {
    i += 2;
    while (i < bytes.length) {
      if (bytes[i] !== 0xFF) break;
      const marker = bytes[i + 1];
      if (marker === 0xC0 || marker === 0xC2) {
        const height = (bytes[i + 5] << 8) | bytes[i + 6];
        const width = (bytes[i + 7] << 8) | bytes[i + 8];
        return { width, height };
      }
      const len = (bytes[i + 2] << 8) | bytes[i + 3];
      i += len + 2;
    }
  }
  return { width: 612, height: 792 }; // fallback
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const __auth = await verifyUser(req);
  if (!__auth.user) return unauthorizedResponse(corsHeaders, __auth.error);

  try {
    const { project, format } = await req.json();
    
    console.log('Exporting coloring book:', { title: project.title, format, pages: project.pages?.length });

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

    // Build PDF manually
    let pdfContent = '%PDF-1.7\n%âãÏÓ\n';
    let objCounter = 1;
    const objects: string[] = [];
    const pageObjs: number[] = [];
    
    // Catalog
    objects.push(`${objCounter} 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
    objCounter++;
    
    const pagesObjNum = objCounter;
    objCounter++;
    
    // Fonts for title page
    const fontObjNum = objCounter;
    objects.push(`${objCounter} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
    objCounter++;
    
    const boldFontObjNum = objCounter;
    objects.push(`${objCounter} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`);
    objCounter++;

    // Cover page - EXACT copy from working ebook export
    if (project.bookCoverUrl) {
      try {
        console.log('📥 Fetching cover from:', project.bookCoverUrl.substring(0, 100));
        let coverBytes: Uint8Array;
        
        if (project.bookCoverUrl.startsWith('data:')) {
          console.log('📌 Cover is data URL');
          const base64Data = project.bookCoverUrl.split(',')[1];
          const binaryString = atob(base64Data);
          coverBytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            coverBytes[i] = binaryString.charCodeAt(i);
          }
          console.log('✅ Data URL decoded, size:', coverBytes.length);
        } else {
          console.log('🌐 Fetching cover from external URL...');
          if (!isSafeFetchUrl(project.bookCoverUrl)) {
            throw new Error('Refusing to fetch untrusted cover URL');
          }
          const coverResponse = await fetch(project.bookCoverUrl, {
            headers: {
              'Accept': 'image/*'
            }
          });
          console.log('📊 Cover fetch response:', coverResponse.status, coverResponse.statusText);
          
          if (coverResponse.ok) {
            const coverArrayBuffer = await coverResponse.arrayBuffer();
            coverBytes = new Uint8Array(coverArrayBuffer);
            console.log('✅ Cover fetched, size:', coverBytes.length);
          } else {
            const errorText = await coverResponse.text();
            console.error('❌ Cover fetch failed:', coverResponse.status, errorText.substring(0, 200));
            throw new Error(`Failed to fetch cover: ${coverResponse.status} ${coverResponse.statusText}`);
          }
        }
        
        // Get actual JPEG dimensions
        const coverDims = getJpegDimensions(coverBytes);
        console.log('📐 Cover dimensions:', coverDims.width, 'x', coverDims.height);
        
        // Image XObject - use standard dimensions for PDF user space
        const imgObjNum = objCounter;
        const imageData = bytesToBinaryString(coverBytes);
        // Define image as 1000x1000 units in PDF user space (not pixel dimensions)
        objects.push(`${objCounter} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${coverDims.width} /Height ${coverDims.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageData.length} >>\nstream\n${imageData}\nendstream\nendobj\n`);
        objCounter++;
        
        // Cover page content - use FULL PAGE DIMENSIONS IN POINTS
        const coverContentNum = objCounter;
        // Fill entire page: 612x792 points
        const coverContent = `q\n612 0 0 792 0 0 cm\n/Img1 Do\nQ\n`;
        objects.push(`${objCounter} 0 obj\n<< /Length ${coverContent.length} >>\nstream\n${coverContent}\nendstream\nendobj\n`);
        objCounter++;
        
        // Cover page object
        const coverPageNum = objCounter;
        pageObjs.push(coverPageNum);
        objects.push(`${objCounter} 0 obj\n<< /Type /Page /Parent ${pagesObjNum} 0 R /MediaBox [0 0 612 792] /Contents ${coverContentNum} 0 R /Resources << /XObject << /Img1 ${imgObjNum} 0 R >> >> >>\nendobj\n`);
        objCounter++;
        
        console.log('✅ Cover embedded');
      } catch (error) {
        console.error('❌ Cover failed:', error);
      }
    }

    // Coloring pages - EXACT copy from working ebook approach
    if (project.pages && project.pages.length > 0) {
      console.log(`📚 Processing ${project.pages.length} pages...`);
      for (let i = 0; i < project.pages.length; i++) {
        const page = project.pages[i];
        console.log(`\n🔄 Processing page ${i + 1}/${project.pages.length}`);
        console.log('📍 Image URL type:', page.imageUrl.startsWith('data:') ? 'data URL' : 'external URL');
        console.log('📍 URL preview:', page.imageUrl.substring(0, 100));
        
        try {
          let imageBytes: Uint8Array;
          
          if (page.imageUrl.startsWith('data:')) {
            console.log('📌 Converting data URL...');
            const base64Data = page.imageUrl.split(',')[1];
            const binaryString = atob(base64Data);
            imageBytes = new Uint8Array(binaryString.length);
            for (let j = 0; j < binaryString.length; j++) {
              imageBytes[j] = binaryString.charCodeAt(j);
            }
            console.log('✅ Data URL decoded, size:', imageBytes.length);
          } else {
            console.log('🌐 Fetching from external URL...');
            if (!isSafeFetchUrl(page.imageUrl)) {
              throw new Error('Refusing to fetch untrusted image URL');
            }
            const imageResponse = await fetch(page.imageUrl, {
              headers: {
                'Accept': 'image/*'
              }
            });
            console.log('📊 Fetch response:', imageResponse.status, imageResponse.statusText);
            
            if (imageResponse.ok) {
              const imageArrayBuffer = await imageResponse.arrayBuffer();
              imageBytes = new Uint8Array(imageArrayBuffer);
              console.log('✅ Image fetched, size:', imageBytes.length);
            } else {
              const errorText = await imageResponse.text();
              console.error('❌ Fetch failed:', imageResponse.status, errorText.substring(0, 200));
              throw new Error(`Fetch failed: ${imageResponse.status} ${imageResponse.statusText}`);
            }
          }
          
          // Get actual JPEG dimensions
          const pageDims = getJpegDimensions(imageBytes);
          console.log(`📐 Page ${i + 1} dimensions:`, pageDims.width, 'x', pageDims.height);
          
          // Image XObject - use actual pixel dimensions
          const imgObjNum = objCounter;
          const imageData = bytesToBinaryString(imageBytes);
          objects.push(`${objCounter} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pageDims.width} /Height ${pageDims.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageData.length} >>\nstream\n${imageData}\nendstream\nendobj\n`);
          objCounter++;
          
          // Page content - use PAGE DIMENSIONS WITH MARGINS
          const pageContentNum = objCounter;
          const imgName = `Img${i + 2}`; // Img2, Img3, etc (Img1 is cover)
          
          // 552x732 points with 30pt margins on all sides
          const pageContent = `q\n552 0 0 732 30 30 cm\n/${imgName} Do\nQ\n`;
          objects.push(`${objCounter} 0 obj\n<< /Length ${pageContent.length} >>\nstream\n${pageContent}\nendstream\nendobj\n`);
          objCounter++;
          
          // Page object with proper Resources dictionary
          const coloringPageNum = objCounter;
          pageObjs.push(coloringPageNum);
          objects.push(`${objCounter} 0 obj\n<< /Type /Page /Parent ${pagesObjNum} 0 R /MediaBox [0 0 612 792] /Contents ${pageContentNum} 0 R /Resources << /XObject << /${imgName} ${imgObjNum} 0 R >> >> >>\nendobj\n`);
          objCounter++;
          
          console.log(`✅ Page ${i + 1}`);
        } catch (error) {
          console.error(`❌ Page ${i + 1}:`, error);
        }
      }
    }

    // Pages object
    const pagesKids = pageObjs.map(n => `${n} 0 R`).join(' ');
    objects[pagesObjNum - 1] = `${pagesObjNum} 0 obj\n<< /Type /Pages /Kids [${pagesKids}] /Count ${pageObjs.length} >>\nendobj\n`;

    // Build final PDF
    pdfContent += objects.join('');

    // Cross-reference table with proper byte offsets
    const xrefPos = pdfContent.length;
    let xref = 'xref\n0 ' + objCounter + '\n0000000000 65535 f \n';
    
    let pos = pdfContent.indexOf('1 0 obj');
    for (let i = 1; i < objCounter; i++) {
      xref += String(pos).padStart(10, '0') + ' 00000 n \n';
      pos = pdfContent.indexOf(`${i + 1} 0 obj`, pos + 1);
    }

    pdfContent += xref;
    pdfContent += `trailer\n<< /Size ${objCounter} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

    // Return binary PDF directly
    const pdfBuffer = new TextEncoder().encode(pdfContent);
    const fileName = `${project.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`;

    console.log('PDF generated successfully, size:', pdfBuffer.byteLength, 'pages:', pageObjs.length);

    return new Response(pdfBuffer, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });

  } catch (error) {
    console.error('Error in export-coloring-book function:', error);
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
